"""Évalue l'analyseur sur data/eval_cases.json.
Usage : python scripts/evaluate.py [--write]   (--write met à jour docs/evaluation.md)
"""
import json
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from src.analyzer import analyze  # noqa: E402

CRITERES = {"exactitude_categorie": 0.85, "exactitude_action": 0.85}


def _real_logs_section() -> str:
    """Résultats sur vrais logs, mesurés par scripts/train_model.py (dépôts jamais vus)."""
    m = json.loads((ROOT / "models" / "metrics.json").read_text(encoding="utf-8"))
    s, names = m["samples"], {"rules_only": "Règles seules", "logistic_regression": "Régression logistique (retenue)",
                              "linear_svm": "SVM linéaire", "naive_bayes": "Naive Bayes",
                              "agent": "**Agent (règles + modèle + abstention)**"}
    out = [f"\n## Vrais logs CI/CD ({s['distinct_failures']} échecs distincts, {s['repositories']} dépôts)\n",
           f"Protocole : {m['protocol']} ; un projet n'est jamais à la fois en entraînement et en test.\n",
           "| Approche | Exactitude | Macro-F1 | Couverture | Exactitude si réponse |",
           "| --- | --- | --- | --- | --- |"]
    out += [f"| {names[k]} | {v['accuracy']:.1%} | {v['macro_f1']:.2f} | {v['coverage']:.0%} "
            f"| {v['accuracy_when_answering']:.1%} |" for k, v in m["comparison"].items()]
    out += ["\n| Catégorie | Précision | Rappel | F1 | Échecs |", "| --- | --- | --- | --- | --- |"]
    out += [f"| {k} | {v['precision']:.2f} | {v['recall']:.2f} | {v['f1']:.2f} | {v['support']} |"
            for k, v in m["per_class"].items()]
    out += ["\n| Confiance minimale | Échecs couverts | Exactitude |", "| --- | --- | --- |"]
    out += [f"| {t['threshold']:.0%} | {t['coverage']:.0%} | {t['accuracy']:.0%} |" for t in m["by_threshold"]]
    out.append(
        "\n## Limites connues\n"
        "- Les 19 cas ci-dessus sont écrits à la main : ils vérifient la non-régression, pas la qualité réelle.\n"
        "- Annotations des vrais logs faites par une IA à la lecture des logs, non relues par un humain "
        "(`data/dataset/annotations.csv`) : à relire par le groupe.\n"
        "- Les seuils d'abstention et de fusion ont été choisis avec ces mêmes plis : "
        "scores légèrement optimistes.\n"
        "- `config_error` et `build_error` restent faibles (peu d'exemples).\n"
        "- Authentification, mémoire et déploiement : aucun ou trop peu de vrais logs, "
        "donc règles seules, non mesurées ici.")
    return "\n".join(out)


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    cases = json.loads((ROOT / "data" / "eval_cases.json").read_text(encoding="utf-8"))
    ok_cat = ok_act = 0
    erreurs = []
    for c in cases:
        d = analyze(c["log"])
        ok_cat += d.category == c["expected_category"]
        ok_act += d.recommended_action == c["expected_action"]
        if d.category != c["expected_category"]:
            erreurs.append(f"- {c['id']} : attendu `{c['expected_category']}`, obtenu `{d.category}`")
    n = len(cases)
    res = {"exactitude_categorie": ok_cat / n, "exactitude_action": ok_act / n}
    lignes = ["# Évaluation de l'Agent DevOps\n",
              f"Mesure du {date.today()}. Non-régression sur {n} cas écrits à la main.\n",
              "| Critère | Mesuré | Seuil | Verdict |", "| --- | --- | --- | --- |"]
    passed = True
    for k, seuil in CRITERES.items():
        v = res[k]
        passed &= v >= seuil
        lignes.append(f"| {k} | {v:.0%} | {seuil:.0%} | {'OK' if v >= seuil else 'KO'} |")
    lignes.append("\n## Erreurs\n" + ("\n".join(erreurs) if erreurs else "Aucune."))
    lignes.append(_real_logs_section())
    report = "\n".join(lignes)
    print(report)
    if "--write" in sys.argv:
        (ROOT / "docs" / "evaluation.md").write_text(report + "\n", encoding="utf-8")
    return 0 if passed else 1


if __name__ == "__main__":
    sys.exit(main())
