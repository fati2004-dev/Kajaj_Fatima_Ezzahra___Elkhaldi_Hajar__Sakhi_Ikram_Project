"""Entraîne le classifieur d'échecs CI/CD et mesure ses performances.

Protocole : validation croisée à 5 plis GROUPÉE PAR DÉPÔT (un projet n'est jamais à la fois dans
l'entraînement et le test), notée sur des échecs distincts uniquement (les doublons sont exclus).

Usage : python scripts/build_dataset.py && python scripts/train_model.py
"""
import gzip
import json
import os
import sys
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from datetime import date
from pathlib import Path

os.environ.setdefault("OMP_NUM_THREADS", "1")
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")

import joblib  # noqa: E402
import numpy as np  # noqa: E402
import sklearn  # noqa: E402
from sklearn.linear_model import LogisticRegression  # noqa: E402
from sklearn.metrics import confusion_matrix, f1_score, precision_recall_fscore_support  # noqa: E402
from sklearn.model_selection import StratifiedGroupKFold  # noqa: E402
from sklearn.naive_bayes import ComplementNB  # noqa: E402
from sklearn.svm import LinearSVC  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from src.analyzer import ABSTAIN_BELOW, combine, error_lines, match_rules  # noqa: E402
from src.classifier import METRICS_PATH, MODEL_DIR, MODEL_PATH, Prediction, build_features  # noqa: E402

CORPUS = ROOT / "data" / "dataset" / "ci_failures.jsonl.gz"
MAX_COPIES = 3        # un même échec répété ne doit pas dominer l'apprentissage
MIN_CLASS = 10        # catégories trop rares (authentification...) : laissées aux règles
FOLDS = 5
MODELS = {
    "logistic_regression": lambda: LogisticRegression(alpha=0.2, class_weight="balanced", max_iter=400, tol=1e-3),
    "linear_svm": lambda: LinearSVC(C=0.5, class_weight="balanced"),
    "naive_bayes": lambda: ComplementNB(alpha=0.3),
}
DEMO_LOGS = ROOT / "data" / "logs" / "SOURCES.json"
CHOSEN = "logistic_regression"  # probabilités exploitables par la politique de sécurité + explicable


def load_corpus() -> list[dict]:
    if not CORPUS.exists():
        raise SystemExit("Corpus absent : lancer d'abord python scripts/build_dataset.py")
    with gzip.open(CORPUS, "rt", encoding="utf-8") as f:
        rows = [json.loads(line) for line in f]
    distinct = Counter(r["category"] for r in rows if r["representative"])
    rows = [r for r in rows if distinct[r["category"]] >= MIN_CLASS]
    seen, kept = Counter(), []
    for r in rows:
        seen[r["failure_id"]] += 1
        if seen[r["failure_id"]] <= MAX_COPIES:
            kept.append(r)
    return kept


def training_pairs(rows: list[dict]) -> tuple[list[str], list[str]]:
    """Le log extrait + l'extrait annoté (s'il existe) + ses seules lignes d'erreur (logs collés courts)."""
    pairs = [(r["text"], r["category"]) for r in rows]
    pairs += [(r["chunk"], r["category"]) for r in rows if r.get("chunk")]
    pairs += [("\n".join(short), r["category"]) for r in rows if (short := error_lines(r["text"], 2))]
    texts, labels = zip(*pairs, strict=True)
    return list(texts), list(labels)


