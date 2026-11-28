/* Settings page. */

import { icon, toast, esc, shortAddr, openModal } from '../ui.js';
import { getState, setActing, resetDemo, updateConfig } from '../store.js';

export function render() {
  const state = getState();
  const member = state.members.find(function (m) { return m.address === state.acting; }) || state.members[0];

  return '<div class="page">' +
    '<div class="page-head"><div><span class="eyebrow plain">Workspace</span><h1 class="page-title">Settings</h1>' +
      '<p class="page-sub">This build runs against a local demo store. Point it at a deployed Aegis contract when you attach a GenLayer wallet bridge; the contract address and network are kept in your browser.</p></div>' +
      '<div class="page-actions"><button class="btn btn-ghost" type="button" data-reset>' + icon('refresh') + 'Reset demo data</button>' +
        '<button class="btn btn-primary" type="button" data-save>' + icon('check') + 'Save configuration</button></div></div>' +

    '<div class="settings-grid">' +
      '<div class="stack">' +
        '<section class="glass card"><div class="card-head"><div><div class="card-title">Contract connection</div><div class="card-sub">Where the app would send transactions.</div></div><span class="pill amber">demo mode</span></div>' +
          '<div class="form-grid">' +
            '<div class="field span-2"><label for="s-contract">Aegis contract address</label>' +
              '<input class="input mono" id="s-contract" value="' + esc(state.dao.contract) + '" spellcheck="false" /></div>' +
            '<div class="field"><label for="s-network">Network</label><select class="select" id="s-network">' +
              ['studionet', 'localnet', 'testnet-bradbury'].map(function (n) {
                return '<option value="' + n + '"' + (state.dao.network === n ? ' selected' : '') + '>' + n + '</option>';
              }).join('') + '</select></div>' +
            '<div class="field"><label for="s-name">DAO name</label><input class="input" id="s-name" value="' + esc(state.dao.name) + '" /></div>' +
          '</div>' +
          '<div class="note" style="margin-top:14px">' + icon('alert') + '<span>No wallet adapter is bundled with this frontend. Reads and writes are simulated locally so the flows are fully explorable without a key.</span></div>' +
        '</section>' +

        '<section class="glass card"><div class="card-head"><div><div class="card-title">Session identity</div><div class="card-sub">Sign votes and file proposals as a council member.</div></div></div>' +
          '<div class="field"><label for="s-acting">Acting as</label><select class="select" id="s-acting">' +
            state.members.map(function (m) {
              return '<option value="' + m.address + '"' + (m.address === state.acting ? ' selected' : '') + '>' + esc(m.name) + ' · weight ' + m.weight + ' · ' + m.role + '</option>';
            }).join('') + '</select>' +
            '<span class="hint">Guardians and the proposer can request reviews; every active member can vote.</span></div>' +
          '<div class="divider-dotted" style="margin:16px 0"></div>' +
          '<div class="spread"><div style="min-width:0"><div class="small strong">' + esc(member.name) + '</div><div class="mono tiny dim">' + shortAddr(member.address) + '</div></div>' +
            '<button class="btn btn-ghost btn-sm" type="button" data-copy>' + icon('copy') + 'Copy</button></div>' +
        '</section>' +

        '<section class="glass card"><div class="card-head"><div><div class="card-title">Execution policy</div><div class="card-sub">Read-only here; changes require a governance proposal.</div></div><span class="tag">on-chain</span></div>' +
          '<div class="policy-grid">' +
            '<div class="policy-cell"><div class="l">Quorum</div><div class="v">' + (state.policy.quorumBps / 100) + '%</div></div>' +
            '<div class="policy-cell"><div class="l">Approval</div><div class="v">' + (state.policy.approvalBps / 100) + '%</div></div>' +
            '<div class="policy-cell"><div class="l">Override</div><div class="v">' + (state.policy.overrideBps / 100) + '%</div></div>' +
            '<div class="policy-cell"><div class="l">Escalation ceiling</div><div class="v">' + state.policy.maxAuto + ' GEN</div></div>' +
            '<div class="policy-cell"><div class="l">Min approvers</div><div class="v">' + state.policy.minApprovers + '</div></div>' +
            '<div class="policy-cell"><div class="l">Timelock</div><div class="v">' + Math.round(state.policy.timelock / 60) + ' min</div></div>' +
          '</div>' +
          '<div class="note mint" style="margin-top:14px">' + icon('lock') + '<span>Owner setup powers end at the first proposal. From then on, this policy changes only through a reviewed, voted, timelocked action.</span></div>' +
        '</section>' +

        '<section class="glass card"><div class="card-head"><div><div class="card-title">Danger zone</div><div class="card-sub">Local state only.</div></div></div>' +
          '<div class="setting-row" style="padding-top:0;border-bottom:0"><div class="info"><h4>Reset the demo workspace</h4><p>Restores the seeded proposals, members, ledger and reviews. This cannot be undone.</p></div>' +
            '<div class="setting-actions"><button class="btn btn-danger btn-sm" type="button" data-reset>Reset data</button></div></div>' +
        '</section>' +
      '</div>' +

      '<aside class="stack">' +
        '<section class="glass card"><div class="card-head"><div><div class="card-title">Deployment</div><div class="card-sub">Aegis v0.4</div></div><span class="pill mint">verified</span></div>' +
          '<div class="stack" style="gap:10px">' +
            '<div class="spread small"><span class="dim">Contract</span><span class="mono tiny">' + shortAddr(state.dao.contract) + '</span></div>' +
            '<div class="spread small"><span class="dim">Network</span><span class="mono tiny">' + esc(state.dao.network) + '</span></div>' +
            '<div class="spread small"><span class="dim">Chain id</span><span class="mono tiny">' + state.dao.chainId + '</span></div>' +
            '<div class="spread small"><span class="dim">Methods</span><span class="mono tiny">36 · 13 view / 23 write</span></div>' +
            '<div class="spread small"><span class="dim">Direct tests</span><span class="mono tiny">106 passing</span></div>' +
            '<div class="spread small"><span class="dim">Studio suite</span><span class="mono tiny">5/5 passing</span></div>' +
            '<div class="spread small"><span class="dim">Runner</span><span class="mono tiny">py-genvm v0.6</span></div>' +
          '</div>' +
          '<div class="divider-dotted" style="margin:14px 0"></div>' +
          '<div class="small dim">Constitution v' + state.dao.constitutionVersion + ' · ' + state.clauses.length + ' clauses · ' + state.members.length + ' seats</div>' +
        '</section>' +

        '<section class="glass card"><div class="card-head"><div><div class="card-title">Resources</div></div></div>' +
          '<a class="act-item" href="https://docs.genlayer.com/" target="_blank" rel="noreferrer"><span class="act-ic blue">' + icon('book') + '</span><div class="act-text"><b>GenLayer docs</b><div class="tiny dim">Intelligent contracts and consensus</div></div>' + icon('up') + '</a>' +
          '<a class="act-item" href="#/constitution"><span class="act-ic mint">' + icon('scroll') + '</span><div class="act-text"><b>Constitution</b><div class="tiny dim">Clauses and amendment history</div></div>' + icon('arrow') + '</a>' +
          '<a class="act-item" href="#/guard"><span class="act-ic amber">' + icon('radar') + '</span><div class="act-text"><b>Guard console</b><div class="tiny dim">Rulings and evidence manifests</div></div>' + icon('arrow') + '</a>' +
        '</section>' +
      '</aside>' +
    '</div>' +
  '</div>';
}

