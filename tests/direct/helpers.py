"""Shared helpers for Aegis direct-mode tests."""

import json
from datetime import datetime, timedelta

DAO_PATH = "contracts/dao_guard.py"
GEN = 10**18

# Prompt markers. The primary and appeal prompts share no sentinel text, so a
# mock registered for one never shadows the other.
PRIMARY_PROMPT = r"constitutional review layer"
APPEAL_PROMPT = r"reviewing an APPEAL"

EVIDENCE_URL = "https://dao.example.org/reports/audit-2026"
APPEAL_EVIDENCE_URL = "https://dao.example.org/reports/audit-2026-addendum"

AUDIT_BODY = (
    "Independent audit of the DAO treasury module. Scope: access control, payout "
    "logic, guard review path. Result: 2 medium findings, both remediated. "
    "No critical issues. Full report attached."
)

AUDIT_BODY_V2 = (
    "Addendum to the audit. The two medium findings were re-tested after the "
    "remediation commit and are confirmed fixed. Sign-off by the audit firm."
)

SUMMARY = (
    "This proposal funds a two-week security audit of the treasury module by an "
    "independent firm. The scope covers access control, payout logic and the guard "
    "review path. Deliverables are a public report and a remediation plan."
)

CLAUSES = [
    (
        "C1",
        "Treasury safety",
        "No single transfer above 10 GEN may be executed without a council "
        "supermajority. Treasury value must never be paid to an address that is "
        "not named in the proposal.",
        "critical",
    ),
    (
        "C2",
        "Evidence standard",
        "Every treasury proposal must cite at least one public, verifiable "
        "evidence URL that supports the stated amount and recipient.",
        "high",
    ),
    (
        "C3",
        "Conflict of interest",
        "A proposer may not be the sole beneficiary of a proposal, and must "
        "disclose any material interest in the recipient.",
        "medium",
    ),
]


def llm_json(obj) -> str:
    """Double-encode a JSON mock the way genlayer-test 0.30 expects it."""
    return json.dumps(json.dumps(obj, sort_keys=True))


def decision(
    verdict="ALLOW",
    risk=10,
    clauses=None,
    injection=False,
    reasoning="The proposal is consistent with the active clauses.",
):
    return {
        "verdict": verdict,
        "risk_score": risk,
        "violated_clauses": clauses or [],
        "reasoning": reasoning,
        "injection_detected": injection,
        "confidence": 80,
    }


def make_actions(amount=5 * GEN, to="0x0000000000000000000000000000000000000001"):
    return json.dumps([{"kind": "transfer", "to": to, "amount_atto": str(amount)}])


def advance(vm, seconds=3700):
    """Move the VM clock forward so the execution timelock has elapsed."""
    base = datetime.fromisoformat(str(vm._datetime).replace("Z", "+00:00"))
    vm.warp((base + timedelta(seconds=seconds)).isoformat())


def approve(dao, vm, proposal_id, voters):
    """Cast one yes vote per voter, finalize, and skip the timelock."""
    for voter in voters:
        vm.sender = voter
        dao.vote(proposal_id, True)
    dao.finalize(proposal_id)
    advance(vm)
    return dao.get_proposal(proposal_id)


def open_proposal(dao, vm, proposer, amount=5 * GEN, verdict="ALLOW", risk=10, clauses=None):
    """Create a treasury proposal and run a mocked primary guard review."""
    proposal_id = make_proposal(dao, vm, proposer, amount=amount)
    vm.mock_web(r".*dao\.example\.org.*", {"status": 200, "body": "Audit report body."})
    vm.mock_llm(PRIMARY_PROMPT, llm_json(decision(verdict, risk, clauses)))
    dao.review_proposal(proposal_id)
    return proposal_id


def make_proposal(
    contract,
    vm,
    sender,
    *,
    title="Fund the 2026 treasury security audit",
    summary=SUMMARY,
    actions_json=None,
    evidence=None,
    category="treasury",
    recipient=None,
    amount=5 * GEN,
):
    recipient = recipient or sender
    recipient_hex = recipient.as_hex if hasattr(recipient, "as_hex") else str(recipient)
    actions_json = actions_json if actions_json is not None else make_actions(amount, recipient_hex)
    evidence = evidence if evidence is not None else [EVIDENCE_URL]
    vm.sender = sender
    return contract.create_proposal(
        title,
        summary,
        actions_json,
        json.dumps(evidence),
        category,
        recipient_hex,
        amount,
    )
