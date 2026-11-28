"""Constitution and governance parameter tests."""

import pytest

from helpers import CLAUSES


def test_default_state(dao, direct_owner):
    stats = dao.get_stats()
    assert stats["dao"] == "Guard Test DAO"
    assert stats["owner"] == direct_owner.as_hex
    assert stats["constitution_version"] == 1 + len(CLAUSES)
    assert stats["clause_count"] == len(CLAUSES)
    assert stats["member_count"] == 1
    assert stats["total_weight"] == 1
    assert stats["frozen"] is False
    assert dao.get_member(direct_owner.as_hex)["guardian"] is True
    assert direct_owner.as_hex in dao.get_guardians()


def test_constitution_reads_all_clauses(dao):
    constitution = dao.get_constitution()
    assert constitution["title"] == "Founding Charter"
    assert constitution["version"] == 1 + len(CLAUSES)
    assert [clause["id"] for clause in constitution["clauses"]] == ["C1", "C2", "C3"]
    assert all(clause["active"] for clause in constitution["clauses"])
    assert dao.get_clause("c1")["title"] == "Treasury safety"


def test_add_clause_increments_version(dao):
    dao.add_clause("C4", "Emergency pause", "A guardian may freeze the treasury when funds are at immediate risk.", "critical")
    constitution = dao.get_constitution()
    assert constitution["version"] == 2 + len(CLAUSES)
    assert constitution["clauses"][-1]["id"] == "C4"


def test_add_duplicate_clause_reverts(dao, direct_vm):
    with direct_vm.expect_revert("clause already exists"):
        dao.add_clause("C1", "Duplicate", "This clause duplicates an existing clause identifier.", "low")


def test_invalid_severity_reverts(dao, direct_vm):
    with direct_vm.expect_revert("severity must be one of"):
        dao.add_clause("C9", "Bad severity", "This clause uses a severity level the contract does not support.", "urgent")


def test_short_clause_text_reverts(dao, direct_vm):
    with direct_vm.expect_revert("too short"):
        dao.add_clause("C9", "Short", "too short", "low")


def test_non_owner_cannot_amend(dao, direct_vm, direct_alice):
    direct_vm.sender = direct_alice
    with direct_vm.expect_revert("only the owner"):
        dao.add_clause("C9", "Unauthorized", "A non-owner must not be able to amend the constitution at all.", "low")
    with direct_vm.expect_revert("only the owner"):
        dao.set_clause_active("C1", False)


def test_update_clause(dao, direct_vm, direct_alice, direct_owner):
    direct_vm.sender = direct_alice
    with direct_vm.expect_revert("only the owner"):
        dao.update_clause("C1", "Hijacked", "An attacker tries to rewrite the treasury safety clause entirely.", "low")

    direct_vm.sender = direct_owner
    dao.update_clause("C1", "Treasury safety v2", "No single transfer above 5 GEN may execute without a council supermajority vote.", "critical")
    clause = dao.get_clause("C1")
    assert clause["title"] == "Treasury safety v2"
    assert "5 GEN" in clause["text"]
    assert dao.get_stats()["constitution_version"] == 2 + len(CLAUSES)


def test_deactivate_clause_removes_it_from_the_prompt(dao):
    dao.set_clause_active("C3", False)
    assert dao.get_clause("C3")["active"] is False
    active_ids = [clause["id"] for clause in dao.get_constitution()["clauses"] if clause["active"]]
    assert active_ids == ["C1", "C2"]


def test_set_governance_validation(dao, direct_vm):
    with direct_vm.expect_revert("quorum must be"):
        dao.set_governance(500, 5100, 6600, 10)
    with direct_vm.expect_revert("approval must be"):
        dao.set_governance(3000, 4000, 6600, 10)
    with direct_vm.expect_revert("override must be"):
        dao.set_governance(3000, 6600, 6000, 10)
    with direct_vm.expect_revert("max_auto_atto must be"):
        dao.set_governance(3000, 5100, 6600, 100 * 10**18 + 1)

    dao.set_governance(4000, 6000, 7500, 20)
    stats = dao.get_stats()
    assert stats["quorum_bps"] == 4000
    assert stats["approval_bps"] == 6000
    assert stats["override_bps"] == 7500
    assert stats["max_auto_atto"] == 20


def test_unknown_clause_reverts(dao, direct_vm):
    with direct_vm.expect_revert("unknown clause"):
        dao.get_clause("NOPE")