export function mount(root) {
  const contract = root.querySelector('#s-contract');
  const network = root.querySelector('#s-network');
  const name = root.querySelector('#s-name');
  const acting = root.querySelector('#s-acting');

  root.querySelectorAll('[data-save]').forEach(function (b) {
    b.addEventListener('click', function () {
      if (!/^0x[a-fA-F0-9]{6,}$/.test(contract.value.trim())) {
        toast('Invalid contract', 'Enter a 0x address before saving.', 'error');
        return;
      }
      updateConfig({ contract: contract.value.trim(), network: network.value, name: name.value.trim() || 'Aegis Council' });
      toast('Configuration saved', 'Stored in local demo state.');
    });
  });
  root.querySelectorAll('[data-reset]').forEach(function (b) {
    b.addEventListener('click', function () {
      openModal({
        title: 'Reset demo data?',
        sub: 'This cannot be undone.',
        body: '<p class="small muted">The seeded proposals, members, ledger, reviews and treasury balance are restored. Any proposal, vote or deposit you made in this browser is discarded.</p>',
        footer: '<button type="button" class="btn btn-quiet" data-close="1">Cancel</button>' +
          '<button type="button" class="btn btn-danger" data-confirm-reset>' + icon('refresh') + 'Reset everything</button>',
        onMount: function (backdrop, close) {
          backdrop.querySelector('[data-confirm-reset]').addEventListener('click', function () {
            resetDemo();
            close();
            toast('Demo reset', 'The workspace is back to its seeded state.');
          });
        }
      });
    });
  });
  root.querySelector('[data-copy]').addEventListener('click', function () {
    const state = getState();
    if (navigator.clipboard) navigator.clipboard.writeText(state.acting).then(function () { toast('Copied', shortAddr(state.acting)); });
  });
  acting.addEventListener('change', function () {
    setActing(acting.value);
    toast('Identity switched', 'You are now acting as ' + acting.options[acting.selectedIndex].text.split(' · ')[0] + '.');
  });
}
