"""Figures du rapport. Les chiffres du modèle viennent de models/metrics.json.
Usage (depuis la racine du dépôt) : python docs/rapport/figures/sources/figures.py"""
import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
from matplotlib.patches import FancyBboxPatch  # noqa: E402

OUT = Path(__file__).resolve().parent.parent
M = json.loads((OUT.parents[2] / "models" / "metrics.json").read_text(encoding="utf-8"))
TEAL, NAVY, ORANGE, GREY, RED = "#12A19A", "#0B1F33", "#E8932A", "#8A9BB0", "#C9473F"
plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 9.5, "axes.spines.top": False,
                     "axes.spines.right": False, "text.color": NAVY, "axes.labelcolor": NAVY,
                     "pdf.fonttype": 42})
FR = {"test_failure": "Tests", "lint_error": "Lint", "build_error": "Build", "timeout_network": "Réseau",
      "missing_dependency": "Dépendance", "config_error": "Configuration", "unknown": "Abstention"}


def fr(v):
    return f"{int(v * 1000 + 5) // 10} %"


def save(fig, name):
    fig.tight_layout()
    fig.savefig(OUT / name, bbox_inches="tight")
    plt.close(fig)


# ---------- Schémas ----------
def canvas(w, h, size):
    fig, ax = plt.subplots(figsize=size)
    ax.set_xlim(0, w)
    ax.set_ylim(0, h)
    ax.axis("off")
    return fig, ax


def tint(c):
    r, g, b = (int(c[i:i + 2], 16) for i in (1, 3, 5))
    return tuple((255 - (255 - v) * 0.13) / 255 for v in (r, g, b))


def box(ax, x, y, w, h, title, sub="", c=NAVY, fs=9):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0,rounding_size=0.12", fc=tint(c), ec=c, lw=1.3))
    n = sub.count("\n") + 1 if sub else 0
    ax.text(x + w / 2, y + h / 2 + 0.13 * n, title, ha="center", va="center", weight="bold", fontsize=fs)
    if sub:
        ax.text(x + w / 2, y + h / 2 - 0.17, sub, ha="center", va="center", fontsize=fs - 1.7, linespacing=1.25)


def arrow(ax, *pts, label="", at=None, both=False, dash=False, c=NAVY):
    xs, ys = zip(*pts, strict=True)
    if len(pts) > 2:
        ax.plot(xs[:-1], ys[:-1], color=c, lw=1.2, ls="--" if dash else "-", solid_capstyle="butt")
    ax.annotate("", xy=pts[-1], xytext=pts[-2],
                arrowprops={"arrowstyle": "<|-|>" if both else "-|>", "color": c, "lw": 1.2, "shrinkA": 0,
                            "shrinkB": 0, "ls": "--" if dash else "-", "mutation_scale": 11})
    if label:
        ax.text(*at, label, fontsize=7.3, ha="center", va="center", bbox={"fc": "white", "ec": "none", "pad": 1})


