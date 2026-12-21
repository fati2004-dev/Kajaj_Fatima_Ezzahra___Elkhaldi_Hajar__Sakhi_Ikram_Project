"""Construit le corpus d'entraînement à partir de vrais logs CI/CD publics.

Sources (téléchargées une fois, dans ~/.cache/agent-devops, vérifiées par empreinte) :
- LogChunks (Zenodo 3632351, CC-BY 4.0)        : 797 logs Travis CI, 80 dépôts, 29 langages
- CI-REPAIR-BENCH (Hugging Face)               : 565 runs GitHub Actions en échec, 100 dépôts

Les catégories viennent de data/dataset/annotations.csv (une ligne par étape en échec).
Le corpus produit n'est pas versionné : la seconde source ne précise pas de licence.

Usage : python scripts/build_dataset.py
"""
import csv
import gzip
import hashlib
import json
import sys
import xml.etree.ElementTree as ET
import zipfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from src.analyzer import redact  # noqa: E402
from src.log_signal import clean_lines, error_window, failed_steps  # noqa: E402

CACHE = Path.home() / ".cache" / "agent-devops"
ANNOTATIONS = ROOT / "data" / "dataset" / "annotations.csv"
CORPUS = ROOT / "data" / "dataset" / "ci_failures.jsonl.gz"
SOURCES = {
    "LogChunks.zip": (
        "https://zenodo.org/api/records/3632351/files/LogChunks.zip/content",
        "md5", "aafa45079bdae44e340f4474ca5c4340"),
    "ci_repair_dataset.parquet": (
        "https://huggingface.co/datasets/ci-benchmark-user/ci-repair-bench/resolve/main/ci_repair_dataset.parquet",
        "sha256", "08439e71b9bc6bc22446cf7420edd624e83f5d7e84fa4256d915ec344fa9485f"),
}
WORKERS = 4
MAX_JOB_CHARS = 6_000_000


def fetch(name: str) -> Path:
    url, algo, expected = SOURCES[name]
    path = CACHE / name
    if not path.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        print(f"Téléchargement de {name}...")
        tmp = path.with_suffix(".part")
        with httpx.stream("GET", url, follow_redirects=True, timeout=60) as resp, tmp.open("wb") as out:
            resp.raise_for_status()
            for chunk in resp.iter_bytes(1 << 20):
                out.write(chunk)
        tmp.replace(path)
    digest = hashlib.new(algo)
    with path.open("rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            digest.update(block)
    if digest.hexdigest() != expected:
        raise SystemExit(f"Empreinte inattendue pour {path} : supprimer ce fichier et relancer.")
    return path


def github_steps(path: Path, part: int) -> dict[str, dict]:
    import pyarrow.parquet as pq

    table, out = pq.ParquetFile(path), {}
    for group in range(part, table.num_row_groups, WORKERS):
        for batch in table.iter_batches(batch_size=10, row_groups=[group], columns=["id", "logs"]):
            for row in batch.to_pylist():
                for job in row["logs"]:
                    for k, text in enumerate(failed_steps((job["log"] or "")[-MAX_JOB_CHARS:])[:4]):
                        out[f"crb:{row['id']}:{job['step_name']}:{k}"] = {"text": text}
    return out


def travis_logs(path: Path) -> dict[str, dict]:
    out = {}
    with zipfile.ZipFile(path) as zf:
        names = set(zf.namelist())
        for name in names:
            if "/build-failure-reason/" not in name or not name.endswith(".xml") or "__MACOSX" in name:
                continue
            for ex in ET.fromstring(zf.read(name)).iter("Example"):
                log = ex.findtext("Log").strip()
                member = f"LogChunks/logs/{log}"
                if member not in names:
                    print("log absent :", log)
                    continue
                raw = zf.read(member).decode("utf-8", "replace")
                out[f"lc:{log}"] = {"text": error_window(raw),
                                    "chunk": "\n".join(clean_lines(ex.findtext("Chunk") or ""))[:6000]}
    return out


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    zip_path, parquet = fetch("LogChunks.zip"), fetch("ci_repair_dataset.parquet")
    texts: dict[str, dict] = {}
    with ProcessPoolExecutor(WORKERS) as pool:
        jobs = [pool.submit(github_steps, parquet, i) for i in range(WORKERS)]
        jobs.append(pool.submit(travis_logs, zip_path))
        for job in jobs:
            texts.update(job.result())
    with ANNOTATIONS.open(encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    written = 0
    with gzip.open(CORPUS, "wt", encoding="utf-8") as out:
        for row in rows:
            sample = texts.get(row["key"])
            if sample and sample["text"].strip():
                sample = {k: redact(v) for k, v in sample.items()}
                out.write(json.dumps({**row, "representative": row["representative"] == "1", **sample},
                                     ensure_ascii=False) + "\n")
                written += 1
    print(f"{written}/{len(rows)} exemples écrits dans {CORPUS.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
