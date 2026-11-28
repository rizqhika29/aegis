"""Weighted voting, quorum and finalization tests."""

from helpers import GEN, open_proposal


def test_weighted_vote_tally(funded_dao, direct_vm, direct_owner, direct_alice):
    funded_dao.add_member(direct_alice.as_hex, 3)
    proposal_id = open_proposal(funded_dao, direct_vm, direct_owner)

    funded_dao.vote(proposal_id, True)
    direct_vm.sender = direct_alice
    funded_dao.vote(proposal_id, True)

    tally = funded_dao.get_tally(proposal_id)
    assert tally["for_votes"] == 4
    assert tally["against_votes"] == 0
    assert tally["cast"] == 4
    assert tally["total_weight"] == 4
    assert tally["quorum_met"] is True


def test_double_vote_reverts(funded_dao, direct_vm, direct_owner):
    proposal_id = open_proposal(funded_dao, direct_vm, direct_owner)
    funded_dao.vote(proposal_id, True)
    with direct_vm.expect_revert("already voted"):
        funded_dao.vote(proposal_id, True)


def test_changing_vote_moves_weight(funded_dao, direct_vm, direct_owner):
    proposal_id = open_proposal(funded_dao, direct_vm, direct_owner)
    funded_dao.vote(proposal_id, True)
    funded_dao.vote(proposal_id, False)
    tally = funded_dao.get_tally(proposal_id)
    assert tally["for_votes"] == 0
    assert tally["against_votes"] == 1


def test_non_member_cannot_vote(funded_dao, direct_vm, direct_owner, direct_alice):
    proposal_id = open_proposal(funded_dao, direct_vm, direct_owner)
    direct_vm.sender = direct_alice
    with direct_vm.expect_revert("only an active member"):
        funded_dao.vote(proposal_id, True)


def test_vetoed_proposal_cannot_be_voted(funded_dao, direct_vm, direct_owner):
    proposal_id = open_proposal(
        funded_dao, direct_vm, direct_owner, verdict="VETO", risk=80, clauses=["C1"]
    )
    with direct_vm.expect_revert("not open for voting"):
        funded_dao.vote(proposal_id, True)


def test_finalize_quorum_not_met(funded_dao, direct_vm, direct_owner, direct_alice):
    funded_dao.add_member(direct_alice.as_hex, 3)
    proposal_id = open_proposal(funded_dao, direct_vm, direct_owner)
    funded_dao.vote(proposal_id, True)
    with direct_vm.expect_revert("quorum not met"):
        funded_dao.finalize(proposal_id)


def test_finalize_approved(funded_dao, direct_vm, direct_owner, direct_alice):
    funded_dao.add_member(direct_alice.as_hex, 3)
    proposal_id = open_proposal(funded_dao, direct_vm, direct_owner)
    funded_dao.vote(proposal_id, True)
    direct_vm.sender = direct_alice
    funded_dao.vote(proposal_id, True)

    assert funded_dao.finalize(proposal_id) == "approved"
    assert funded_dao.get_proposal(proposal_id)["status"] == "approved"
    assert funded_dao.get_proposal(proposal_id)["finalized_at"] != ""


def test_finalize_rejected(funded_dao, direct_vm, direct_owner, direct_alice):
    funded_dao.add_member(direct_alice.as_hex, 3)
    proposal_id = open_proposal(funded_dao, direct_vm, direct_owner)
    funded_dao.vote(proposal_id, True)
    direct_vm.sender = direct_alice
    funded_dao.vote(proposal_id, False)

    assert funded_dao.finalize(proposal_id) == "rejected"
    assert funded_dao.get_proposal(proposal_id)["status"] == "rejected"


def test_escalated_requires_override(funded_dao, direct_vm, direct_owner, direct_alice):
    funded_dao.add_member(direct_alice.as_hex, 3)
    proposal_id = open_proposal(funded_dao, direct_vm, direct_owner, amount=20 * GEN)
    assert funded_dao.get_proposal(proposal_id)["status"] == "escalated"

    funded_dao.vote(proposal_id, True)
    direct_vm.sender = direct_alice
    funded_dao.vote(proposal_id, True)
    assert funded_dao.finalize(proposal_id) == "approved"


def test_escalated_split_fails_override(funded_dao, direct_vm, direct_owner, direct_alice):
    funded_dao.add_member(direct_alice.as_hex, 3)
    proposal_id = open_proposal(funded_dao, direct_vm, direct_owner, amount=20 * GEN)

    funded_dao.vote(proposal_id, True)
    direct_vm.sender = direct_alice
    funded_dao.vote(proposal_id, False)
    assert funded_dao.finalize(proposal_id) == "rejected"


def test_finalize_twice_reverts(funded_dao, direct_vm, direct_owner):
    proposal_id = open_proposal(funded_dao, direct_vm, direct_owner)
    funded_dao.vote(proposal_id, True)
    funded_dao.finalize(proposal_id)
    with direct_vm.expect_revert("not open for finalization"):
        funded_dao.finalize(proposal_id)
