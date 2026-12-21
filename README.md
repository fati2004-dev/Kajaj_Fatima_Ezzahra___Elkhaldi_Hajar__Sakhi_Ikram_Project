# Agent DevOps

Agent IA qui surveille la chaîne de livraison logicielle : il lit les logs d'un pipeline CI/CD,
identifie l'étape fautive, propose un correctif et, selon des règles de sécurité strictes,
peut relancer un job, déclencher un rollback ou ouvrir une PR corrective.

- **Groupe** : voir `docs/equipe.md` — **Sujet n° catalogue** : 5
- **Module** : IA et Dev (Exploitation et infrastructure)

## Fonctionnement en bref

`logs -> analyse (règles + modèle entraîné + abstention) -> explication LLM (optionnelle) -> politique de sécurité -> action ou validation humaine -> journal d'audit`

| Action | Risque | Règle |
| --- | --- | --- |
| Relancer un job | faible | automatique si confiance suffisante et relances limitées |
| Ouvrir une PR | moyen | automatique, jamais fusionnée par l'agent |
| Rollback | élevé | **validation humaine obligatoire** |
| Secrets / authentification | — | l'agent n'agit jamais, il escalade |

Par défaut `DRY_RUN=true` : aucune action réelle n'est exécutée (simulation).

## Installation

Prérequis : Python 3.11 à 3.13 et Node 18+ (pour l'interface). Avec Python 3.14, la version épinglée de `pydantic-core` nécessite une compilation native.

**Linux/macOS :**

```bash
python3.13 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn src.main:app --reload
```

**Windows PowerShell :**

Install Python 3.13 first if `py -3.13` is not available (for example, run `winget install --id Python.Python.3.13 -e`), then open a new PowerShell window.

```powershell
py -3.13 -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn src.main:app --reload
```

Interface React (dans un second terminal) :

```bash
cd frontend && npm install && npm run dev               # http://localhost:5173
```

Le proxy Vite envoie `/api/*` vers `http://localhost:8000`. Si l'API tourne sur un autre port
(port 8000 déjà pris), définir `API_URL` :

```powershell
$env:API_URL="http://localhost:8001"; npm run dev
```

L'interface a quatre écrans :

- **Analyser** : coller un log, déposer un fichier ou choisir un exemple ; la cause, la correction et la suite
  sont expliquées en langage simple, le raisonnement de l'agent est dans un volet repliable ;
- **Incidents** : recherche, filtres, détail, approbation ou refus (confirmation si le risque est élevé) ;
- **Modèle** : ce que l'agent sait faire, ses scores et ses faiblesses ;
- **Journal** : toutes les décisions de l'agent et des humains.

## Exemple d'appel

```bash
curl -X POST localhost:8000/analyze -H "Content-Type: application/json" \
     -d '{"run_id": "run-missing-dep"}'
```

Réponse (extrait) : `category: missing_dependency`, `proposed_fix: Ajouter ... pandas ...`,
`status: resolved_auto`. Les runs d'exemple sont dans `data/logs/` (mode `mock`, aucun compte requis).

## API

| Route | Rôle |
| --- | --- |
| `GET /health` | santé, mode courant et paramètres de la politique |
| `GET /runs`, `GET /runs/details` | runs disponibles, avec leur origine (réel, simulé, GitHub) |
| `GET /runs/{id}/logs?tail=200` | aperçu du log (secrets masqués) |
| `POST /analyze` | analyser un run (`run_id`) ou un log collé (`log_text`) |
| `GET /incidents`, `GET /incidents/{id}` | incidents et diagnostics |
| `POST /incidents/{id}/approve` / `reject` | validation humaine |
| `GET /stats` | chiffres clés des incidents |
| `GET /model` | données d'entraînement et scores du modèle |
| `POST /webhook/github` | analyse automatique d'un run en échec (signature HMAC, `GITHUB_WEBHOOK_SECRET`) |
| `GET /audit` | journal d'audit |

Erreurs au format stable : `{"error": {"code": "...", "message": "..."}}`.

## Données et modèle

Le modèle est entraîné sur de **vrais logs CI/CD** : 671 échecs distincts venant de 176 dépôts publics.

| Source | CI | Licence |
| --- | --- | --- |
| [LogChunks](https://zenodo.org/records/3632351) | Travis CI | CC-BY 4.0 |
| [CI-REPAIR-BENCH](https://huggingface.co/datasets/ci-benchmark-user/ci-repair-bench) | GitHub Actions | non précisée : textes non redistribués |

- **Modèle** : TF-IDF (mots et caractères) + régression logistique, `models/failure_classifier.joblib`.
- **Décision** : les règles traitent seules l'authentification, la mémoire et le déploiement ; le modèle couvre
  les autres catégories ; l'agent s'abstient s'il n'est pas assez sûr.
- **Mesure** (validation croisée, projets jamais vus) : l'agent répond à 80 % des échecs et a raison dans 86 % de
  ces réponses. Avec les règles seules, il ne répondait qu'à 33 % des échecs. Détails : `docs/evaluation.md`.

Le modèle est fourni, rien à entraîner pour utiliser le projet. Pour le reconstruire :

```bash
pip install -r requirements-train.txt
python scripts/build_dataset.py    # télécharge les sources, vérifie leur empreinte, prépare le corpus
python scripts/train_model.py      # entraîne, évalue, écrit models/
```

Les étiquettes sont dans `data/dataset/annotations.csv`. Elles ont été posées par une IA à la lecture des logs :
**l'équipe doit en relire un échantillon**, les corriger si besoin, puis relancer l'entraînement.

## Tests, qualité, évaluation

```bash
pytest -q                          # tests
ruff check .                       # lint (lancé aussi par la CI)
python scripts/evaluate.py --write # mesure sur data/eval_cases.json -> docs/evaluation.md
```

## Structure

```
src/        main.py (API) · agent.py (boucle) · analyzer.py · policy.py · actions.py
            classifier.py (modèle) · log_signal.py (extraction de l'erreur) · store.py (incidents)
            cicd.py (mock + GitHub) · llm.py (optionnel) · audit.py · schemas.py · config.py
tests/      tests de l'analyseur, du modèle, de la politique, du stockage et de l'API
data/       logs d'exemple (réels et simulés), étiquettes et jeu d'évaluation
models/     modèle entraîné et ses mesures
docs/       cahier des charges (LaTeX), architecture, évaluation, guide débutant, rapport, questionnaire, soutenance
frontend/   interface React (Vite)
scripts/    build_dataset.py · train_model.py · evaluate.py
```

## Mode GitHub réel (optionnel)

Dans `.env` : `CICD_MODE=github`, `GITHUB_TOKEN`, `GITHUB_REPO`. Garder `DRY_RUN=true` tant que
les règles ne sont pas validées. Le token ne doit jamais être commité.

## Limites connues

- Le modèle est faible sur la configuration (35 % des cas retrouvés) et la compilation (40 %).
- Authentification, mémoire et déploiement ne sont pas mesurés sur de vrais logs : exemples publics trop rares.
- Les seuils ont été choisis sur les mêmes plis que la mesure : les scores sont légèrement optimistes.
- `open_pr` côté GitHub reste à implémenter (prévu en semaine 3) ; en mock il est simulé.
- Les 19 cas de `data/eval_cases.json` sont écrits à la main : ils servent de test de non-régression, pas de mesure.
