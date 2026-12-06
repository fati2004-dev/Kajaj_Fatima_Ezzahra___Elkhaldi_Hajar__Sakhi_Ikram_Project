# Guide pas à pas : comprendre le projet

## 1. L'idée en une phrase
Quand un pipeline CI/CD échoue, l'agent lit le log, trouve la cause, propose un correctif, et agit
seulement si les règles de sécurité l'autorisent. Sinon, il demande à un humain.

## 2. Le trajet d'un échec (suivre cet ordre pour lire le code)
1. Un log arrive : soit collé dans l'interface, soit via un `run_id`, soit via le webhook GitHub.
2. `agent.py` lance la **boucle** : `fetch_logs` -> `analyze_logs` -> `explain_with_llm` -> `policy`.
3. `analyzer.py` masque les secrets, garde la fin du log, cherche une signature d'erreur (regex).
   Résultat : catégorie, confiance, preuves, correctif, action conseillée. Aucun signal = **abstention**.
4. `policy.py` calcule le risque et répond : action automatique, validation humaine, ou rien.
5. Action automatique : `actions.py` l'exécute (ou la simule si `DRY_RUN=true`).
   Validation requise : l'incident attend, un humain clique Approuver ou Rejeter.
6. `audit.py` écrit chaque étape dans SQLite ; `store.py` sauvegarde l'incident.

## 3. Les fichiers, un par un

### Backend (`src/`)
| Fichier | Rôle simple |
| --- | --- |
| `main.py` | La porte d'entrée : les routes HTTP (`/analyze`, `/incidents`, `/stats`, `/audit`, `/webhook/github`) et le format des erreurs |
| `agent.py` | Le chef d'orchestre : enchaîne les outils, enregistre la trace, gère approve/reject, calcule les stats |
| `analyzer.py` | Le « détective » : règles (`RULES`) pour reconnaître le type d'échec, masquage des secrets |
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
| `data/logs/` | Faux logs d'échecs pour la démo |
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
| `App.jsx` | La page : onglets, rafraîchissement toutes les 5 s, mode sombre |
| `components/StatCards.jsx` | Les 4 cartes de chiffres et les barres par catégorie |
| `components/AnalyzePanel.jsx` | Le formulaire pour lancer une analyse |
| `components/IncidentCard.jsx` | Une carte par incident, boutons Approuver / Rejeter, raisonnement de l'agent |
| `components/AuditTable.jsx` | Le journal d'audit |
| `components/Badge.jsx` | Les petites pastilles colorées |

## 4. Où ajouter quoi
| Je veux... | Je modifie |
| --- | --- |
| Reconnaître un nouveau type d'erreur | `src/analyzer.py` : ajouter une ligne dans `RULES`, un cas dans `data/eval_cases.json`, relancer `evaluate.py` |
| Changer ce qui est automatique | `src/policy.py` et `.env` (`CONFIDENCE_THRESHOLD`, `MAX_RETRIES`, `AUTO_ACTIONS`) |
| Ajouter une action (ex. notifier Slack) | `src/actions.py` + `src/cicd.py` + `RISK` dans `policy.py` + le type `Action` dans `schemas.py` |
| Brancher un autre CI (GitLab...) | `src/cicd.py` : une classe avec les 5 mêmes méthodes, puis `get_client` |
| Ajouter une route | `src/main.py` (dans `create_app`) + un test dans `tests/test_api.py` |
| Ajouter un écran | `frontend/src/components/` + l'ajouter dans `TABS` de `App.jsx` |
| Ajouter un log de démo | `data/logs/mon-cas.log` (le nom devient le `run_id`) |

## 5. Les règles de sécurité à savoir expliquer
- `DRY_RUN=true` par défaut : rien de réel n'est exécuté.
- Rollback : validation humaine toujours.
- Confiance sous 70 % : validation humaine.
- Relance automatique limitée à `MAX_RETRIES`.
- Erreur d'authentification : l'agent ne fait rien (il ne touche pas aux secrets).
- Secrets masqués avant stockage, affichage ou envoi au LLM.
- Webhook : signature HMAC vérifiée, sinon refusé.
- Tout est écrit dans le journal d'audit.
