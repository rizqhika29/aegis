"""Governance actions: owner setup ends at the first proposal."""

import json

from helpers import GEN, approve, decision, llm_json, make_proposal


def _governance_proposal(dao, vm, sender, actions):
    proposal_id = make_proposal(
        dao,
        vm,
        sender,
        actions_json=json.dumps(actions),
        category="membership",
        amount=0,
    )
    vm.mock_web(r".*dao\.example\.org.*", {"status": 200, "body": "Audit report body."})
    vm.mock_llm(
        r"constitutional review layer",
        llm_json(decision("ALLOW", 10)),
    )
    dao.review_proposal(proposal_id)
    return proposal_id


def test_governance_proposal_adds_member(exec_dao, direct_vm, direct_owner, direct_alice, direct_bob):
    proposal_id = _governance_proposal(
        exec_dao,
        direct_vm,
        direct_owner,
        [{"kind": "add_member", "address": direct_bob.as_hex, "weight": 2}],
    )
    approve(exec_dao, direct_vm, proposal_id, [direct_owner, direct_alice])

    direct_vm.sender = direct_owner
    exec_dao.execute(proposal_id)

    member = exec_dao.get_member(direct_bob.as_hex)
    assert member["active"] is True
    assert member["weight"] == 2
    assert exec_dao.get_stats()["member_count"] == 3


def test_governance_proposal_removes_member(exec_dao, direct_vm, direct_owner, direct_alice):
    proposal_id = _governance_proposal(
        exec_dao,
        direct_vm,
        direct_owner,
        [{"kind": "remove_member", "address": direct_alice.as_hex}],
    )
    approve(exec_dao, direct_vm, proposal_id, [direct_owner, direct_alice])

    direct_vm.sender = direct_owner
    exec_dao.execute(proposal_id)

    assert exec_dao.get_member(direct_alice.as_hex)["active"] is False
    assert exec_dao.get_stats()["member_count"] == 1


def test_governance_proposal_amends_constitution_and_parameters(exec_dao, direct_vm, direct_owner, direct_alice):
    before = exec_dao.get_stats()["constitution_version"]
    proposal_id = _governance_proposal(
        exec_dao,
        direct_vm,
        direct_owner,
        [
            {
                "kind": "add_clause",
                "clause_id": "C4",
                "title": "Emergency pause",
                "text": "A guardian may freeze the treasury when funds are at immediate risk.",
                "severity": "critical",
            },
            {
                "kind": "set_governance",
                "quorum_bps": 2500,
                "approval_bps": 5200,
                "override_bps": 7000,
                "max_auto_atto": 5 * GEN,
            },
        ],
    )
    approve(exec_dao, direct_vm, proposal_id, [direct_owner, direct_alice])

    direct_vm.sender = direct_owner
    exec_dao.execute(proposal_id)

    stats = exec_dao.get_stats()
    assert stats["constitution_version"] == before + 1
    assert stats["quorum_bps"] == 2500
    assert stats["approval_bps"] == 5200
    assert exec_dao.get_clause("C4")["active"] is True


def test_owner_admin_powers_end_at_first_proposal(exec_dao, direct_vm, direct_owner, direct_alice):
    make_proposal(exec_dao, direct_vm, direct_owner, amount=0, actions_json=json.dumps([{"kind": "policy", "note": "Bootstrap over"}]))

    direct_vm.sender = direct_owner
    with direct_vm.expect_revert("requires a passed governance proposal"):
        exec_dao.add_member(direct_alice.as_hex, 5)
    with direct_vm.expect_revert("requires a passed governance proposal"):
        exec_dao.add_clause("C9", "Late clause", "This clause arrives after governance has gone live.", "low")
    with direct_vm.expect_revert("requires a passed governance proposal"):
        exec_dao.set_governance(3000, 5500, 7000, 10)
    with direct_vm.expect_revert("requires a passed governance proposal"):
        exec_dao.set_execution_policy(3, 7200)


def test_malformed_governance_action_is_rejected_at_creation(exec_dao, direct_vm, direct_owner):
    with direct_vm.expect_revert("out of range"):
        make_proposal(
            exec_dao,
            direct_vm,
            direct_owner,
            actions_json=json.dumps([{"kind": "add_member", "address": direct_owner.as_hex, "weight": 0}]),
            amount=0,
        )
    with direct_vm.expect_revert("severity must be one of"):
        make_proposal(
            exec_dao,
            direct_vm,
            direct_owner,
            actions_json=json.dumps([
                {
                    "kind": "add_clause",
                    "clause_id": "C9",
                    "title": "Bad severity",
                    "text": "This clause uses a severity level the contract does not support.",
                    "severity": "urgent",
                }
            ]),
            amount=0,
        )

def test_single_member_cannot_execute_an_amendment(funded_dao, direct_vm, direct_owner, direct_bob):
    proposal_id = _governance_proposal(
        funded_dao,
        direct_vm,
        direct_owner,
        [{"kind": "add_member", "address": direct_bob.as_hex, "weight": 1}],
    )
    approve(funded_dao, direct_vm, proposal_id, [direct_owner])

    with direct_vm.expect_revert("needs at least 2 distinct approvers"):
        funded_dao.execute(proposal_id)
    assert funded_dao.get_member(direct_bob.as_hex)["active"] is False
