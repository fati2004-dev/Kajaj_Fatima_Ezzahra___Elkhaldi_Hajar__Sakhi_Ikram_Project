# Évaluation de l'Agent DevOps

Mesure du 2026-12-21. Non-régression sur 19 cas écrits à la main.

| Critère | Mesuré | Seuil | Verdict |
| --- | --- | --- | --- |
| exactitude_categorie | 100% | 85% | OK |
| exactitude_action | 100% | 85% | OK |

## Erreurs
Aucune.

## Vrais logs CI/CD (671 échecs distincts, 176 dépôts)

Protocole : validation croisée 5 plis groupée par dépôt ; un projet n'est jamais à la fois en entraînement et en test.

| Approche | Exactitude | Macro-F1 | Couverture | Exactitude si réponse |
| --- | --- | --- | --- | --- |
| Règles seules | 26.5% | 0.27 | 33% | 81.3% |
| Régression logistique (retenue) | 78.7% | 0.70 | 100% | 78.7% |
| SVM linéaire | 79.0% | 0.69 | 100% | 79.0% |
| Naive Bayes | 75.7% | 0.62 | 100% | 75.7% |
| **Agent (règles + modèle + abstention)** | 69.2% | 0.69 | 80% | 86.4% |

| Catégorie | Précision | Rappel | F1 | Échecs |
| --- | --- | --- | --- | --- |
| build_error | 0.68 | 0.40 | 0.51 | 62 |
| config_error | 0.90 | 0.35 | 0.50 | 26 |
| lint_error | 0.92 | 0.66 | 0.77 | 209 |
| missing_dependency | 0.81 | 0.58 | 0.68 | 45 |
| test_failure | 0.85 | 0.83 | 0.84 | 282 |
| timeout_network | 0.97 | 0.72 | 0.83 | 47 |

| Confiance minimale | Échecs couverts | Exactitude |
| --- | --- | --- |
| 40% | 80% | 86% |
| 50% | 80% | 86% |
| 60% | 76% | 88% |
| 70% | 68% | 89% |
| 80% | 51% | 93% |
| 90% | 32% | 98% |

## Limites connues
- Les 19 cas ci-dessus sont écrits à la main : ils vérifient la non-régression, pas la qualité réelle.
- Annotations des vrais logs faites par une IA à la lecture des logs, non relues par un humain (`data/dataset/annotations.csv`) : à relire par le groupe.
- Les seuils d'abstention et de fusion ont été choisis avec ces mêmes plis : scores légèrement optimistes.
- `config_error` et `build_error` restent faibles (peu d'exemples).
- Authentification, mémoire et déploiement : aucun ou trop peu de vrais logs, donc règles seules, non mesurées ici.
