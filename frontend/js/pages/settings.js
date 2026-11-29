/* Settings page. */

import { icon, toast, esc, shortAddr } from '../ui.js';
import { getState, refresh } from '../store.js';
import { getConfig, setConfig, getAccount, isConnected, connectWallet, disconnectWallet, CHAINS } from '../chain.js';

export function render() {
  const state = getState();
  const cfg = getConfig();
  const acct = getAccount();

  return '<div class="page">' +
    '<div class="page-head"><div><span class="eyebrow plain">Workspace</span><h1 class="page-title">Settings</h1>' +
      '<p class="page-sub">Configure the onchain contract connection and wallet. Reads come from the contract; writes require a connected wallet.</p></div>' +
      '<div class="page-actions"><button class="btn btn-primary" type="button" data-save>' + icon('check') + 'Save configuration</button></div></div>' +

    '<div class="settings-grid">' +
      '<div class="stack">' +
        '<section class="glass card"><div class="card-head"><div><div class="card-title">Contract connection</div><div class="card-sub">Onchain data source and transaction target.</div></div><span class="pill ' + (cfg.contract ? 'mint' : 'amber') + '">' + (cfg.contract ? 'configured' : 'missing') + '</span></div>' +
          '<div class="form-grid">' +
            '<div class="field span-2"><label for="s-contract">DaoGuard contract address</label>' +
              '<input class="input mono" id="s-contract" value="' + esc(cfg.contract) + '" placeholder="0x..." spellcheck="false" /></div>' +
            '<div class="field"><label for="s-network">Network</label><select class="select" id="s-network">' +
              Object.keys(CHAINS).map(function (n) {
                return '<option value="' + n + '"' + (cfg.network === n ? ' selected' : '') + '>' + n + '</option>';
              }).join('') + '</select></div>' +
            '<div class="field"><label>Current DAO</label><div class="input" style="display:flex;align-items:center">' + esc(state.dao.name || '—') + '</div></div>' +
          '</div>' +
          '<div class="note" style="margin-top:14px">' + icon('alert') + '<span>Set the deployed DaoGuard contract address. All proposals, votes, reviews, deposits, claims, and execution actions will be sent onchain.</span></div>' +
        '</section>' +

        '<section class="glass card"><div class="card-head"><div><div class="card-title">Wallet</div><div class="card-sub">Your connected wallet signs onchain transactions.</div></div><span class="pill ' + (isConnected() ? 'mint' : 'amber') + '">' + (isConnected() ? 'connected' : 'disconnected') + '</span></div>' +
          '<div class="field"><label>Account</label><div class="digest-line"><span class="ok"></span><span class="mono">' + esc(acct || 'Not connected') + '</span></div></div>' +
          '<div class="row" style="margin-top:14px;gap:8px">' +
            '<button class="btn btn-primary btn-sm" type="button" data-connect>' + icon('wallet') + (isConnected() ? 'Reconnect' : 'Connect wallet') + '</button>' +
            (isConnected() ? '<button class="btn btn-quiet btn-sm" type="button" data-disconnect">Disconnect</button>' : '') +
          '</div>' +
        '</section>' +

        '<section class="glass card"><div class="card-head"><div><div class="card-title">Execution policy</div><div class="card-sub">Read from onchain contract state.</div></div><span class="tag">on-chain</span></div>' +
          '<div class="policy-grid">' +
            '<div class="policy-cell"><div class="l">Quorum</div><div class="v">' + (state.policy.quorumBps / 100) + '%</div></div>' +
            '<div class="policy-cell"><div class="l">Approval</div><div class="v">' + (state.policy.approvalBps / 100) + '%</div></div>' +
            '<div class="policy-cell"><div class="l">Override</div><div class="v">' + (state.policy.overrideBps / 100) + '%</div></div>' +
            '<div class="policy-cell"><div class="l">Escalation ceiling</div><div class="v">' + state.policy.maxAuto + ' GEN</div></div>' +
            '<div class="policy-cell"><div class="l">Min approvers</div><div class="v">' + state.policy.minApprovers + '</div></div>' +
            '<div class="policy-cell"><div class="l">Timelock</div><div class="v">' + Math.round(state.policy.timelock / 60) + ' min</div></div>' +
          '</div>' +
        '</section>' +
      '</div>' +

      '<aside class="stack">' +
        '<section class="glass card"><div class="card-head"><div><div class="card-title">Onchain status</div><div class="card-sub">Live contract info</div></div><span class="pill ' + (state.error ? 'rose' : 'mint') + '">' + (state.error ? 'error' : 'synced') + '</span></div>' +
          '<div class="stack" style="gap:10px">' +
            '<div class="spread small"><span class="dim">Contract</span><span class="mono tiny">' + esc(shortAddr(cfg.contract) || '—') + '</span></div>' +
            '<div class="spread small"><span class="dim">Network</span><span class="mono tiny">' + esc(cfg.network) + '</span></div>' +
            '<div class="spread small"><span class="dim">Owner</span><span class="mono tiny">' + esc(shortAddr(state.dao.owner) || '—') + '</span></div>' +
            '<div class="spread small"><span class="dim">Proposals</span><span class="mono tiny">' + state.proposals.length + '</span></div>' +
            '<div class="spread small"><span class="dim">Members tracked</span><span class="mono tiny">' + state.members.length + '</span></div>' +
            '<div class="spread small"><span class="dim">Constitution</span><span class="mono tiny">v' + state.dao.constitutionVersion + '</span></div>' +
          '</div>' +
          (state.error ? '<div class="note" style="margin-top:14px">' + icon('alert') + '<span>' + esc(state.error) + '</span></div>' : '') +
        '</section>' +
      '</aside>' +
    '</div>' +
  '</div>';
}

export function mount(root) {
  const contract = root.querySelector('#s-contract');
  const network = root.querySelector('#s-network');

  root.querySelectorAll('[data-save]').forEach(function (b) {
    b.addEventListener('click', async function () {
      const addr = contract.value.trim();
      if (addr && !/^0x[a-fA-F0-9]{40}$/.test(addr)) {
        toast('Invalid contract', 'Enter a valid 0x address or leave empty.', 'error');
        return;
      }
      setConfig({ contract: addr, network: network.value });
      toast('Configuration saved', 'Onchain config updated.');
      await refresh();
    });
  });

  const connectBtn = root.querySelector('[data-connect]');
  if (connectBtn) connectBtn.addEventListener('click', async function () {
    connectBtn.disabled = true;
    try { await connectWallet(); toast('Wallet connected', shortAddr(getAccount())); await refresh(); }
    catch (err) { toast('Wallet connection failed', err.message || String(err), 'error'); }
    finally { connectBtn.disabled = false; }
  });
  const disconnectBtn = root.querySelector('[data-disconnect]');
  if (disconnectBtn) disconnectBtn.addEventListener('click', async function () {
    await disconnectWallet();
    toast('Wallet disconnected', 'You can reconnect anytime.');
    await refresh();
  });
}
