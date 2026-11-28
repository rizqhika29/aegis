/* Demo dataset modelled on the Aegis contract surface. */

export const M = {
  mara: '0x7a3f9c2e5b81d04a6f3e9c1b7d2a8f4e6c0b9d21',
  idris: '0x2c8e1f7a9b3d5e0c4a6f8b2d1e9c7a3f5b0d4e82',
  lena: '0x9b4d2a7f1c8e5b0d3a6f9c2e7b1d4a8f0c5e3b96',
  tomas: '0x5f1a8c3e7b2d9f4a0c6e1b8d3a7f5c2e9b4d0a63',
  sofia: '0xd3a7f1c5e9b2d8a4f0c6e1b7d3a9f5c2e8b4d0a7',
  ash: '0x8e2b5d9f1a7c4e0b6d3f8a2c5e9b1d7f4a0c6e38'
};

export function buildSeed() {
  const now = Date.now();
  const MIN = 60000;
  const HOUR = 3600000;
  const DAY = 86400000;

  const members = [
    { address: M.mara, name: 'Mara Voss', handle: '@maravoss', weight: 4, role: 'Owner', guardian: true, joinedAt: now - 214 * DAY, active: true, hue: 0 },
    { address: M.idris, name: 'Idris Kane', handle: '@idrisk', weight: 3, role: 'Guardian', guardian: true, joinedAt: now - 198 * DAY, active: true, hue: 1 },
    { address: M.lena, name: 'Lena Ortiz', handle: '@lenao', weight: 2, role: 'Member', guardian: false, joinedAt: now - 164 * DAY, active: true, hue: 2 },
    { address: M.tomas, name: 'Tomas Rhee', handle: '@tomasr', weight: 2, role: 'Member', guardian: false, joinedAt: now - 121 * DAY, active: true, hue: 3 },
    { address: M.sofia, name: 'Sofia Park', handle: '@sofiapark', weight: 1, role: 'Guardian', guardian: true, joinedAt: now - 61 * DAY, active: true, hue: 1 },
    { address: M.ash, name: 'Ash Calder', handle: '@ashcalder', weight: 1, role: 'Member', guardian: false, joinedAt: now - 34 * DAY, active: true, hue: 2 }
  ];

  const clauses = [
    {
      id: 'C1', title: 'Treasury safety ceiling',
      text: 'Any transfer above the 10 GEN escalation ceiling is escalated and can pass only with a two-thirds override. Every transfer still needs two distinct approvers and the 60-minute timelock. The action payload must name the same recipient and amount as the proposal; zero addresses are vetoed, and a payout larger than the treasury is void.',
      severity: 'critical', active: true, addedAt: now - 214 * DAY, updatedAt: now - 12 * DAY
    },
    {
      id: 'C2', title: 'Evidence standard',
      text: 'Every proposal must cite at least one public, fetchable source that supports its stated purpose. Reviews record the HTTP status and SHA-256 digest of each fetched document. Missing evidence escalates, and evidence that is unreachable at review time downgrades an approval to escalation.',
      severity: 'high', active: true, addedAt: now - 214 * DAY, updatedAt: now - 41 * DAY
    },
    {
      id: 'C3', title: 'Conflict of interest disclosure',
      text: 'A recipient that is a member, guardian, or a known related party must be disclosed in the proposal body. Undisclosed conflicts are escalated to the council; a beneficiary vote is advisory unless the charter explicitly allows it.',
      severity: 'medium', active: true, addedAt: now - 176 * DAY, updatedAt: now - 176 * DAY
    },
    {
      id: 'C4', title: 'Emergency pause authority',
      text: 'Any guardian may freeze the treasury when a proposal is suspected of fraud. Unfreezing requires the owner. Pause actions can never move funds, and no payout may execute while the vault is frozen.',
      severity: 'critical', active: true, addedAt: now - 6 * DAY, updatedAt: now - 6 * DAY
    },
    {
      id: 'C5', title: 'Transparency and reporting',
      text: 'Executed transfers must publish a receipt reference within seven days. Proposals without a reporting plan are downgraded to a low-severity finding, not a veto.',
      severity: 'low', active: false, addedAt: now - 214 * DAY, updatedAt: now - 88 * DAY
    }
  ];

  const evidence = {
    auditScope: [
      { label: 'audit.halborn.com/aegis-q3-scope', url: 'https://audit.halborn.com/aegis-q3-scope', status: 200, sha: '0x8f3a91c4d2e7b0a6' },
      { label: 'forum.aegis.xyz/t/q3-audit-rfp', url: 'https://forum.aegis.xyz/t/q3-audit-rfp', status: 200, sha: '0x1c7e40b9a2d85f31' }
    ],
    member: [
      { label: 'forum.aegis.xyz/t/sofia-park-nomination', url: 'https://forum.aegis.xyz/t/sofia-park-nomination', status: 200, sha: '0x77b2d9e1c4a30f58' },
      { label: 'sofia.park/statement', url: 'https://sofia.park/statement', status: 200, sha: '0x0d4a8e2f6c91b735' }
    ],
    ceiling: [
      { label: 'forum.aegis.xyz/t/raise-auto-ceiling', url: 'https://forum.aegis.xyz/t/raise-auto-ceiling', status: 200, sha: '0xab12c7d9e4f06823' }
    ],
    research: [
      { label: 'research.chainwatch.io/aegis-2025', url: 'https://research.chainwatch.io/aegis-2025', status: 404, sha: '0x0000000000000000' },
      { label: 'forum.aegis.xyz/t/security-retainer', url: 'https://forum.aegis.xyz/t/security-retainer', status: 200, sha: '0x51ee8a0c7b93d264' }
    ],
    translation: [
      { label: 'forum.aegis.xyz/t/translation-cohort', url: 'https://forum.aegis.xyz/t/translation-cohort', status: 200, sha: '0x33c8f1a97d0e4b62' }
    ],
    related: [
      { label: 'forum.aegis.xyz/t/operating-account', url: 'https://forum.aegis.xyz/t/operating-account', status: 200, sha: '0x9e2b7c4a18d05f36' }
    ],
    rebalance: [
      { label: 'forum.aegis.xyz/t/operating-rebalance', url: 'https://forum.aegis.xyz/t/operating-rebalance', status: 200, sha: '0x62f0b9d3c8a41e57' }
    ],
    pause: [
      { label: 'forum.aegis.xyz/t/emergency-pause-clause', url: 'https://forum.aegis.xyz/t/emergency-pause-clause', status: 200, sha: '0x4b7d1e9a2c60f835' }
    ],
    retainer: [
      { label: 'forum.aegis.xyz/t/incident-retainer', url: 'https://forum.aegis.xyz/t/incident-retainer', status: 200, sha: '0x7c3e5a1b8d2f9064' }
    ],
    grants: [
      { label: 'forum.aegis.xyz/t/february-grants', url: 'https://forum.aegis.xyz/t/february-grants', status: 200, sha: '0x22a9d7c4e6b10f83' }
    ]
  };

  function review(id, verdict, risk, clausesHit, reason, manifest, flags, ts, agreement) {
    return {
      id: id,
      tier: 'primary',
      verdict: verdict,
      risk: risk,
      clauses: clausesHit,
      reason: reason,
      manifest: manifest,
      flags: flags,
      digest: '0x' + Math.random().toString(16).slice(2, 10) + Math.random().toString(16).slice(2, 10),
      reviewedAt: ts,
      agreement: agreement || '5/5 validators',
      reviewer: 'aegis-guard-v0.4'
    };
  }

  const proposals = [
    {
      id: 'P-1023',
      title: 'Fund the Q3 protocol audit',
      summary: 'Retain Halborn for an independent review of the vault, guard, and claim modules before the Q3 mainnet window. 8.5 GEN is held in escrow and released on publication of the final report. Milestones and the named recipient are documented in the audit scope.',
      category: 'Treasury',
      status: 'approved',
      amount: 8.5,
      recipient: '0x4d7b1f9a2c6e8b0d5a3f7c1e9b4d2a8f6c0e5b13',
      recipientName: 'Halborn audit escrow',
      proposer: M.lena,
      createdAt: now - 3 * HOUR,
      reviewedAt: now - 2.6 * HOUR,
      finalizedAt: now - 42 * MIN,
      timelockEnds: now + 18 * MIN,
      ttlEnds: now + 14 * DAY,
      executedAt: null,
      actions: [{ kind: 'transfer', to: '0x4d7b1f9a2c6e8b0d5a3f7c1e9b4d2a8f6c0e5b13', amount: 8.5, note: 'Escrow release on final report' }],
      votes: { [M.mara]: true, [M.idris]: true, [M.lena]: true, [M.sofia]: true, [M.tomas]: false },
      evidence: evidence.auditScope,
      review: review('R-2041', 'allow', 12, ['C2'], 'The proposal cites two reachable public sources: the audit scope and the approved RFP. The recipient is a named escrow, the amount sits under the escalation ceiling and has a milestone schedule, and no related-party link was found. Allow, with a receipt obligation after execution.',
        evidence.auditScope, ['evidence verified', 'milestones present', 'recipient screened'], now - 2.6 * HOUR),
      timeline: [
        { label: 'Proposal created', ts: now - 3 * HOUR, state: 'done' },
        { label: 'Guard review completed', ts: now - 2.6 * HOUR, state: 'done' },
        { label: 'Vote finalized', ts: now - 42 * MIN, state: 'done' },
        { label: 'Timelock expires', ts: now + 18 * MIN, state: 'warn' }
      ]
    },
    {
      id: 'P-1022',
      title: 'Add Sofia Park to the council',
      summary: 'Sofia Park joins as a guardian with weight 1. The nomination includes a signed statement, two prior contributions to the treasury working group, and a conflict-of-interest declaration covering her role at Chainwatch Research.',
      category: 'Membership',
      status: 'executed',
      amount: 0,
      recipient: M.sofia,
      recipientName: 'Sofia Park',
      proposer: M.idris,
      createdAt: now - 2 * DAY,
      reviewedAt: now - 2 * DAY + 2 * HOUR,
      finalizedAt: now - 2 * DAY + 5 * HOUR,
      timelockEnds: now - 2 * DAY + 6 * HOUR,
      ttlEnds: now + 12 * DAY,
      executedAt: now - 2 * HOUR,
      actions: [{ kind: 'add_member', address: M.sofia, weight: 1, note: 'Guardian seat, weight 1' }],
      votes: { [M.mara]: true, [M.idris]: true, [M.lena]: true, [M.tomas]: true, [M.ash]: true },
      evidence: evidence.member,
      review: review('R-2038', 'allow', 8, ['C3'], 'Nomination is supported by a public statement and a disclosure that names the candidate employer. Weight 1 is proportionate and does not change the approval threshold. No clause violation found.',
        evidence.member, ['disclosure filed', 'weight bounded'], now - 2 * DAY + 2 * HOUR),
      timeline: [
        { label: 'Proposal created', ts: now - 2 * DAY, state: 'done' },
        { label: 'Guard review completed', ts: now - 2 * DAY + 2 * HOUR, state: 'done' },
        { label: 'Vote finalized', ts: now - 2 * DAY + 5 * HOUR, state: 'done' },
        { label: 'Executed by treasury', ts: now - 2 * HOUR, state: 'done' }
      ]
    },
    {
      id: 'P-1021',
      title: 'Raise the escalation ceiling to 25 GEN',
      summary: 'A parameter change that would raise the guard escalation ceiling from 10 to 25 GEN so mid-sized grants no longer need a two-thirds override. The forum thread argues for faster grants, but no compensating controls, monitoring budget, or refund path are proposed, and every payout would still need two approvers and the timelock.',
      category: 'Parameters',
      status: 'vetoed',
      amount: 0,
      recipient: null,
      recipientName: 'Governance parameters',
      proposer: M.ash,
      createdAt: now - 5 * HOUR,
      reviewedAt: now - 4.7 * HOUR,
      finalizedAt: null,
      timelockEnds: null,
      ttlEnds: now + 14 * DAY,
      executedAt: null,
      actions: [{ kind: 'set_governance', max_auto: 25, note: 'Escalation ceiling' }],
      votes: {},
      evidence: evidence.ceiling,
      review: review('R-2039', 'veto', 78, ['C1'], 'Raising the ceiling puts more spend below the override threshold and multiplies the blast radius of a compromised approver key without adding monitoring or a refund path. The proposal cites a forum thread but no risk assessment. Veto is proportional and reversible through a new proposal that pairs the change with controls.',
        evidence.ceiling, ['no compensating control', 'blast radius increase'], now - 4.7 * HOUR),
      timeline: [
        { label: 'Proposal created', ts: now - 5 * HOUR, state: 'done' },
        { label: 'Guard vetoed the proposal', ts: now - 4.7 * HOUR, state: 'bad' }
      ]
    },
    {
      id: 'P-1020',
      title: 'Security research grant for Chainwatch',
      summary: 'A 6.4 GEN grant to Chainwatch Research for a public threat model of the claim flow. The cited report link returns 404, and the recipient shares a founder with a sitting council member. The proposer says the report will be published later.',
      category: 'Grants',
      status: 'escalated',
      amount: 6.4,
      recipient: '0x6b2e9f1c4a7d0e3b8f5a2c6e9d1b4f7a0c3e5d82',
      recipientName: 'Chainwatch Research',
      proposer: M.ash,
      createdAt: now - 1 * HOUR,
      reviewedAt: now - 52 * MIN,
      finalizedAt: null,
      timelockEnds: null,
      ttlEnds: now + 14 * DAY,
      executedAt: null,
      actions: [{ kind: 'transfer', to: '0x6b2e9f1c4a7d0e3b8f5a2c6e9d1b4f7a0c3e5d82', amount: 6.4, note: 'Threat model deliverable' }],
      votes: { [M.lena]: true, [M.tomas]: true, [M.idris]: false },
      evidence: evidence.research,
      review: review('R-2040', 'escalate', 55, ['C2', 'C3'], 'One of two evidence links is unreachable and the proposal omits the shared founder relationship. The guard cannot verify the deliverable or the counterparty, so it escalates instead of vetoing: a 66% override with the disclosure on record may proceed.',
        evidence.research, ['unreachable evidence', 'undisclosed related party'], now - 52 * MIN),
      timeline: [
        { label: 'Proposal created', ts: now - 1 * HOUR, state: 'done' },
        { label: 'Guard escalated to override', ts: now - 52 * MIN, state: 'warn' },
        { label: 'Override vote in progress', ts: now - 40 * MIN, state: 'warn' }
      ]
    },
    {
      id: 'P-1019',
      title: 'Security incident response retainer',
      summary: 'Pre-authorize a 3.2 GEN retainer with an incident response firm so the council can engage forensics within hours of a suspected exploit. Scope, hourly cap, and unused-funds refund are described in the attached framework.',
      category: 'Treasury',
      status: 'pending',
      amount: 3.2,
      recipient: '0x1f8c4a7d2e9b6f3a0c5e8b1d4f7a2c9e6b3d0f51',
      recipientName: 'Sentinel Response',
      proposer: M.idris,
      createdAt: now - 25 * MIN,
      reviewedAt: null,
      finalizedAt: null,
      timelockEnds: null,
      ttlEnds: now + 14 * DAY,
      executedAt: null,
      actions: [{ kind: 'transfer', to: '0x1f8c4a7d2e9b6f3a0c5e8b1d4f7a2c9e6b3d0f51', amount: 3.2, note: 'Incident response retainer' }],
      votes: {},
      evidence: evidence.retainer,
      review: null,
      timeline: [{ label: 'Proposal created', ts: now - 25 * MIN, state: 'done' }]
    },
    {
      id: 'P-1018',
      title: 'Community translation cohort',
      summary: 'Pay four contributors 2 GEN total for translating the constitution and guard documentation into Spanish and Indonesian. Deliverables are public pull requests, and the cohort lead has completed two prior grants without dispute.',
      category: 'Grants',
      status: 'executed',
      amount: 2,
      recipient: M.ash,
      recipientName: 'Ash Calder',
      proposer: M.lena,
      createdAt: now - 3 * DAY,
      reviewedAt: now - 3 * DAY + 40 * MIN,
      finalizedAt: now - 3 * DAY + 3 * HOUR,
      timelockEnds: now - 3 * DAY + 4 * HOUR,
      ttlEnds: now + 11 * DAY,
      executedAt: now - 3 * DAY + 5 * HOUR,
      actions: [{ kind: 'transfer', to: M.ash, amount: 2, note: 'Translation cohort' }],
      votes: { [M.mara]: true, [M.idris]: true, [M.lena]: true, [M.sofia]: true },
      evidence: evidence.translation,
      review: review('R-2032', 'allow', 14, ['C2', 'C3'], 'Deliverables are verifiable pull requests, the amount is under the escalation ceiling, and the recipient is a member with a disclosed role. Allow.',
        evidence.translation, ['evidence verified', 'under ceiling'], now - 3 * DAY + 40 * MIN),
      timeline: [
        { label: 'Proposal created', ts: now - 3 * DAY, state: 'done' },
        { label: 'Guard review completed', ts: now - 3 * DAY + 40 * MIN, state: 'done' },
        { label: 'Vote finalized', ts: now - 3 * DAY + 3 * HOUR, state: 'done' },
        { label: 'Executed by treasury', ts: now - 3 * DAY + 5 * HOUR, state: 'done' }
      ]
    },
    {
      id: 'P-1017',
      title: 'Bridge liquidity for an undisclosed counterparty',
      summary: 'Move 14 GEN into a newly created address described only as a market maker. The proposal body names no entity, provides no signed agreement, and the recipient address was funded by a council member two hours before submission.',
      category: 'Treasury',
      status: 'vetoed',
      amount: 14,
      recipient: '0x0a9f3c6e1b8d4a7f2c5e9b0d3a6f1c8e4b7d2a05',
      recipientName: 'Unnamed market maker',
      proposer: M.ash,
      createdAt: now - 4 * DAY,
      reviewedAt: now - 4 * DAY + 20 * MIN,
      finalizedAt: null,
      timelockEnds: null,
      ttlEnds: now + 10 * DAY,
      executedAt: null,
      actions: [{ kind: 'transfer', to: '0x0a9f3c6e1b8d4a7f2c5e9b0d3a6f1c8e4b7d2a05', amount: 14, note: 'Bridge liquidity' }],
      votes: {},
      evidence: evidence.related,
      review: review('R-2027', 'veto', 91, ['C1', 'C3'], 'No counterparty identity, no agreement, and a funding link to a council member. This is the exact pattern the constitution names as an undisclosed related-party transfer. Veto and refer to the guardians.',
        evidence.related, ['undisclosed related party', 'no legal agreement', 'fresh address'], now - 4 * DAY + 20 * MIN),
      timeline: [
        { label: 'Proposal created', ts: now - 4 * DAY, state: 'done' },
        { label: 'Guard vetoed and referred', ts: now - 4 * DAY + 20 * MIN, state: 'bad' }
      ]
    },
    {
      id: 'P-1016',
      title: 'Rebalance treasury to the operating account',
      summary: 'Move 9 GEN from the guarded vault to an operating account for routine tooling. The proposal passed guard review, but only one member voted before the window closed, leaving turnout below the 30% quorum.',
      category: 'Treasury',
      status: 'rejected',
      amount: 9,
      recipient: '0x3c6e9b2d5f8a1c4e7b0d3f6a9c2e5b8d1f4a7c60',
      recipientName: 'Aegis operating account',
      proposer: M.mara,
      createdAt: now - 5 * DAY,
      reviewedAt: now - 5 * DAY + 1 * HOUR,
      finalizedAt: now - 4 * DAY,
      timelockEnds: null,
      ttlEnds: now + 9 * DAY,
      executedAt: null,
      actions: [{ kind: 'transfer', to: '0x3c6e9b2d5f8a1c4e7b0d3f6a9c2e5b8d1f4a7c60', amount: 9, note: 'Operating rebalance' }],
      votes: { [M.mara]: true },
      evidence: evidence.rebalance,
      review: review('R-2023', 'allow', 18, ['C2'], 'The operating account is owned by the DAO and disclosed. Amount is below the ceiling. Allow, subject to the normal quorum.',
        evidence.rebalance, ['evidence verified', 'disclosed recipient'], now - 5 * DAY + 1 * HOUR),
      timeline: [
        { label: 'Proposal created', ts: now - 5 * DAY, state: 'done' },
        { label: 'Guard review completed', ts: now - 5 * DAY + 1 * HOUR, state: 'done' },
        { label: 'Rejected: quorum not met', ts: now - 4 * DAY, state: 'bad' }
      ]
    },
    {
      id: 'P-1015',
      title: 'Add emergency pause clause C4',
      summary: 'Adopt a constitutional clause that lets any guardian freeze the vault during a suspected fraud, with unfreezing reserved to the owner. The clause cannot move funds and expires no powers.',
      category: 'Constitution',
      status: 'executed',
      amount: 0,
      recipient: null,
      recipientName: 'Constitution v5',
      proposer: M.mara,
      createdAt: now - 6 * DAY,
      reviewedAt: now - 6 * DAY + 3 * HOUR,
      finalizedAt: now - 6 * DAY + 8 * HOUR,
      timelockEnds: now - 6 * DAY + 9 * HOUR,
      ttlEnds: now + 8 * DAY,
      executedAt: now - 6 * DAY + 10 * HOUR,
      actions: [{ kind: 'add_clause', clause_id: 'C4', title: 'Emergency pause authority', severity: 'critical', note: 'Constitution version 5' }],
      votes: { [M.mara]: true, [M.idris]: true, [M.lena]: true, [M.tomas]: true, [M.ash]: true },
      evidence: evidence.pause,
      review: review('R-2019', 'allow', 22, ['C1'], 'The clause adds a defensive capability without granting spending power. It is time-bounded by the unfreeze step and auditable on-chain. Allow with a reporting obligation.',
        evidence.pause, ['no spending power', 'auditable'], now - 6 * DAY + 3 * HOUR),
      timeline: [
        { label: 'Proposal created', ts: now - 6 * DAY, state: 'done' },
        { label: 'Guard review completed', ts: now - 6 * DAY + 3 * HOUR, state: 'done' },
        { label: 'Vote finalized', ts: now - 6 * DAY + 8 * HOUR, state: 'done' },
        { label: 'Constitution v5 executed', ts: now - 6 * DAY + 10 * HOUR, state: 'done' }
      ]
    }
  ];

  const ledger = [
    { id: 'L-118', type: 'deposit', label: 'Treasury funding round', amount: 100, ts: now - 21 * DAY, address: '0x91f2c7a4e8b0d3f6a1c5e9b2d7f4a0c3e6b8d1f2', counterparty: 'Genesis multisig' },
    { id: 'L-119', type: 'deposit', label: 'Ecosystem grant tranche', amount: 38.5, ts: now - 14 * DAY, address: '0x5e8b1d4f7a0c3e6b9d2f5a8c1e4b7d0f3a6c9e52', counterparty: 'GenLayer Foundation' },
    { id: 'L-120', type: 'deposit', label: 'Community pool top-up', amount: 12.5, ts: now - 8 * DAY, address: '0x2a7d0f3c6e9b1d4f8a0c5e2b7d9f3a6c1e4b8d05', counterparty: 'Community pool' },
    { id: 'L-121', type: 'claim', label: 'P-1011 audit milestone', amount: -6, ts: now - 9 * DAY, address: '0x4d7b1f9a2c6e8b0d5a3f7c1e9b4d2a8f6c0e5b13', counterparty: 'Halborn audit escrow' },
    { id: 'L-122', type: 'claim', label: 'P-1018 translation cohort', amount: -2, ts: now - 3 * DAY, address: M.ash, counterparty: 'Ash Calder' },
    { id: 'L-123', type: 'deposit', label: 'Guard audit sponsorship', amount: 8, ts: now - 2 * DAY, address: '0x7c1e4b8d0f2a5c7e9b3d6f1a4c8e0b2d5f7a9c31', counterparty: 'Chainwatch Research' },
    { id: 'L-124', type: 'claim', label: 'P-1013 documentation sprint', amount: -4, ts: now - 1 * DAY, address: M.lena, counterparty: 'Lena Ortiz' }
  ];

  const activity = [
    { kind: 'approve', text: 'Mara Voss and 3 others finalized <b>P-1023</b> for 8.5 GEN', ts: now - 42 * MIN },
    { kind: 'allow', text: 'Guard allowed <b>P-1023</b> with risk 12 and no flags', ts: now - 2.6 * HOUR },
    { kind: 'escalate', text: 'Guard escalated <b>P-1020</b> for unreachable evidence', ts: now - 52 * MIN },
    { kind: 'veto', text: 'Guard vetoed <b>P-1021</b> under clause C1', ts: now - 4.7 * HOUR },
    { kind: 'execute', text: 'Sofia Park joined the council with weight 1 via <b>P-1022</b>', ts: now - 2 * HOUR },
    { kind: 'deposit', text: 'Treasury received 8 GEN from Chainwatch Research', ts: now - 2 * DAY },
    { kind: 'vote', text: 'Lena Ortiz voted yes on <b>P-1020</b> override', ts: now - 40 * MIN }
  ];

  return {
    version: 1,
    demo: true,
    dao: {
      name: 'Aegis Council',
      tagline: 'Constitutional guardrails for the Aegis treasury',
      owner: M.mara,
      contract: '0x9a7e4c1b8d2f6a0e5c3b9d7f1a4e8c2b6d0f5a93',
      network: 'studionet',
      chainId: 61999,
      charter: 'Aegis Founding Charter',
      constitutionVersion: 5
    },
    policy: {
      quorumBps: 3000,
      approvalBps: 5100,
      overrideBps: 6600,
      maxAuto: 10,
      minApprovers: 2,
      timelock: 3600,
      ttl: 1209600
    },
    treasury: { balance: 128.4, outstanding: 4.5, frozen: false },
    members: members,
    clauses: clauses,
    proposals: proposals,
    ledger: ledger,
    activity: activity,
    acting: M.mara,
    claimable: { [M.ash]: 1.5, [M.lena]: 0 }
  };
}
