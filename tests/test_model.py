"""Tests du modèle, de l'extraction du signal et de la fusion règles + modèle."""
import pytest
from fastapi.testclient import TestClient

from src import classifier
from src.analyzer import analyze, combine, match_rules
from src.classifier import Prediction
from src.log_signal import error_window, failed_steps
from src.main import create_app


def test_failed_step_is_found_in_the_middle_of_a_github_log():
    log = "\n".join(["##[group]Run make lint", "ok", *["bruit"] * 500, "##[group]Run pytest",
                     "FAILED tests/test_a.py::test_b", "##[error]Process completed with exit code 1.",
                     *["Cleaning up"] * 500])
    window = error_window(log)
    assert "FAILED tests/test_a.py" in window and "bruit" not in window and "Cleaning" not in window


def test_each_failed_step_is_separated():
    log = "Run a\nerror: A\n##[error]Process completed with exit code 1.\nRun b\nerror: B\n##[error]exit 2"
    assert len(failed_steps(log)) == 2


def test_travis_failed_command_is_isolated():
    log = '$ bundle install\nok\n$ rake\nrake aborted!\nThe command "rake" exited with 1.\n$ cleanup\nDone.'
    assert error_window(log) == '$ rake\nrake aborted!\nThe command "rake" exited with 1.'


@pytest.mark.parametrize(("run_id", "expected"), [
    ("real-rust-build", "build_error"), ("real-ruby-rubocop", "lint_error"),
    ("real-php-unittest", "test_failure"), ("real-java-rxjava", "test_failure"),
])
def test_model_diagnoses_real_logs_it_never_saw(run_id, expected):
    from src.cicd import MockClient

    assert analyze(MockClient().get_logs(run_id)).category == expected


def test_agent_still_works_without_model(monkeypatch):
    monkeypatch.setattr(classifier, "load", lambda: None)
    d = analyze("ModuleNotFoundError: No module named 'pandas'")
    assert d.category == "missing_dependency" and d.method == "rules"
    assert analyze("something weird happened").abstained


def test_model_can_never_override_a_sensitive_rule():
    text = "Error: 403 Forbidden"
    d = combine(match_rules(text), Prediction("timeout_network", 0.99, [], []), text)
    assert d.category == "auth_error" and d.recommended_action == "none"


def test_model_must_be_very_sure_to_contradict_a_rule():
    text = "curl: ETIMEDOUT"
    assert combine(match_rules(text), Prediction("lint_error", 0.6, [], []), text).category == "timeout_network"
    assert combine(match_rules(text), Prediction("lint_error", 0.9, [], []), text).category == "lint_error"


def test_hesitant_model_alone_abstains():
    d = combine(None, Prediction("lint_error", 0.45, [], []), "???")
    assert d.abstained and d.recommended_action == "none" and d.alternatives[0].category == "lint_error"


def test_skipped_tests_and_lowercase_keys_are_not_failures():
    assert match_rules("SKIPPED [1] test_x.py:14: could not import: No module named 'cupy'") is None
    assert match_rules("KeyError: 'content'") is None
    assert match_rules("KeyError: 'DATABASE_URL'").category == "config_error"


def test_model_card_and_run_details():
    client = TestClient(create_app())
    card = client.get("/model").json()
    assert card["loaded"] and card["metrics"]["comparison"]["agent"]["accuracy"] > \
        card["metrics"]["comparison"]["rules_only"]["accuracy"]
    kinds = {r["kind"] for r in client.get("/runs/details").json()}
    assert kinds == {"real", "simulated"}
