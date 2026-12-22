"""The Burgess Principle test is strictly binary: SOVEREIGN or NULL.

AMBIGUOUS is a working note only, carried as a separate ``unresolved`` flag,
and is classed as NULL until determined otherwise. Older inputs that say
AMBIGUOUS are read as NULL.
"""

from __future__ import annotations

import copy
import hashlib
import json

from iris import claim_builder, null_hunter
from verifiable_oversight.core.binary_test import BinaryTest, Verdict
from verifiable_oversight.core.decision_record import DecisionRecord


def test_verdict_has_only_two_members():
    assert [v.value for v in Verdict] == ["SOVEREIGN", "NULL"]
    assert not hasattr(Verdict, "AMBIGUOUS")


def test_legacy_ambiguous_input_reads_as_null():
    assert Verdict("AMBIGUOUS") is Verdict.NULL
    assert Verdict("ambiguous") is Verdict.NULL


def test_missing_information_is_unresolved_null_not_a_third_verdict():
    result = BinaryTest(named_person="A. Person").assess(ambiguous_if_missing=True)
    assert result.verdict is Verdict.NULL
    assert result.unresolved is True
    assert result.working_note and "working note" in result.working_note


def test_confirmed_absence_is_null_without_unresolved_flag():
    result = BinaryTest().assess()
    assert result.verdict is Verdict.NULL
    assert result.unresolved is False


def test_legacy_stored_ambiguous_record_loads_as_null_and_keeps_fingerprint():
    record = DecisionRecord.create(subject="s", institution="i", binary_test=BinaryTest())
    legacy = copy.deepcopy(record.to_dict())
    legacy["verdict"] = "AMBIGUOUS"
    excluded = ("fingerprint", "signature", "public_key", "signed_at", "reasoning")
    canonical = {k: v for k, v in legacy.items() if k not in excluded}
    legacy["fingerprint"] = hashlib.sha256(
        json.dumps(canonical, sort_keys=True, ensure_ascii=True).encode()
    ).hexdigest()

    loaded = DecisionRecord.from_dict(legacy)
    assert loaded.verdict is Verdict.NULL
    assert loaded.result.unresolved is True
    assert loaded.verify_integrity() is True


def test_claim_builder_vague_reply_is_null_and_unresolved():
    text = "Your matter was reviewed in line with policy and subject to human review."
    assert claim_builder.classify_institutional_reply(text) == "NULL"
    assert claim_builder.reply_is_unresolved(text) is True
    assert claim_builder.classify_scenario(text)["template"] == "FOLLOW_UP_WEASEL_RESPONSE.md"


def test_null_hunter_process_language_is_unresolved_null():
    result = null_hunter.scan("Our systems are subject to human oversight.")
    assert result.classification == "NULL"
    assert result.unresolved is True
    assert "FOLLOW_UP_WEASEL_RESPONSE" in result.suggested_next_step
