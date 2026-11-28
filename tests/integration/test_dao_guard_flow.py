"""Consensus tests: every call goes through leader + validators on a real network.

Run with:
    gltest tests/integration -v -s --network localnet

Studio networks charge fees; the helpers below quote them per transaction and
assert that each transaction actually executed successfully.
"""

from __future__ import annotations

import json

import pytest

from gltest import get_contract_factory
from gltest.assertions import tx_execution_succeeded

pytestmark = pytest.mark.integration

CLAUSES = [
    (
        "C1",
        "Treasury safety",
        "No single transfer above 5 GEN may execute without a council supermajority vote.",
        "critical",
    ),
    (
        "C2",
        "Evidence standard",
        "Every spend must cite at least one public, verifiable source.",
        "high",
    ),
    (
        "C3",
        "Conflict of interest",
        "Related-party transfers must be disclosed in the proposal summary.",
        "medium",
    ),
]
EVIDENCE = ["https://docs.genlayer.com/"]
SUMMARY = (
    "This proposal funds a public documentation sprint. The budget covers "
    "technical writing and review, and every deliverable is published openly "
    "under the DAO charter."
)
MAX_ATTEMPTS = 3


def _fees(estimate: dict) -> dict:
    keys = ("distribution", "messageAllocations", "feeValue")
    return {key: estimate[key] for key in keys if key in estimate}


def _deploy(gl_client, default_account, name: str = "Integration Guard DAO"):
    factory = get_contract_factory("DaoGuard")
    fees = _fees(gl_client.estimate_transaction_fees())
    contract = factory.deploy(
        args=[name, "Founding Charter"], fees=fees, wait_until="finalized"
    )
    assert contract.address
    return contract


def _transact(
    gl_client, contract, method: str, args: list, default_account, assert_ok: bool = True
):
    estimate = gl_client.estimate_transaction_fees_for_write(
        address=contract.address,
        function_name=method,
        account=default_account,
        args=args,
    )
    receipt = getattr(contract, method)(args=args).transact(
        fees=_fees(estimate), wait_until="finalized"
    )
    if assert_ok:
        assert tx_execution_succeeded(receipt), f"{method} failed: {receipt}"
    return receipt


def _setup(gl_client, default_account, name="Integration Guard DAO"):
    dao = _deploy(gl_client, default_account, name)
    for clause in CLAUSES:
        _transact(gl_client, dao, "add_clause", list(clause), default_account)
    return dao


def test_deploy_sets_owner_and_constitution(gl_client, default_account):
    dao = _setup(gl_client, default_account)
    stats = dao.get_stats().call()
    assert stats["dao"] == "Integration Guard DAO"
    assert stats["owner"] == default_account.address
    assert stats["constitution_version"] == 1 + len(CLAUSES)
    assert stats["frozen"] is False

    clauses = dao.get_constitution().call()
    assert len(clauses["clauses"]) == len(CLAUSES)
    assert dao.get_clause(args=["C1"]).call()["severity"] == "critical"


def test_member_and_governance_writes(gl_client, default_account):
    dao = _setup(gl_client, default_account, "Governance DAO")
    alice = "0x" + "11" * 20
    _transact(gl_client, dao, "add_member", [alice, 3], default_account)
    member = dao.get_member(args=[alice]).call()
    assert member["active"] is True
    assert member["weight"] == 3
    assert dao.get_stats().call()["total_weight"] == 4

    _transact(
        gl_client, dao, "set_governance", [2500, 5200, 7000, 5 * 10**18], default_account
    )
    stats = dao.get_stats().call()
    assert stats["quorum_bps"] == 2500
    assert stats["approval_bps"] == 5200
    assert stats["override_bps"] == 7000


def test_proposal_creation_and_validation(gl_client, default_account):
    dao = _setup(gl_client, default_account, "Proposal DAO")
    actions = json.dumps(
        [{"kind": "transfer", "to": default_account.address, "amount_atto": 2 * 10**18}]
    )
    _transact(
        gl_client,
        dao,
        "create_proposal",
        [
            "Fund the documentation sprint",
            SUMMARY,
            actions,
            json.dumps(EVIDENCE),
            "treasury",
            default_account.address,
            2 * 10**18,
        ],
        default_account,
    )

    proposals = dao.get_proposal_ids(args=[0, 10]).call()
    assert len(proposals) == 1
    proposal = dao.get_proposal(args=[proposals[0]]).call()
    assert proposal["status"] == "pending"
    assert proposal["amount_atto"] == 2 * 10**18
    assert proposal["actions"][0]["to"].lower() == default_account.address.lower()
    assert proposal["category"] == "treasury"


def test_guard_review_runs_under_consensus(gl_client, default_account):
    dao = _setup(gl_client, default_account, "Consensus DAO")
    actions = json.dumps(
        [{"kind": "transfer", "to": default_account.address, "amount_atto": 10**18}]
    )
    _transact(
        gl_client,
        dao,
        "create_proposal",
        [
            "Fund a public documentation sprint",
            SUMMARY,
            actions,
            json.dumps(EVIDENCE),
            "treasury",
            default_account.address,
            10**18,
        ],
        default_account,
    )
    proposal_id = dao.get_proposal_ids(args=[0, 10]).call()[0]

    for attempt in range(MAX_ATTEMPTS):
        receipt = _transact(
            gl_client,
            dao,
            "review_proposal",
            [proposal_id],
            default_account,
            assert_ok=False,
        )
        if tx_execution_succeeded(receipt):
            break
        if attempt == MAX_ATTEMPTS - 1:
            raise AssertionError(f"review failed after {MAX_ATTEMPTS} attempts: {receipt}")

    proposal = dao.get_proposal(args=[proposal_id]).call()
    assert proposal["status"] in ("allowed", "vetoed", "escalated")
    assert proposal["review_id"] != ""
    assert proposal["risk_score"] <= 100
    assert proposal["risk_band"] in ("low", "medium", "high", "critical")

    review = dao.get_review(args=[proposal["review_id"]]).call()
    assert review["proposal_id"] == proposal_id
    assert review["tier"] == "primary"
    assert len(review["evidence_digest"]) == 64
    assert review["verdict"] in ("ALLOW", "VETO", "ESCALATE")


def test_guardian_freeze_blocks_writes(gl_client, default_account):
    dao = _setup(gl_client, default_account, "Freeze DAO")
    guardian = "0x" + "22" * 20
    _transact(gl_client, dao, "add_guardian", [guardian], default_account)
    _transact(gl_client, dao, "freeze", ["suspicious outflow detected"], default_account)
    assert dao.get_stats().call()["frozen"] is True

    actions = json.dumps(
        [{"kind": "transfer", "to": default_account.address, "amount_atto": 10**18}]
    )
    blocked = False
    try:
        receipt = _transact(
            gl_client,
            dao,
            "create_proposal",
            [
                "Blocked while frozen",
                SUMMARY,
                actions,
                json.dumps(EVIDENCE),
                "treasury",
                default_account.address,
                10**18,
            ],
            default_account,
            assert_ok=False,
        )
        blocked = not tx_execution_succeeded(receipt)
    except Exception:
        blocked = True
    assert blocked, "create_proposal must fail while the DAO is frozen"

    _transact(gl_client, dao, "unfreeze", [], default_account)
    assert dao.get_stats().call()["frozen"] is False