def architecture():
    fig, ax = canvas(13.4, 7.4, (10.2, 5.6))
    box(ax, 0.2, 5.9, 2.5, 1.1, "Interface React", "4 écrans (Vite)")
    box(ax, 4.1, 5.9, 2.5, 1.1, "API FastAPI", "main.py")
    box(ax, 8.0, 5.9, 2.5, 1.1, "GitHub Actions", "ou data/logs/", GREY)
    box(ax, 4.1, 3.9, 2.5, 1.1, "Agent (boucle)", "agent.py", TEAL)
    box(ax, 8.0, 3.9, 2.5, 1.1, "Connecteur CI/CD", "cicd.py", GREY)
    box(ax, 0.2, 3.9, 2.5, 1.1, "SQLite", "audit.py, store.py")
    box(ax, 0.2, 1.75, 2.9, 1.15, "Analyseur", "analyzer.py\nrègles + modèle", TEAL)
    box(ax, 3.75, 1.75, 2.6, 1.15, "LLM (option)", "llm.py\nexplication", GREY)
    box(ax, 7.0, 1.75, 2.6, 1.15, "Politique", "policy.py\nrisque, seuil", ORANGE)
    box(ax, 10.5, 1.75, 2.6, 1.15, "Actions", "actions.py\nDRY_RUN", ORANGE)
    box(ax, 0.2, 0.1, 2.9, 0.95, "Extraction", "log_signal.py", TEAL)
    box(ax, 3.75, 0.1, 2.6, 0.95, "Modèle entraîné", "classifier.py", TEAL)
    arrow(ax, (2.7, 6.45), (4.1, 6.45), both=True, label="REST / JSON", at=(3.4, 6.68))
    arrow(ax, (8.0, 6.6), (6.6, 6.6), label="webhook signé", at=(7.3, 6.83))
    arrow(ax, (5.35, 5.9), (5.35, 5.0), label="handle()", at=(5.95, 5.45))
    arrow(ax, (6.6, 4.45), (8.0, 4.45), label="get_logs", at=(7.3, 4.67))
    arrow(ax, (9.25, 5.0), (9.25, 5.9), both=True)
    arrow(ax, (4.1, 4.45), (2.7, 4.45), label="trace", at=(3.4, 4.67))
    ax.plot([1.65, 8.3], [3.35, 3.35], color=NAVY, lw=1.2)
    ax.plot([5.35, 5.35], [3.9, 3.35], color=NAVY, lw=1.2)
    for x in (1.65, 5.05, 8.3):
        arrow(ax, (x, 3.35), (x, 2.9))
    arrow(ax, (9.6, 2.32), (10.5, 2.32), label="autorisé", at=(10.05, 2.55))
    arrow(ax, (11.8, 2.9), (11.8, 4.45), (10.5, 4.45), label="relance, rollback", at=(11.8, 3.6))
    arrow(ax, (1.65, 1.75), (1.65, 1.05), both=True)
    arrow(ax, (3.1, 0.57), (3.75, 0.57))
    arrow(ax, (5.05, 1.05), (5.05, 1.4), (2.75, 1.4), (2.75, 1.75), label="probabilités", at=(4.0, 1.4))
    save(fig, "architecture.pdf")


def boucle():
    fig, ax = canvas(14.2, 5.9, (10.4, 4.3))
    top = [("Requête", "run_id, log_text\nou webhook", NAVY), ("fetch_logs", "lecture du log", TEAL),
           ("analyze_logs", "masquage, extraction,\nrègles + modèle", TEAL), ("explain_with_llm", "optionnel", GREY),
           ("policy.decide", "risque, seuil", ORANGE)]
    for k, (t, s, c) in enumerate(top):
        box(ax, 0.1 + k * 2.85, 4.5, 2.4, 1.2, t, s, c)
        if k:
            arrow(ax, (k * 2.85 - 0.35, 5.1), (k * 2.85 + 0.1, 5.1))
    row = [("resolved_auto", "exécutée ou simulée", TEAL, "auto"), ("failed", "action en erreur", RED, "erreur"),
           ("awaiting_approval", "attend un humain", ORANGE, "validation"),
           ("no_action", "à corriger ou abstention", GREY, "aucune")]
    ax.plot([1.7, 12.7], [3.95, 3.95], color=NAVY, lw=1.2)
    ax.plot([12.7, 12.7], [4.5, 3.95], color=NAVY, lw=1.2)
    for k, (t, s, c, lab) in enumerate(row):
        x = 0.4 + k * 3.66
        box(ax, x, 2.2, 2.65, 1.1, t, s, c)
        arrow(ax, (x + 1.32, 3.95), (x + 1.32, 3.3), label=lab, at=(x + 1.32, 3.72))
    box(ax, 5.7, 0.2, 2.3, 0.9, "executed", "", TEAL)
    box(ax, 10.1, 0.2, 2.3, 0.9, "rejected", "", GREY)
    ax.plot([6.85, 11.25], [1.65, 1.65], color=NAVY, lw=1.2)
    ax.plot([9.04, 9.04], [2.2, 1.65], color=NAVY, lw=1.2)
    arrow(ax, (6.85, 1.65), (6.85, 1.1), label="approve", at=(6.85, 1.45))
    arrow(ax, (11.25, 1.65), (11.25, 1.1), label="reject", at=(11.25, 1.45))
    box(ax, 0.4, 0.2, 3.7, 0.9, "SQLite : audit et incidents", "", NAVY)
    arrow(ax, (1.72, 2.2), (1.72, 1.1), dash=True)
    arrow(ax, (5.7, 0.65), (4.1, 0.65), dash=True)
    save(fig, "boucle.pdf")


