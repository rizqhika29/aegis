"""Treasury deposit, execution, claim recovery and lifecycle tests."""

from helpers import GEN, advance, approve, open_proposal


def test_deposit_updates_treasury(dao, direct_vm, direct_owner):
    direct_vm.sender = direct_owner
    direct_vm.value = 42 * GEN
    dao.deposit()
    direct_vm.value = 0
    assert dao.get_treasury()["treasury_atto"] == 42 * GEN
    assert dao.get_stats()["treasury_atto"] == 42 * GEN


def test_deposit_requires_value(dao, direct_vm):
    with direct_vm.expect_revert("requires GEN value"):
        dao.deposit()


def test_execute_credits_claim(exec_dao, direct_vm, direct_owner, direct_alice):
    proposal_id = open_proposal(exec_dao, direct_vm, direct_owner, amount=5 * GEN)
    approve(exec_dao, direct_vm, proposal_id, [direct_owner, direct_alice])

    exec_dao.execute(proposal_id)

    proposal = exec_dao.get_proposal(proposal_id)
    assert proposal["status"] == "executed"
    assert proposal["executed_at"] != ""
    assert proposal["approvers"] == 2
    assert exec_dao.get_treasury()["treasury_atto"] == 95 * GEN
    assert exec_dao.get_claim(direct_owner.as_hex) == 5 * GEN


def test_execute_requires_approval(funded_dao, direct_vm, direct_owner):
    proposal_id = open_proposal(funded_dao, direct_vm, direct_owner)
    with direct_vm.expect_revert("not approved"):
        funded_dao.execute(proposal_id)


def test_execute_twice_reverts(exec_dao, direct_vm, direct_owner, direct_alice):
    proposal_id = open_proposal(exec_dao, direct_vm, direct_owner)
    approve(exec_dao, direct_vm, proposal_id, [direct_owner, direct_alice])
    exec_dao.execute(proposal_id)
    with direct_vm.expect_revert("not approved"):
        exec_dao.execute(proposal_id)


def test_execute_insufficient_treasury(dao, direct_vm, direct_owner, direct_alice):
    direct_vm.sender = direct_owner
    dao.add_member(direct_alice.as_hex, 1)
    direct_vm.value = 10 * GEN
    dao.deposit()
    direct_vm.value = 0

    # Both proposals pass review while the treasury still holds 10 GEN.
    first = open_proposal(dao, direct_vm, direct_owner, amount=5 * GEN)
    second = open_proposal(dao, direct_vm, direct_owner, amount=6 * GEN)
    direct_vm.clear_mocks()

    for proposal_id in (first, second):
        approve(dao, direct_vm, proposal_id, [direct_owner, direct_alice])

    dao.execute(first)
    assert dao.get_treasury()["treasury_atto"] == 5 * GEN
    with direct_vm.expect_revert("insufficient treasury"):
        dao.execute(second)


def test_frozen_blocks_voting_and_execution(funded_dao, direct_vm, direct_owner, direct_alice):
    proposal_id = open_proposal(funded_dao, direct_vm, direct_owner)
    funded_dao.vote(proposal_id, True)
    funded_dao.finalize(proposal_id)

    second = open_proposal(funded_dao, direct_vm, direct_owner)

    funded_dao.add_guardian(direct_alice.as_hex)
    direct_vm.sender = direct_alice
    funded_dao.freeze("Treasury anomaly under active investigation")

    direct_vm.sender = direct_owner
    with direct_vm.expect_revert("treasury is frozen"):
        funded_dao.execute(proposal_id)

    with direct_vm.expect_revert("governance is frozen"):
        funded_dao.vote(second, True)


def test_frozen_blocks_proposal_creation(funded_dao, direct_vm, direct_owner):
    funded_dao.freeze("Treasury anomaly under active investigation")
    with direct_vm.expect_revert("governance is frozen"):
        open_proposal(funded_dao, direct_vm, direct_owner)


def test_claim_requires_balance(funded_dao, direct_vm, direct_alice):
    direct_vm.sender = direct_alice
    with direct_vm.expect_revert("nothing to claim"):
        funded_dao.claim()


def test_claim_is_tracked_per_address(exec_dao, direct_vm, direct_owner, direct_alice):
    proposal_id = open_proposal(exec_dao, direct_vm, direct_owner)
    approve(exec_dao, direct_vm, proposal_id, [direct_owner, direct_alice])
    exec_dao.execute(proposal_id)
    assert exec_dao.get_claim(direct_owner.as_hex) == 5 * GEN
    assert exec_dao.get_claim(direct_alice.as_hex) == 0


def _execute_payout(dao, vm, sender, second):
    proposal_id = open_proposal(dao, vm, sender)
    approve(dao, vm, proposal_id, [sender, second])
    dao.execute(proposal_id)
    vm.sender = sender
    return proposal_id


def test_claim_recovery_restores_bounced_transfer(exec_dao, direct_vm, direct_owner, direct_alice):
    _execute_payout(exec_dao, direct_vm, direct_owner, direct_alice)
    exec_dao.claim()
    direct_vm.deal(direct_vm._contract_address, 100 * GEN)

    exec_dao.request_claim_recovery(
        direct_owner.as_hex,
        "Native transfer bounced back: recipient account rejected the value.",
    )
    exec_dao.confirm_claim_recovery(direct_owner.as_hex)

    assert exec_dao.get_claim(direct_owner.as_hex) == 5 * GEN
    state = exec_dao.get_claim_recovery(direct_owner.as_hex)
    assert state["claims_outstanding_atto"] == 5 * GEN
    assert state["last_claim_atto"] == 0
    assert state["recovery_request"] == {}
    assert state["surplus_atto"] == 0


