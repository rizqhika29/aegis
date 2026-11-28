"""Membership, guardian and freeze tests."""

from helpers import make_proposal


def test_add_member_updates_weight(dao, direct_alice):
    dao.add_member(direct_alice.as_hex, 3)
    stats = dao.get_stats()
    assert stats["member_count"] == 2
    assert stats["total_weight"] == 4
    member = dao.get_member(direct_alice.as_hex)
    assert member["active"] is True
    assert member["weight"] == 3


def test_add_member_is_owner_only(dao, direct_vm, direct_alice, direct_bob):
    direct_vm.sender = direct_alice
    with direct_vm.expect_revert("only the owner"):
        dao.add_member(direct_bob.as_hex, 1)


def test_duplicate_active_member_reverts(dao, direct_vm, direct_alice):
    dao.add_member(direct_alice.as_hex, 1)
    with direct_vm.expect_revert("already active"):
        dao.add_member(direct_alice.as_hex, 2)


def test_invalid_weight_reverts(dao, direct_vm, direct_alice):
    with direct_vm.expect_revert("weight must be"):
        dao.add_member(direct_alice.as_hex, 0)
    with direct_vm.expect_revert("weight must be"):
        dao.add_member(direct_alice.as_hex, 1001)


def test_remove_member_keeps_history(dao, direct_alice):
    dao.add_member(direct_alice.as_hex, 2)
    dao.remove_member(direct_alice.as_hex)
    assert dao.get_stats()["total_weight"] == 1
    assert dao.get_stats()["member_count"] == 1
    assert dao.get_member(direct_alice.as_hex)["active"] is False


def test_removed_member_cannot_propose(dao, direct_vm, direct_alice):
    dao.add_member(direct_alice.as_hex, 1)
    dao.remove_member(direct_alice.as_hex)
    with direct_vm.expect_revert("only an active member"):
        make_proposal(dao, direct_vm, direct_alice)


def test_owner_cannot_be_removed(dao, direct_vm, direct_owner):
    with direct_vm.expect_revert("owner cannot be removed"):
        dao.remove_member(direct_owner.as_hex)


def test_zero_member_address_action_reverts(dao, direct_vm, direct_owner):
    with direct_vm.expect_revert("zero address"):
        make_proposal(
            dao,
            direct_vm,
            direct_owner,
            actions_json='[{"kind": "add_member", "address": "0x' + '0' * 40 + '", "weight": 1}]',
            amount=0,
        )


def test_guardian_lifecycle(dao, direct_vm, direct_alice, direct_owner):
    direct_vm.sender = direct_alice
    with direct_vm.expect_revert("only the owner"):
        dao.add_guardian(direct_alice.as_hex)

    direct_vm.sender = direct_owner
    dao.add_guardian(direct_alice.as_hex)
    assert direct_alice.as_hex in dao.get_guardians()
    with direct_vm.expect_revert("already a guardian"):
        dao.add_guardian(direct_alice.as_hex)

    dao.remove_guardian(direct_alice.as_hex)
    assert direct_alice.as_hex not in dao.get_guardians()
    with direct_vm.expect_revert("not a guardian"):
        dao.remove_guardian(direct_alice.as_hex)


def test_owner_guardian_cannot_be_removed(dao, direct_vm, direct_owner):
    with direct_vm.expect_revert("owner cannot be removed as guardian"):
        dao.remove_guardian(direct_owner.as_hex)


def test_guardian_can_freeze_and_owner_unfreezes(dao, direct_vm, direct_alice, direct_owner):
    dao.add_guardian(direct_alice.as_hex)
    direct_vm.sender = direct_alice
    dao.freeze("Suspicious outflow detected during monitoring")
    assert dao.get_treasury()["frozen"] is True
    assert "Suspicious" in dao.get_treasury()["freeze_reason"]

    with direct_vm.expect_revert("only the owner"):
        dao.unfreeze()

    direct_vm.sender = direct_owner
    dao.unfreeze()
    assert dao.get_treasury()["frozen"] is False


def test_freeze_requires_guardian(dao, direct_vm, direct_alice):
    direct_vm.sender = direct_alice
    with direct_vm.expect_revert("only a guardian"):
        dao.freeze("I am not a guardian so this must fail")


def test_freeze_requires_reason(dao, direct_vm, direct_alice):
    dao.add_guardian(direct_alice.as_hex)
    direct_vm.sender = direct_alice
    with direct_vm.expect_revert("freeze reason is required"):
        dao.freeze("short")