def decision():
    fig, ax = canvas(13, 6.3, (9.6, 4.65))
    box(ax, 0.1, 4.9, 2.5, 1.1, "Log masqué", "étape en échec extraite", NAVY)
    box(ax, 3.6, 5.2, 2.7, 0.95, "Règles", "9 motifs", TEAL)
    box(ax, 3.6, 3.95, 2.7, 0.95, "Modèle", "probabilité par catégorie", TEAL)
    arrow(ax, (2.6, 5.6), (3.6, 5.67))
    arrow(ax, (2.6, 5.2), (3.6, 4.5))
    rows = [("Règle accès, mémoire ou déploiement", "La règle décide seule", ORANGE),
            ("Règle et modèle d'accord", "Catégorie commune, confiance la plus haute", TEAL),
            ("Désaccord", "La règle gagne, sauf si modèle ≥ 0,85", TEAL),
            ("Modèle seul ≥ 0,50 avec preuves", "Le modèle décide", TEAL),
            ("Sinon", "Abstention, humain", GREY)]
    for k, (q, a, c) in enumerate(rows):
        y = 5.25 - k * 1.22
        ax.text(7.35, y + 0.45, q, fontsize=8.6, va="center")
        box(ax, 7.3, y - 0.28, 5.5, 0.52, a, "", c, 8.6)
    ax.plot([6.3, 6.75], [5.67, 5.67], color=NAVY, lw=1.2)
    ax.plot([6.3, 6.75], [4.42, 4.42], color=NAVY, lw=1.2)
    ax.plot([6.75, 6.75], [5.67, 0.35], color=NAVY, lw=1.2)
    for k in range(5):
        arrow(ax, (6.75, 5.23 - k * 1.22), (7.3, 5.23 - k * 1.22))
    save(fig, "decision.pdf")


def synoptique():
    fig, ax = canvas(15.6, 7.0, (10.6, 4.8))
    box(ax, 0.1, 5.4, 2.7, 1.25, "1. Source", "GitHub Actions\nou data/logs/")
    box(ax, 4.2, 5.4, 2.7, 1.25, "2. Prétraitement", "log_signal.py\nmasquage, extraction")
    box(ax, 8.3, 5.4, 2.9, 1.25, "3. Analyse hybride", "règles + modèle\n(scikit-learn)", TEAL)
    box(ax, 12.7, 5.4, 2.7, 1.25, "Explication LLM", "llm.py (Claude)\noptionnelle", GREY)
    box(ax, 4.2, 3.0, 2.7, 1.25, "Données réelles", "LogChunks,\nCI-REPAIR-BENCH", GREY)
    box(ax, 8.3, 3.0, 2.9, 1.25, "Entraînement", "TF-IDF + régression\nlogistique, 5 plis", TEAL)
    box(ax, 12.7, 3.0, 2.7, 1.25, "4. Politique", "policy.py\nauto / humain / rien", ORANGE)
    box(ax, 0.1, 3.0, 2.7, 1.25, "SQLite", "audit et incidents")
    box(ax, 0.1, 0.4, 2.7, 1.25, "Utilisateur", "développeur,\ningénieur DevOps")
    box(ax, 4.2, 0.4, 2.7, 1.25, "6. Interface web", "React + Vite")
    box(ax, 8.3, 0.4, 2.9, 1.25, "5. API REST", "FastAPI, Uvicorn")
    box(ax, 12.7, 0.4, 2.7, 1.25, "Actions", "relance, PR,\nrollback (DRY_RUN)", ORANGE)
    arrow(ax, (2.8, 6.02), (4.2, 6.02), label="log brut", at=(3.5, 6.25))
    arrow(ax, (6.9, 6.02), (8.3, 6.02), label="log masqué", at=(7.6, 6.25))
    arrow(ax, (11.2, 6.02), (12.7, 6.02), label="diagnostic", at=(11.95, 6.25))
    arrow(ax, (14.05, 5.4), (14.05, 4.25))
    arrow(ax, (6.9, 3.62), (8.3, 3.62), label="671 échecs", at=(7.6, 3.85))
    arrow(ax, (9.75, 4.25), (9.75, 5.4), label="modèle", at=(9.75, 4.82))
    arrow(ax, (14.05, 3.0), (14.05, 1.65), label="autorisé", at=(14.05, 2.35))
    arrow(ax, (12.7, 3.3), (11.95, 3.3), (11.95, 1.3), (11.2, 1.3), both=False, label="incident", at=(11.95, 2.3))
    arrow(ax, (8.3, 1.02), (6.9, 1.02), both=True, label="REST", at=(7.6, 1.25))
    arrow(ax, (4.2, 1.02), (2.8, 1.02), both=True, label="approuver", at=(3.5, 1.25))
    arrow(ax, (8.9, 1.65), (8.9, 2.35), (1.45, 2.35), (1.45, 3.0), dash=True, label="trace de chaque étape",
          at=(5.5, 2.35))
    save(fig, "synoptique.pdf")