def run_fold(train: list[dict], test: list[str]) -> dict:
    texts, labels = training_pairs(train)
    features = build_features()
    x, xt = features.fit_transform(texts), features.transform(test)
    out = {}
    for name, make in MODELS.items():
        model = make().fit(x, labels)
        out[name] = model.predict(xt)
        if name == CHOSEN:
            out["proba"], out["classes"] = model.predict_proba(xt), model.classes_
    return out


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    rows = load_corpus()
    test = [r for r in rows if r["representative"]]
    x = [r["text"] for r in test]
    y = np.array([r["category"] for r in test])
    repos = np.array([r["repo"] for r in test])
    labels = sorted(set(y))

    splits = list(StratifiedGroupKFold(FOLDS, shuffle=True, random_state=0).split(x, y, repos))
    pred = {name: np.empty(len(y), dtype=object) for name in MODELS}
    hybrid, conf = np.empty(len(y), dtype=object), np.zeros(len(y))
    with ProcessPoolExecutor(4) as pool:
        final = pool.submit(fit_final, rows)
        jobs = []
        for tr, te in splits:
            allowed = set(repos[tr])
            jobs.append((te, pool.submit(run_fold, [r for r in rows if r["repo"] in allowed], [x[i] for i in te])))
        for te, job in jobs:
            res = job.result()
            for name in MODELS:
                pred[name][te] = res[name]
            for row, i in enumerate(te):
                p, best = res["proba"][row], int(res["proba"][row].argmax())
                guess = Prediction(str(res["classes"][best]), float(p[best]), [], [])
                diagnosis = combine(match_rules(x[i]), guess, x[i])
                hybrid[i], conf[i] = diagnosis.category, diagnosis.confidence
        n_train, n_features = final.result()
    rules = np.array([d.category if (d := match_rules(t)) else "unknown" for t in x])

    def score(p) -> dict:
        answered = p != "unknown"
        return {"accuracy": round(float((p == y).mean()), 3),
                "macro_f1": round(float(f1_score(y, p, average="macro", labels=labels, zero_division=0)), 3),
                "coverage": round(float(answered.mean()), 3),
                "accuracy_when_answering": round(float((p == y)[answered].mean()), 3)}

    pr, rc, f1, support = precision_recall_fscore_support(y, hybrid, labels=labels, average=None, zero_division=0)
    cols = [*labels, "unknown"]
    metrics = {
        "trained_on": str(date.today()), "sklearn": sklearn.__version__, "algorithm": "TF-IDF + régression logistique",
        "protocol": f"validation croisée {FOLDS} plis groupée par dépôt",
        "samples": {"distinct_failures": len(test), "repositories": len(set(repos)),
                    "training_texts": n_train, "features": n_features},
        "sources": [{"name": "LogChunks", "ci": "Travis CI", "failures": sum(r["key"].startswith("lc:") for r in test),
                     "url": "https://zenodo.org/records/3632351"},
                    {"name": "CI-REPAIR-BENCH", "ci": "GitHub Actions",
                     "failures": sum(r["key"].startswith("crb:") for r in test),
                     "url": "https://huggingface.co/datasets/ci-benchmark-user/ci-repair-bench"}],
        "abstain_below": ABSTAIN_BELOW,
        "comparison": {"rules_only": score(rules), **{n: score(p) for n, p in pred.items()}, "agent": score(hybrid)},
        "per_class": {c: {"precision": round(float(pr[i]), 3), "recall": round(float(rc[i]), 3),
                          "f1": round(float(f1[i]), 3), "support": int(support[i])} for i, c in enumerate(labels)},
        "confusion": {"labels": labels, "columns": cols,
                      "matrix": confusion_matrix(y, hybrid, labels=cols)[:len(labels)].tolist()},
        "by_threshold": [{"threshold": t, "coverage": round(float((conf >= t).mean()), 3),
                          "accuracy": round(float((hybrid == y)[conf >= t].mean()), 3)}
                         for t in (0.4, 0.5, 0.6, 0.7, 0.8, 0.9)],
    }
    METRICS_PATH.write_text(json.dumps(metrics, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(f"{len(test)} échecs distincts, {len(set(repos))} dépôts, {n_features} variables")
    for name, s in metrics["comparison"].items():
        print(f"{name:22s} exactitude {s['accuracy']:.1%}  macro-F1 {s['macro_f1']:.3f}  "
              f"couverture {s['coverage']:.1%}  exactitude si réponse {s['accuracy_when_answering']:.1%}")
    for c, m in metrics["per_class"].items():
        print(f"  {c:20s} P {m['precision']:.2f}  R {m['recall']:.2f}  F1 {m['f1']:.2f}  n={m['support']}")
    for t in metrics["by_threshold"]:
        print(f"  confiance >= {t['threshold']:.0%} : {t['coverage']:.0%} des échecs, {t['accuracy']:.0%} corrects")


def fit_final(rows: list[dict]) -> tuple[int, int]:
    # Les logs de démonstration sont exclus : la démo montre de vraies prédictions.
    demo = {r["failure_id"] for r in json.loads(DEMO_LOGS.read_text(encoding="utf-8"))["runs"].values()}
    texts, labels = training_pairs([r for r in rows if r["failure_id"] not in demo])
    features = build_features()
    x = features.fit_transform(texts)
    model = MODELS[CHOSEN]().fit(x, labels)
    MODEL_DIR.mkdir(exist_ok=True)
    joblib.dump({"features": features, "model": model, "sklearn": sklearn.__version__}, MODEL_PATH, compress=3)
    return len(texts), x.shape[1]


if __name__ == "__main__":
    main()
