# Changelog

## [Non publié]
- Squelette backend FastAPI, analyseur par règles, politique de sécurité, journal d'audit
- Jeu d'évaluation (19 cas) et script `scripts/evaluate.py`
- Interface React minimale
- Interface React refaite : tableau de bord moderne (thème clair/sombre, KPIs, filtres, panneau de détail,
  trace de l'agent, confirmation des actions à risque élevé, notifications, actualisation auto)
- Correctif : `MAX_RETRIES` est désormais appliqué (les relances automatiques d'un même run sont comptées)
- Correctif : une action en échec (ex. `open_pr` GitHub non implémenté) passe l'incident en `failed`
  au lieu de faire planter `/analyze` ou d'être marquée `executed`
- Proxy Vite configurable (`API_URL`), origines CORS configurables (`CORS_ORIGINS`)
- Nouvelle route `GET /runs/{id}/logs`, `/health` expose les paramètres de la politique
- CI : build du frontend ; `evaluate.py` affiche correctement les accents sous Windows
