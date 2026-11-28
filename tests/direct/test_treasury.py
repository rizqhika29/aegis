"""Treasury deposit, execution and freeze tests."""

from helpers import GEN, open_proposal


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


def test_execute_credits_claim(funded_dao, direct_vm, direct_owner):
    proposal_id = open_proposal(funded_dao, direct_vm, direct_owner, amount=5 * GEN)
    funded_dao.vote(proposal_id, True)
    funded_dao.finalize(proposal_id)

    funded_dao.execute(proposal_id)

    proposal = funded_dao.get_proposal(proposal_id)
    assert proposal["status"] == "executed"
    assert proposal["executed_at"] != ""
    assert funded_dao.get_treasury()["treasury_atto"] == 95 * GEN
    assert funded_dao.get_claim(direct_owner.as_hex) == 5 * GEN


def test_execute_requires_approval(funded_dao, direct_vm, direct_owner):
    proposal_id = open_proposal(funded_dao, direct_vm, direct_owner)
    with direct_vm.expect_revert("not approved"):
        funded_dao.execute(proposal_id)


def test_execute_twice_reverts(funded_dao, direct_vm, direct_owner):
    proposal_id = open_proposal(funded_dao, direct_vm, direct_owner)
    funded_dao.vote(proposal_id, True)
    funded_dao.finalize(proposal_id)
    funded_dao.execute(proposal_id)
    with direct_vm.expect_revert("not approved"):
        funded_dao.execute(proposal_id)


def test_execute_insufficient_treasury(dao, direct_vm, direct_owner):
    direct_vm.sender = direct_owner
    direct_vm.value = 10 * GEN
    dao.deposit()
    direct_vm.value = 0

    # Both proposals pass review while the treasury still holds 10 GEN.
    first = open_proposal(dao, direct_vm, direct_owner, amount=5 * GEN)
    second = open_proposal(dao, direct_vm, direct_owner, amount=6 * GEN)
    direct_vm.clear_mocks()

    for proposal_id in (first, second):
        dao.vote(proposal_id, True)
        dao.finalize(proposal_id)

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


def test_claim_is_tracked_per_address(funded_dao, direct_vm, direct_owner, direct_alice):
    proposal_id = open_proposal(funded_dao, direct_vm, direct_owner)
    funded_dao.vote(proposal_id, True)
    funded_dao.finalize(proposal_id)
    funded_dao.execute(proposal_id)
    assert funded_dao.get_claim(direct_owner.as_hex) == 5 * GEN
    assert funded_dao.get_claim(direct_alice.as_hex) == 0

def _execute_payout(dao, vm, sender):
    proposal_id = open_proposal(dao, vm, sender)
    dao.vote(proposal_id, True)
    dao.finalize(proposal_id)
    dao.execute(proposal_id)
    return proposal_id


def test_claim_recovery_restores_bounced_transfer(funded_dao, direct_vm, direct_owner):
    _execute_payout(funded_dao, direct_vm, direct_owner)
    funded_dao.claim()
    direct_vm.deal(direct_vm._contract_address, 100 * GEN)

    funded_dao.request_claim_recovery(
        direct_owner.as_hex,
        "Native transfer bounced back: recipient account rejected the value.",
    )
    funded_dao.confirm_claim_recovery(direct_owner.as_hex)

    assert funded_dao.get_claim(direct_owner.as_hex) == 5 * GEN
    state = funded_dao.get_claim_recovery(direct_owner.as_hex)
    assert state["claims_outstanding_atto"] == 5 * GEN
    assert state["last_claim_atto"] == 0
    assert state["recovery_request"] == {}
    assert state["surplus_atto"] == 0


def test_claim_recovery_needs_unaccounted_balance(funded_dao, direct_vm, direct_owner):
    _execute_payout(funded_dao, direct_vm, direct_owner)
    direct_vm.deal(direct_vm._contract_address, 100 * GEN)
    funded_dao.claim()
    direct_vm.deal(direct_vm._contract_address, 95 * GEN)
    reason = "Native transfer bounced back: recipient account rejected the value."

    with direct_vm.expect_revert("no unaccounted balance"):
        funded_dao.request_claim_recovery(direct_owner.as_hex, reason)

    direct_vm.deal(direct_vm._contract_address, 99 * GEN)
    with direct_vm.expect_revert("no unaccounted balance"):
        funded_dao.request_claim_recovery(direct_owner.as_hex, reason)


def test_claim_recovery_requires_both_roles(
    funded_dao, direct_vm, direct_owner, direct_bob
):
    _execute_payout(funded_dao, direct_vm, direct_owner)
    funded_dao.claim()
    direct_vm.deal(direct_vm._contract_address, 100 * GEN)
    reason = "Native transfer bounced back: recipient account rejected the value."

    direct_vm.sender = direct_bob
    with direct_vm.expect_revert("only the owner"):
        funded_dao.request_claim_recovery(direct_owner.as_hex, reason)

    direct_vm.sender = direct_owner
    funded_dao.request_claim_recovery(direct_owner.as_hex, reason)
    direct_vm.sender = direct_bob
    with direct_vm.expect_revert("only a guardian"):
        funded_dao.confirm_claim_recovery(direct_owner.as_hex)


def test_claim_recovery_cannot_replay(funded_dao, direct_vm, direct_owner):
    _execute_payout(funded_dao, direct_vm, direct_owner)
    funded_dao.claim()
    direct_vm.deal(direct_vm._contract_address, 100 * GEN)
    reason = "Native transfer bounced back: recipient account rejected the value."
    funded_dao.request_claim_recovery(direct_owner.as_hex, reason)
    funded_dao.confirm_claim_recovery(direct_owner.as_hex)

    with direct_vm.expect_revert("no recorded claim"):
        funded_dao.request_claim_recovery(direct_owner.as_hex, reason)
