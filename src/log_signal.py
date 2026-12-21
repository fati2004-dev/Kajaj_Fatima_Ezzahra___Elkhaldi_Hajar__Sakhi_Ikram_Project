"""Extraction du signal d'erreur d'un log CI/CD.

Un log réel fait souvent plusieurs Mo, dont quelques lignes utiles. Ce module est utilisé à
l'identique pour l'entraînement (scripts/build_dataset.py) et en production (src/classifier.py) :
le modèle voit donc exactement le même type de texte dans les deux cas.
"""
import re

ANSI = re.compile(r"\x1b?\[[0-9;]{0,12}[mKGHJ]")
TIMESTAMP = re.compile(r"^\ufeff?\d{4}-\d\d-\d\dT[\d:.]+Z?\s?")
CI_NOISE = re.compile(r"^(travis_(fold|time):\S*|##\[(group|endgroup|debug)\])\s*")
STEP_START = re.compile(r"^(##\[group\])?Run \S|^\$ \S")
STEP_ERROR = re.compile(r"^##\[error\]")
TRAVIS_FAILED = re.compile(r'^The command ".*" (exited with [1-9]\d*|failed)')
EXIT_LINE = re.compile(r"process completed with exit code|the command .{0,200} exited with \d", re.I)
ERROR_HINT = re.compile(
    r"\b(error|errors|err!|fail|failed|failure|failures|fatal|exception|traceback|panicked|denied|"
    r"unauthorized|forbidden|timed? ?out|timeout|refused|unreachable|not found|no such file|"
    r"cannot|could not|couldn't|unable to|undefined|missing|invalid|killed|out of memory|aborted|"
    r"reformatted|offenses|conflict|unavailable)\b|[✖✗❌×]|:\d+:\d+: |^E  ", re.I)

MAX_LINES = 45
MAX_LINE_CHARS = 240


def clean_lines(text: str) -> list[str]:
    """Retire horodatages, couleurs ANSI et marqueurs propres à la CI ; ignore les lignes vides."""
    out = []
    for line in text.replace("\r\n", "\n").split("\n"):
        line = ANSI.sub("", TIMESTAMP.sub("", line)).split("\r")[-1].rstrip()
        if line.strip():
            out.append(line)
    return out


def _pick(lines: list[str]) -> list[str]:
    """Garde l'en-tête de l'étape, les lignes d'erreur (les dernières d'abord) et la fin."""
    if len(lines) <= MAX_LINES:
        return lines
    keep = {0} | set(range(len(lines) - 10, len(lines)))
    hits = [i for i in range(len(lines) - 10) if ERROR_HINT.search(lines[i])]
    # Premières erreurs (la cause) et dernières erreurs (le résumé).
    first, last = hits[:12], hits[-12:]
    for i in first + last:
        keep.update({i, max(0, i - 1)})
    return [lines[i] for i in sorted(keep)][:MAX_LINES + 15]


def failed_steps(text: str) -> list[str]:
    """Une fenêtre de texte par étape en échec (un même run peut échouer à plusieurs endroits)."""
    lines = clean_lines(text)
    steps, start = [], 0
    for i, line in enumerate(lines):
        if STEP_START.match(line):
            start = i
        elif STEP_ERROR.match(line):
            window = lines[max(start, i - 400): i + 1]
            start = i + 1
            if len(window) == 1 and steps and EXIT_LINE.search(line):
                continue
            steps.append(_render(_pick(window)))
    if steps or not lines:
        return steps
    # Travis CI : pas de marqueur d'erreur, mais une ligne « The command ... exited with N ».
    start = 0
    for i, line in enumerate(lines):
        if TRAVIS_FAILED.match(line):
            return [_render(_pick(lines[max(start, i - 4000): i + 1]))]
        if STEP_START.match(CI_NOISE.sub("", line)):
            start = i
    return [_render(_pick(lines[-4000:]))]


def _render(lines: list[str]) -> str:
    return "\n".join(CI_NOISE.sub("", x)[:MAX_LINE_CHARS] for x in lines)


def error_window(text: str) -> str:
    """Fenêtre principale : la première étape en échec (les suivantes en découlent souvent)."""
    steps = failed_steps(text)
    return steps[0] if steps else ""