# ---------- Graphiques ----------
def repartition():
    cats = sorted(M["per_class"].items(), key=lambda kv: kv[1]["support"])
    fig, ax = plt.subplots(figsize=(7.2, 2.7))
    vals = [v["support"] for _, v in cats]
    ax.barh([FR[c] for c, _ in cats], vals, color=TEAL, height=0.62)
    for i, v in enumerate(vals):
        ax.text(v + 4, i, f"{v} ({fr(v / sum(vals))})", va="center", fontsize=9)
    ax.set_xlim(0, 335)
    ax.set_xlabel(f"Échecs distincts ({sum(vals)} au total)")
    save(fig, "repartition.pdf")


def comparaison():
    rows = [("Règles seules (avant)", "rules_only"), ("Naive Bayes", "naive_bayes"),
            ("Régression logistique", "logistic_regression"), ("SVM linéaire", "linear_svm"),
            ("Agent complet (retenu)", "agent")][::-1]
    fig, axes = plt.subplots(1, 3, figsize=(8.6, 2.6), sharey=True)
    for ax, (title, key) in zip(axes, [("Échecs auxquels il répond", "coverage"),
                                       ("Justes quand il répond", "accuracy_when_answering"),
                                       ("Justes sur l'ensemble", "accuracy")], strict=True):
        vals = [M["comparison"][k][key] for _, k in rows]
        ax.barh([n for n, _ in rows], vals, height=0.6, color=[TEAL if k == "agent" else GREY for _, k in rows])
        for i, v in enumerate(vals):
            ax.text(v + 0.02, i, fr(v), va="center", fontsize=8.5)
        ax.set_xlim(0, 1.25)
        ax.set_title(title, fontsize=9.5, loc="left")
        ax.set_xticks([])
        ax.spines["bottom"].set_visible(False)
        ax.tick_params(axis="y", length=0)
    save(fig, "comparaison.pdf")


def seuils():
    pts = [p for p in M["by_threshold"] if p["threshold"] >= 0.5]
    x = [p["threshold"] * 100 for p in pts]
    fig, ax = plt.subplots(figsize=(7.2, 2.9))
    for key, c, name, dy in (("accuracy", TEAL, "Réponses justes", 4), ("coverage", ORANGE, "Échecs couverts", -10)):
        y = [p[key] * 100 for p in pts]
        ax.plot(x, y, color=c, lw=2, marker="o", ms=6)
        for a, b in zip(x, y, strict=True):
            ax.text(a, b + dy, f"{b:.0f} %", ha="center", fontsize=8.5)
        ax.text(91.5, y[-1], name, va="center", fontsize=9)
    ax.axvline(70, color=NAVY, ls=":", lw=1.2)
    ax.text(70.6, 12, "seuil d'action\nautomatique", fontsize=8.5)
    ax.set_xlim(47, 104)
    ax.set_ylim(0, 112)
    ax.set_xticks(x)
    ax.set_xlabel("Confiance minimale exigée (%)")
    ax.set_yticks([0, 50, 100])
    save(fig, "seuils.pdf")


def confusion():
    lab, col, mat = M["confusion"]["labels"], M["confusion"]["columns"], M["confusion"]["matrix"]
    order = sorted(range(len(lab)), key=lambda i: -sum(mat[i]))
    names = [lab[i] for i in order]
    cols = [col.index(n) for n in names] + [col.index("unknown")]
    grid = [[mat[i][j] / sum(mat[i]) for j in cols] for i in order]
    fig, ax = plt.subplots(figsize=(6.9, 3.6))
    cmap = matplotlib.colors.LinearSegmentedColormap.from_list("t", ["#FFFFFF", TEAL])
    ax.imshow(grid, cmap=cmap, vmin=0, vmax=1, aspect="auto")
    for r, i in enumerate(order):
        for c, j in enumerate(cols):
            ax.text(c, r, mat[i][j], ha="center", va="center", fontsize=9, color="white" if grid[r][c] > 0.7 else NAVY)
    ax.set_xticks(range(len(cols)), [FR[col[j]] for j in cols], rotation=25, ha="right")
    ax.set_yticks(range(len(names)), [FR[n] for n in names])
    ax.set_xlabel("Réponse de l'agent")
    ax.set_ylabel("Vraie catégorie")
    ax.tick_params(length=0)
    for s in ax.spines.values():
        s.set_visible(False)
    save(fig, "confusion.pdf")


for draw in (architecture, boucle, decision, synoptique, repartition, comparaison, seuils, confusion):
    draw()
