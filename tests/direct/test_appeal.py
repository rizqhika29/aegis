"""Appeal tests: who may appeal, what counts as new evidence, second ruling."""

import json

from helpers import (
    APPEAL_EVIDENCE_URL,
    APPEAL_PROMPT,
    AUDIT_BODY_V2,
    EVIDENCE_URL,
    GEN,
    PRIMARY_PROMPT,
    decision,
    llm_json,
    make_proposal,
    open_proposal,
)

JUSTIFICATION = (
    "The audit addendum published after the primary ruling re-tests both medium "
    "findings and confirms they are fixed, which the primary review could not see."
)


def vetoed_proposal(dao, vm, proposer):
    proposal_id = make_proposal(dao, vm, proposer, amount=5 * GEN)
    vm.mock_web(r".*dao\.example\.org.*", {"status": 200, "body": "Audit report body."})
    vm.mock_llm(PRIMARY_PROMPT, llm_json(decision("VETO", 80, ["C1"])))
    dao.review_proposal(proposal_id)
    assert dao.get_proposal(proposal_id)["status"] == "vetoed"
    return proposal_id


def mock_appeal(vm, verdict="ALLOW", risk=10, clauses=None):
    vm.mock_web(r".*dao\.example\.org.*", {"status": 200, "body": AUDIT_BODY_V2})
    vm.mock_llm(APPEAL_PROMPT, llm_json(decision(verdict, risk, clauses)))


def test_only_proposer_can_appeal(dao, direct_vm, direct_owner, direct_alice):
    dao.add_member(direct_alice.as_hex, 1)
    proposal_id = vetoed_proposal(dao, direct_vm, direct_owner)
    direct_vm.sender = direct_alice
    with direct_vm.expect_revert("only the proposer"):
        dao.appeal(proposal_id, json.dumps([APPEAL_EVIDENCE_URL]), JUSTIFICATION)


def test_cannot_appeal_allowed_proposal(funded_dao, direct_vm, direct_owner):
    proposal_id = open_proposal(funded_dao, direct_vm, direct_owner)
    with direct_vm.expect_revert("only a vetoed proposal"):
        funded_dao.appeal(proposal_id, json.dumps([APPEAL_EVIDENCE_URL]), JUSTIFICATION)


def test_appeal_requires_new_evidence(dao, direct_vm, direct_owner):
    proposal_id = vetoed_proposal(dao, direct_vm, direct_owner)
    with direct_vm.expect_revert("not seen before"):
        dao.appeal(proposal_id, json.dumps([EVIDENCE_URL]), JUSTIFICATION)


def test_appeal_requires_justification(dao, direct_vm, direct_owner):
    proposal_id = vetoed_proposal(dao, direct_vm, direct_owner)
    with direct_vm.expect_revert("at least 60 characters"):
        dao.appeal(proposal_id, json.dumps([APPEAL_EVIDENCE_URL]), "too short")


def test_successful_appeal_overturns_veto(funded_dao, direct_vm, direct_owner):
    proposal_id = vetoed_proposal(funded_dao, direct_vm, direct_owner)
    direct_vm.clear_mocks()
    mock_appeal(direct_vm, "ALLOW", 18)

    review_id = funded_dao.appeal(proposal_id, json.dumps([APPEAL_EVIDENCE_URL]), JUSTIFICATION)

    proposal = funded_dao.get_proposal(proposal_id)
    assert proposal["status"] == "allowed"
    assert proposal["verdict"] == "ALLOW"
    assert proposal["appeal_used"] is True
    review = funded_dao.get_review(review_id)
    assert review["tier"] == "appeal"
    assert review["verdict"] == "ALLOW"
    assert len(funded_dao.get_proposal_reviews(proposal_id)) == 2


def test_appeal_can_uphold_veto(dao, direct_vm, direct_owner):
    proposal_id = vetoed_proposal(dao, direct_vm, direct_owner)
    direct_vm.clear_mocks()
    mock_appeal(direct_vm, "VETO", 85, ["C1"])

    dao.appeal(proposal_id, json.dumps([APPEAL_EVIDENCE_URL]), JUSTIFICATION)

    proposal = dao.get_proposal(proposal_id)
    assert proposal["status"] == "vetoed"
    assert proposal["verdict"] == "VETO"
    assert proposal["appeal_used"] is True


def test_appeal_can_only_be_used_once(dao, direct_vm, direct_owner):
    proposal_id = vetoed_proposal(dao, direct_vm, direct_owner)
    direct_vm.clear_mocks()
    mock_appeal(direct_vm, "VETO", 85, ["C1"])
    dao.appeal(proposal_id, json.dumps([APPEAL_EVIDENCE_URL]), JUSTIFICATION)

    with direct_vm.expect_revert("appeal already used"):
        dao.appeal(proposal_id, json.dumps([APPEAL_EVIDENCE_URL + "?v=2"]), JUSTIFICATION)


def test_appeal_still_obeys_deterministic_rules(dao, direct_vm, direct_owner):
    # Treasury is empty, so even a favourable appeal cannot lift the veto.
    proposal_id = vetoed_proposal(dao, direct_vm, direct_owner)
    direct_vm.clear_mocks()
    mock_appeal(direct_vm, "ALLOW", 5)

    review_id = dao.appeal(proposal_id, json.dumps([APPEAL_EVIDENCE_URL]), JUSTIFICATION)

    assert dao.get_proposal(proposal_id)["verdict"] == "VETO"
    assert "INSUFFICIENT_TREASURY" in dao.get_review(review_id)["flags"]
