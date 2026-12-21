# Guide pas à pas : comprendre le projet

## 1. L'idée en une phrase
Quand un pipeline CI/CD échoue, l'agent lit le log, trouve la cause, propose un correctif, et agit
seulement si les règles de sécurité l'autorisent. Sinon, il demande à un humain.

## 2. Le trajet d'un échec (suivre cet ordre pour lire le code)
1. Un log arrive : soit collé dans l'interface, soit via un `run_id`, soit via le webhook GitHub.
2. `agent.py` lance la **boucle** : `fetch_logs` -> `analyze_logs` -> `explain_with_llm` -> `policy`.
3. `analyzer.py` masque les secrets, puis demande deux avis : les **règles** (regex) et le **modèle entraîné**
   (`classifier.py`), qui lit l'erreur isolée par `log_signal.py`. Résultat : catégorie, confiance, preuves,
   correctif, action conseillée. En cas de doute = **abstention**.
4. `policy.py` calcule le risque et répond : action automatique, validation humaine, ou rien.
5. Action automatique : `actions.py` l'exécute (ou la simule si `DRY_RUN=true`).
   Validation requise : l'incident attend, un humain clique Approuver ou Refuser.
6. `audit.py` écrit chaque étape dans SQLite ; `store.py` sauvegarde l'incident.

## 3. Les fichiers, un par un

### Backend (`src/`)
| Fichier | Rôle simple |
| --- | --- |
| `main.py` | La porte d'entrée : les routes HTTP (`/analyze`, `/incidents`, `/stats`, `/model`, `/audit`, `/webhook/github`) et le format des erreurs |
| `agent.py` | Le chef d'orchestre : enchaîne les outils, enregistre la trace, gère approve/reject, calcule les stats |
| `analyzer.py` | Le « détective » : règles (`RULES`) pour reconnaître le type d'échec, masquage des secrets, fusion avec l'avis du modèle |
| `log_signal.py` | Le « surligneur » : isole l'étape en échec et ses lignes utiles dans un long log |
| `classifier.py` | Le modèle entraîné : une probabilité par catégorie et les mots qui ont compté |
| `policy.py` | Le « garde » : décide ce qui est permis seul ou avec validation |
| `actions.py` | Le « bras » : relance, rollback, PR (simulés si `DRY_RUN`) |
| `cicd.py` | Le « téléphone » vers la CI : `MockClient` (fichiers locaux) ou `GitHubClient` (vrai GitHub) |
| `llm.py` | Explication en langage naturel par un LLM, optionnelle ; si elle échoue, rien ne casse |
| `audit.py` | Le « cahier de bord » : qui a fait quoi et quand |
| `store.py` | La « mémoire » : les incidents survivent au redémarrage |
| `schemas.py` | La forme des données (Diagnostic, Décision, Incident) et la validation des entrées |
| `config.py` | Lit le fichier `.env` |

### Autres dossiers
| Dossier / fichier | Rôle |
| --- | --- |
| `tests/` | Vérifient que tout marche (`pytest -q`) |
| `data/logs/` | 15 logs de démo : 8 simulés et 7 vrais échecs (`real-*.log`, origine dans `SOURCES.json`) |
| `data/dataset/` | Les étiquettes des vrais échecs (`annotations.csv`) et leur description |
| `models/` | Le modèle entraîné et ses scores (`metrics.json`) |
| `scripts/build_dataset.py` | Télécharge les vrais logs et prépare les données |
| `scripts/train_model.py` | Entraîne, compare et enregistre le modèle |
| `data/eval_cases.json` | Cas de test pour mesurer la qualité du diagnostic |
| `scripts/evaluate.py` | Calcule les pourcentages et écrit `docs/evaluation.md` |
| `.github/workflows/ci.yml` | Lance tests + Ruff à chaque push (la coche verte) |
| `.env.example` | Modèle des réglages ; on le copie en `.env` (jamais commité) |
| `requirements.txt` | Les bibliothèques Python aux versions figées |

### Frontend (`frontend/src/`)
| Fichier | Rôle |
| --- | --- |
| `api.js` | Toutes les requêtes vers le backend, au même endroit |
| `labels.js` | Traduit les codes (`missing_dependency`) en texte français et choisit les couleurs |
| `App.jsx` | Le cadre : menu, quatre écrans, thème clair ou sombre |
| `components/AnalyzeView.jsx` | Donner un log : coller, déposer un fichier ou choisir un exemple |
| `components/Diagnosis.jsx` | La réponse : cause, suite, correctif, confiance, preuves, Approuver / Refuser |
| `components/IncidentsView.jsx` | La liste des incidents, avec recherche et filtres |
| `components/ModelView.jsx` | Les scores du modèle et ses points faibles |
| `components/AuditView.jsx` | Le journal d'audit |
| `components/ui.jsx`, `Overlays.jsx` | Les petits éléments communs (boutons, messages, confirmation) |

## 4. Où ajouter quoi
| Je veux... | Je modifie |
| --- | --- |
| Reconnaître un nouveau type d'erreur | `src/analyzer.py` : ajouter une ligne dans `RULES`, un cas dans `data/eval_cases.json`, relancer `evaluate.py` |
| Améliorer le modèle | Corriger ou ajouter des étiquettes dans `data/dataset/annotations.csv`, puis `train_model.py` |
| Changer ce qui est automatique | `src/policy.py` et `.env` (`CONFIDENCE_THRESHOLD`, `MAX_RETRIES`, `AUTO_ACTIONS`) |
| Ajouter une action (ex. notifier Slack) | `src/actions.py` + `src/cicd.py` + `RISK` dans `policy.py` + le type `Action` dans `schemas.py` |
| Brancher un autre CI (GitLab...) | `src/cicd.py` : une classe avec les 5 mêmes méthodes, puis `get_client` |
| Ajouter une route | `src/main.py` (dans `create_app`) + un test dans `tests/test_api.py` |
| Ajouter un écran | `frontend/src/components/` + l'ajouter dans le menu de `App.jsx` |
| Ajouter un log de démo | `data/logs/mon-cas.log` (le nom devient le `run_id`) |

## 5. Les règles de sécurité à savoir expliquer
- `DRY_RUN=true` par défaut : rien de réel n'est exécuté.
- Rollback : validation humaine toujours.
- Confiance sous 70 % : validation humaine.
- Accès refusé, mémoire, déploiement : seules les règles décident, jamais le modèle.
- Relance automatique limitée à `MAX_RETRIES`.
- Erreur d'authentification : l'agent ne fait rien (il ne touche pas aux secrets).
- Secrets masqués avant stockage, affichage ou envoi au LLM.
- Webhook : signature HMAC vérifiée, sinon refusé.
- Tout est écrit dans le journal d'audit.
