"""Classifieur entraîné sur de vrais logs CI/CD (voir scripts/train_model.py).

Le modèle est optionnel : si le fichier ou scikit-learn est absent, l'agent continue avec ses règles.
"""
import json
import re
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

MODEL_DIR = Path(__file__).resolve().parent.parent / "models"
MODEL_PATH = MODEL_DIR / "failure_classifier.joblib"
METRICS_PATH = MODEL_DIR / "metrics.json"

_SUBS = [
    (re.compile(r"https?://\S+"), " url "),
    (re.compile(r"(?:[A-Za-z]:)?(?:[\\/][\w.@+\-~]+){2,}"), " path "),
    (re.compile(r"\b[0-9a-f]{7,64}\b"), " hash "),
    (re.compile(r"\d+"), "0"),
]


def normalize(text: str) -> str:
    """Neutralise ce qui identifie un projet (URL, chemins, empreintes, nombres)."""
    for pattern, repl in _SUBS:
        text = pattern.sub(repl, text)
    return text.lower()


def build_features():
    """Mots et paires de mots (interprétables) + fragments de mots (robustes aux variantes)."""
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.pipeline import FeatureUnion

    return FeatureUnion([
        ("words", TfidfVectorizer(preprocessor=normalize, token_pattern=r"[a-z_][a-z_0-9!\-]+|\[[a-z\-]+\]",
                                  ngram_range=(1, 2), min_df=2, sublinear_tf=True, max_features=40_000)),
        ("chars", TfidfVectorizer(preprocessor=normalize, analyzer="char_wb", ngram_range=(3, 5),
                                  min_df=3, sublinear_tf=True, max_features=50_000)),
    ])


@dataclass(frozen=True)
class Prediction:
    category: str
    confidence: float
    alternatives: list[tuple[str, float]]
    terms: list[str]


@lru_cache(maxsize=1)
def load() -> dict | None:
    try:
        import joblib

        return joblib.load(MODEL_PATH)
    except Exception:  # modèle absent, version incompatible... : mode dégradé, règles seules
        return None


def available() -> bool:
    return load() is not None


def predict(window: str) -> Prediction | None:
    """Classe une étape en échec (sortie de log_signal). None si modèle indisponible ou texte vide."""
    bundle = load()
    if bundle is None or not window:
        return None
    features, model = bundle["features"], bundle["model"]
    x = features.transform([window])
    if x.nnz == 0:
        return None
    proba = model.predict_proba(x)[0]
    order = proba.argsort()[::-1]
    best = order[0]
    # Termes les plus décisifs : contribution = poids du mot dans le log x poids appris.
    vocab = features.transformer_list[0][1].get_feature_names_out()
    row = x[0, :len(vocab)].tocoo()
    scored = sorted(((v * model.coef_[best][j], vocab[j]) for j, v in zip(row.col, row.data, strict=True)),
                    reverse=True)
    return Prediction(
        category=str(model.classes_[best]), confidence=round(float(proba[best]), 2),
        alternatives=[(str(model.classes_[i]), round(float(proba[i]), 2)) for i in order[1:3]],
        terms=[t for s, t in scored if s > 0][:6],
    )


@lru_cache(maxsize=1)
def metrics() -> dict | None:
    try:
        return json.loads(METRICS_PATH.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
