# Architecture

```mermaid
flowchart LR
    CI[GitHub Actions / mock] -->|logs| C[cicd.py]
    UI[Frontend React] -->|REST| API[main.py FastAPI]
    API --> A[agent.py boucle]
    A --> C
    A --> AN[analyzer.py règles + modèle + abstention]
    AN --> S[log_signal.py extrait l'erreur du log]
    AN --> M[classifier.py modèle entraîné]
    A --> L[llm.py explication optionnelle]
    A --> P[policy.py règles de sécurité]
    P -->|auto ou validation humaine| AC[actions.py]
    AC --> C
    A --> AU[(audit.py + store.py SQLite)]
```

**Boucle de l'agent** : `fetch_logs` -> `analyze_logs` -> `explain_with_llm` (optionnel) -> `policy` -> action
automatique ou `awaiting_approval`. Chaque étape est écrite dans la trace de l'incident et dans le journal d'audit.

**Diagnostic** : `log_signal.py` isole le passage de l'erreur (même code à l'entraînement et à l'usage). Les règles
décident seules pour l'authentification, la mémoire et le déploiement. Pour le reste, le modèle complète les règles
et ne les contredit que s'il est très sûr (>= 0,85). Sous 0,50, l'agent s'abstient. Sans fichier de modèle,
l'agent continue avec ses règles.

| Action | Risque | Règle |
| --- | --- | --- |
| `rerun_job` | faible | auto si confiance >= seuil et relances < `MAX_RETRIES` |
| `open_pr` | moyen | auto (la PR est relue par un humain, jamais fusionnée par l'agent) |
| `rollback` | élevé | validation humaine toujours obligatoire |
| secrets / authentification | - | l'agent n'agit jamais, il escalade |

`DRY_RUN=true` (défaut) : toute action est simulée.
