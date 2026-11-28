"""Proposal creation and validation tests."""

import json

from helpers import GEN, SUMMARY, make_actions, make_proposal


def test_create_proposal(dao, direct_vm, direct_owner):
    proposal_id = make_proposal(dao, direct_vm, direct_owner)
    assert proposal_id == "P0"
    proposal = dao.get_proposal(proposal_id)
    assert proposal["proposer"] == direct_owner.as_hex
    assert proposal["status"] == "pending"
    assert proposal["verdict"] == ""
    assert proposal["amount_atto"] == 5 * GEN
    assert proposal["recipient"] == direct_owner.as_hex
    assert proposal["actions"][0]["kind"] == "transfer"
    assert proposal["evidence"] == ["https://dao.example.org/reports/audit-2026"]
    assert dao.get_stats()["proposal_count"] == 1


def test_proposal_ids_increment(dao, direct_vm, direct_owner):
    ids = [make_proposal(dao, direct_vm, direct_owner) for _ in range(3)]
    assert ids == ["P0", "P1", "P2"]
    assert dao.get_proposal_ids(0, 2) == ["P0", "P1"]
    assert dao.get_proposal_ids(2, 2) == ["P2"]
    assert dao.get_proposal_ids(3, 2) == []


def test_invalid_pagination_reverts(dao, direct_vm):
    with direct_vm.expect_revert("invalid pagination"):
        dao.get_proposal_ids(-1, 5)
    with direct_vm.expect_revert("invalid pagination"):
        dao.get_proposal_ids(0, 101)


def test_short_title_reverts(dao, direct_vm, direct_owner):
    with direct_vm.expect_revert("title is too short"):
        make_proposal(dao, direct_vm, direct_owner, title="Audit")


def test_short_summary_reverts(dao, direct_vm, direct_owner):
    with direct_vm.expect_revert("at least 80 characters"):
        make_proposal(dao, direct_vm, direct_owner, summary="Too short to be a real rationale.")


def test_unknown_category_reverts(dao, direct_vm, direct_owner):
    with direct_vm.expect_revert("unsupported category"):
        make_proposal(dao, direct_vm, direct_owner, category="marketing")


def test_negative_amount_reverts(dao, direct_vm, direct_owner):
    with direct_vm.expect_revert("must not be negative"):
        make_proposal(dao, direct_vm, direct_owner, amount=-1)


def test_invalid_actions_json_reverts(dao, direct_vm, direct_owner):
    with direct_vm.expect_revert("actions must be valid JSON"):
        make_proposal(dao, direct_vm, direct_owner, actions_json="{not json")
    with direct_vm.expect_revert("non-empty JSON array"):
        make_proposal(dao, direct_vm, direct_owner, actions_json="[]")
    with direct_vm.expect_revert("JSON object"):
        make_proposal(dao, direct_vm, direct_owner, actions_json='["transfer"]')


def test_unsupported_action_kind_reverts(dao, direct_vm, direct_owner):
    with direct_vm.expect_revert("unsupported action kind"):
        make_proposal(dao, direct_vm, direct_owner, actions_json='[{"kind": "mint"}]')


def test_non_positive_transfer_reverts(dao, direct_vm, direct_owner):
    with direct_vm.expect_revert("must be positive"):
        make_proposal(
            dao,
            direct_vm,
            direct_owner,
            actions_json='[{"kind": "transfer", "amount_atto": "-5"}]',
        )


def test_transfer_action_must_target_recipient(dao, direct_vm, direct_owner, direct_alice):
    with direct_vm.expect_revert("target the proposal recipient"):
        make_proposal(
            dao,
            direct_vm,
            direct_owner,
            recipient=direct_owner,
            actions_json=make_actions(GEN, direct_alice.as_hex),
            amount=GEN,
        )


def test_transfer_action_must_sum_to_amount(dao, direct_vm, direct_owner):
    with direct_vm.expect_revert("sum to the proposal amount"):
        make_proposal(
            dao,
            direct_vm,
            direct_owner,
            recipient=direct_owner,
            actions_json=make_actions(GEN, direct_owner.as_hex),
            amount=2 * GEN,
        )


def test_transfer_to_zero_address_reverts(dao, direct_vm, direct_owner):
    with direct_vm.expect_revert("zero address"):
        make_proposal(
            dao,
            direct_vm,
            direct_owner,
            recipient=direct_owner,
            actions_json=make_actions(GEN, "0x" + "0" * 40),
            amount=GEN,
        )


def test_amount_without_transfer_reverts(dao, direct_vm, direct_owner):
    with direct_vm.expect_revert("requires a matching transfer action"):
        make_proposal(
            dao,
            direct_vm,
            direct_owner,
            actions_json='[{"kind": "policy", "note": "Publish the audit summary"}]',
            amount=GEN,
        )


def test_invalid_evidence_reverts(dao, direct_vm, direct_owner):
    with direct_vm.expect_revert("must be http(s) URLs"):
        make_proposal(dao, direct_vm, direct_owner, evidence=["ftp://dao.example.org/report"])
    with direct_vm.expect_revert("at most 3 evidence"):
        make_proposal(
            dao,
            direct_vm,
            direct_owner,
            evidence=[f"https://dao.example.org/{index}" for index in range(4)],
        )
    with direct_vm.expect_revert("must be a JSON array"):
        make_proposal(dao, direct_vm, direct_owner, evidence="not-json")


def test_invalid_recipient_reverts(dao, direct_vm, direct_owner):
    with direct_vm.expect_revert("must be a valid address"):
        make_proposal(dao, direct_vm, direct_owner, recipient="0xnot-an-address")


def test_non_member_cannot_create(dao, direct_vm, direct_alice):
    with direct_vm.expect_revert("only an active member"):
        make_proposal(dao, direct_vm, direct_alice)


def test_unknown_proposal_reverts(dao, direct_vm):
    with direct_vm.expect_revert("unknown proposal"):
        dao.get_proposal("P99")


def test_actions_are_normalized(dao, direct_vm, direct_owner):
    actions = json.dumps([
        {"kind": "transfer", "to": direct_owner.as_hex, "amount_atto": str(GEN), "note": "x"},
        {"kind": "policy", "note": "Publish the audit summary"},
    ])
    proposal_id = make_proposal(dao, direct_vm, direct_owner, actions_json=actions, amount=GEN)
    stored = dao.get_proposal(proposal_id)["actions"]
    assert [action["kind"] for action in stored] == ["transfer", "policy"]
    assert stored[0]["amount_atto"] == GEN
    assert "to" not in stored[1]