def test_claim_recovery_needs_unaccounted_balance(exec_dao, direct_vm, direct_owner, direct_alice):
    _execute_payout(exec_dao, direct_vm, direct_owner, direct_alice)
    direct_vm.deal(direct_vm._contract_address, 100 * GEN)
    exec_dao.claim()
    direct_vm.deal(direct_vm._contract_address, 95 * GEN)
    reason = "Native transfer bounced back: recipient account rejected the value."

    with direct_vm.expect_revert("no unaccounted balance"):
        exec_dao.request_claim_recovery(direct_owner.as_hex, reason)

    direct_vm.deal(direct_vm._contract_address, 99 * GEN)
    with direct_vm.expect_revert("no unaccounted balance"):
        exec_dao.request_claim_recovery(direct_owner.as_hex, reason)


def test_claim_recovery_requires_both_roles(
    exec_dao, direct_vm, direct_owner, direct_alice, direct_bob
):
    _execute_payout(exec_dao, direct_vm, direct_owner, direct_alice)
    exec_dao.claim()
    direct_vm.deal(direct_vm._contract_address, 100 * GEN)
    reason = "Native transfer bounced back: recipient account rejected the value."

    direct_vm.sender = direct_bob
    with direct_vm.expect_revert("only the owner"):
        exec_dao.request_claim_recovery(direct_owner.as_hex, reason)

    direct_vm.sender = direct_owner
    exec_dao.request_claim_recovery(direct_owner.as_hex, reason)
    direct_vm.sender = direct_bob
    with direct_vm.expect_revert("only a guardian"):
        exec_dao.confirm_claim_recovery(direct_owner.as_hex)


def test_claim_recovery_cannot_replay(exec_dao, direct_vm, direct_owner, direct_alice):
    _execute_payout(exec_dao, direct_vm, direct_owner, direct_alice)
    exec_dao.claim()
    direct_vm.deal(direct_vm._contract_address, 100 * GEN)
    reason = "Native transfer bounced back: recipient account rejected the value."
    exec_dao.request_claim_recovery(direct_owner.as_hex, reason)
    exec_dao.confirm_claim_recovery(direct_owner.as_hex)

    with direct_vm.expect_revert("no recorded claim"):
        exec_dao.request_claim_recovery(direct_owner.as_hex, reason)


def test_execute_needs_two_distinct_approvers(exec_dao, direct_vm, direct_owner):
    proposal_id = open_proposal(exec_dao, direct_vm, direct_owner)
    direct_vm.sender = direct_owner
    exec_dao.vote(proposal_id, True)
    exec_dao.finalize(proposal_id)
    advance(direct_vm)

    with direct_vm.expect_revert("at least 2 distinct approvers"):
        exec_dao.execute(proposal_id)


def test_execute_respects_timelock(exec_dao, direct_vm, direct_owner, direct_alice):
    proposal_id = open_proposal(exec_dao, direct_vm, direct_owner)
    for voter in (direct_owner, direct_alice):
        direct_vm.sender = voter
        exec_dao.vote(proposal_id, True)
    exec_dao.finalize(proposal_id)

    advance(direct_vm, 60)
    with direct_vm.expect_revert("timelock has not elapsed"):
        exec_dao.execute(proposal_id)

    advance(direct_vm, 3600)
    exec_dao.execute(proposal_id)
    assert exec_dao.get_proposal(proposal_id)["status"] == "executed"


def test_execution_policy_is_bounded(exec_dao, direct_vm, direct_owner, direct_alice):
    direct_vm.sender = direct_alice
    with direct_vm.expect_revert("only the owner"):
        exec_dao.set_execution_policy(3, 7200)

    direct_vm.sender = direct_owner
    exec_dao.set_execution_policy(3, 7200)
    stats = exec_dao.get_stats()
    assert stats["min_approvers"] == 3
    assert stats["timelock_seconds"] == 7200

    with direct_vm.expect_revert("min_approvers must be between"):
        exec_dao.set_execution_policy(1, 7200)
    with direct_vm.expect_revert("min_approvers must be between"):
        exec_dao.set_execution_policy(21, 7200)
    with direct_vm.expect_revert("timelock_seconds must be between"):
        exec_dao.set_execution_policy(2, 60)


def test_proposer_can_cancel_stuck_proposal(funded_dao, direct_vm, direct_owner, direct_alice):
    proposal_id = open_proposal(funded_dao, direct_vm, direct_owner)

    direct_vm.sender = direct_alice
    with direct_vm.expect_revert("only the proposer"):
        funded_dao.cancel_proposal(proposal_id)

    direct_vm.sender = direct_owner
    assert funded_dao.cancel_proposal(proposal_id) == "cancelled"
    assert funded_dao.get_proposal(proposal_id)["status"] == "cancelled"
    with direct_vm.expect_revert("cannot be cancelled"):
        funded_dao.cancel_proposal(proposal_id)
    with direct_vm.expect_revert("not approved"):
        funded_dao.execute(proposal_id)


def test_anyone_can_expire_after_ttl(funded_dao, direct_vm, direct_owner, direct_alice):
    proposal_id = open_proposal(funded_dao, direct_vm, direct_owner)

    advance(direct_vm, 3600)
    with direct_vm.expect_revert("has not reached its TTL"):
        funded_dao.expire_proposal(proposal_id)

    advance(direct_vm, 15 * 24 * 3600)
    direct_vm.sender = direct_alice
    assert funded_dao.expire_proposal(proposal_id) == "expired"
    with direct_vm.expect_revert("cannot expire"):
        funded_dao.expire_proposal(proposal_id)
