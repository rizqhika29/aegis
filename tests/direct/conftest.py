"""Fixtures for Aegis direct-mode tests."""

import pytest

from helpers import CLAUSES, DAO_PATH, GEN


# ---------------------------------------------------------------------------
# Windows compatibility patch for genlayer-test 0.30.x
#
# loader._inject_message_to_fd0 dup2()s a temp file onto stdin and then calls
# os.unlink() on it. On Windows the file is still open as fd 0, so unlink
# raises PermissionError (WinError 32) even though message injection already
# succeeded. Swallow that specific error so deploys work on Windows.
# ---------------------------------------------------------------------------

import gltest.direct.loader as _gltest_loader

_inject_message = _gltest_loader._inject_message_to_fd0


def _inject_message_windows(vm):
    try:
        _inject_message(vm)
    except PermissionError:
        pass


_gltest_loader._inject_message_to_fd0 = _inject_message_windows


@pytest.fixture
def dao(direct_deploy):
    """Deploy a DAO with the founding constitution and no treasury funds."""
    contract = direct_deploy(DAO_PATH, "Guard Test DAO")
    for clause_id, title, text, severity in CLAUSES:
        contract.add_clause(clause_id, title, text, severity)
    return contract


@pytest.fixture
def funded_dao(dao, direct_vm, direct_owner):
    """Deploy a DAO, then deposit 100 GEN from the owner."""
    direct_vm.sender = direct_owner
    direct_vm.value = 100 * GEN
    dao.deposit()
    direct_vm.value = 0
    return dao


@pytest.fixture
def exec_dao(funded_dao, direct_vm, direct_owner, direct_alice):
    """Funded DAO with a second member, so execution can gather two approvers."""
    direct_vm.sender = direct_owner
    funded_dao.add_member(direct_alice.as_hex, 1)
    return funded_dao
