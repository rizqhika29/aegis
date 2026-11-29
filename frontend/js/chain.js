/* GenLayer onchain client: wallet connect, reads, writes. */

import { createClient } from 'genlayer-js';
import { studionet, testnetBradbury, localnet } from 'genlayer-js/chains';
import { TransactionStatus } from 'genlayer-js/types';

const CHAINS = {
  studionet: { chain: studionet, name: 'studionet', id: studionet.id },
  localnet: { chain: localnet, name: 'localnet', id: localnet.id },
  testnet_bradbury: { chain: testnetBradbury, name: 'testnet_bradbury', id: testnetBradbury.id }
};

const CONFIG_KEY = 'aegis.config.v1';

let config = loadConfig();
let readClient = null;
let writeClient = null;
let account = null;
let listeners = [];

function loadConfig() {
  try {
    const raw = window.localStorage.getItem(CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        contract: parsed.contract || '',
        network: CHAINS[parsed.network] ? parsed.network : 'studionet'
      };
    }
  } catch (err) { /* ignore */ }
  return { contract: '', network: 'studionet' };
}

function saveConfig() {
  try { window.localStorage.setItem(CONFIG_KEY, JSON.stringify(config)); } catch (err) { /* ignore */ }
}

function emit(event, detail) {
  window.dispatchEvent(new CustomEvent(event, { detail: detail || {} }));
  listeners.forEach(function (fn) { try { fn(event, detail); } catch (e) { /* ignore */ } });
}

export function onChainChange(fn) { listeners.push(fn); return function () { listeners = listeners.filter(function (f) { return f !== fn; }); }; }

export function getConfig() { return Object.assign({}, config); }
export function getAccount() { return account; }
export function getChain() { return CHAINS[config.network] || CHAINS.studionet; }
export function isConnected() { return !!account && !!writeClient; }
export function hasContract() { return !!config.contract && /^0x[a-fA-F0-9]{40}$/.test(config.contract); }

export function setConfig(next) {
  const networkChanged = next.network && next.network !== config.network;
  const contractChanged = next.contract !== undefined && next.contract !== config.contract;
  if (next.network && CHAINS[next.network]) config.network = next.network;
  if (next.contract !== undefined) config.contract = String(next.contract || '').trim();
  saveConfig();
  if (networkChanged || contractChanged) {
    readClient = null;
    if (networkChanged) { writeClient = null; account = null; }
    emit('aegis:config', { networkChanged: networkChanged, contractChanged: contractChanged });
  }
}

export function getReadClient() {
  if (!readClient) {
    const chain = getChain().chain;
    readClient = createClient({ chain: chain });
  }
  return readClient;
}

export function getWriteClient() {
  if (!writeClient) throw new Error('Wallet not connected.');
  return writeClient;
}

export async function connectWallet() {
  if (!window.ethereum) {
    throw new Error('No wallet provider found. Install MetaMask to connect.');
  }
  const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
  if (!accounts || !accounts.length) throw new Error('No account returned by wallet.');
  account = accounts[0];
  const chain = getChain().chain;
  writeClient = createClient({
    chain: chain,
    account: account,
    provider: window.ethereum
  });
  try {
    await writeClient.connect(config.network);
  } catch (err) {
    // Some providers/chains may not support add/switch; continue if already on chain
    console.warn('connect() warning:', err);
  }
  emit('aegis:wallet', { account: account, connected: true });
  return account;
}

export async function disconnectWallet() {
  account = null;
  writeClient = null;
  emit('aegis:wallet', { account: null, connected: false });
}

export function shortAddress(addr) {
  if (!addr) return '';
  return addr.slice(0, 6) + '...' + addr.slice(-4);
}

export async function readContract(functionName, args) {
  if (!hasContract()) throw new Error('Contract address is not configured.');
  const client = getReadClient();
  return client.readContract({
    address: config.contract,
    functionName: functionName,
    args: args || []
  });
}

function normalizeError(err) {
  if (!err) return 'Unknown error';
  const msg = err.message || String(err);
  const expected = msg.match(/\[EXPECTED\]\s*(.*)/);
  if (expected) return expected[1];
  const llm = msg.match(/\[LLM_ERROR\]\s*(.*)/);
  if (llm) return 'Guard review error: ' + llm[1];
  return msg.replace(/^Error:\s*/i, '').slice(0, 280);
}

export async function writeContract(functionName, args, options) {
  if (!hasContract()) throw new Error('Contract address is not configured.');
  if (!isConnected()) throw new Error('Connect your wallet before sending a transaction.');
  const client = getWriteClient();
  const opts = options || {};
  const write = {
    address: config.contract,
    functionName: functionName,
    args: args || [],
    value: opts.value != null ? BigInt(opts.value) : BigInt(0)
  };
  let fees;
  try {
    const estimate = await client.estimateTransactionFeesForWrite(write);
    fees = {
      distribution: estimate.distribution,
      feeValue: estimate.feeValue
    };
    if (estimate.messageAllocations) fees.messageAllocations = estimate.messageAllocations;
  } catch (err) {
    // Fall back to sending without prebuilt fees; SDK/network may still handle it
    console.warn('Fee estimation failed, sending without explicit fees:', err);
  }
  const txHash = await client.writeContract(Object.assign({}, write, fees ? { fees: fees } : {}));
  emit('aegis:tx', { hash: txHash, functionName: functionName, status: 'submitted' });

  let receipt;
  try {
    if (typeof client.waitForFinalization === 'function') {
      receipt = await client.waitForFinalization({ hash: txHash });
    } else {
      receipt = await client.waitForTransactionReceipt({
        hash: txHash,
        status: TransactionStatus.FINALIZED
      });
    }
  } catch (err) {
    emit('aegis:tx', { hash: txHash, functionName: functionName, status: 'error', error: normalizeError(err) });
    throw err;
  }

  const statusName = String(receipt.statusName || receipt.status || '').toUpperCase();
  const execName = String(receipt.txExecutionResultName || receipt.resultName || '').toUpperCase();
  const ok = statusName === 'FINALIZED' && (execName === 'FINISHED_WITH_RETURN' || execName === 'SUCCESS' || execName === '');
  emit('aegis:tx', { hash: txHash, functionName: functionName, status: ok ? 'finalized' : 'failed', receipt: receipt });
  if (!ok) {
    throw new Error('Transaction ' + statusName + (execName ? ' / ' + execName : ''));
  }
  return { hash: txHash, receipt: receipt };
}

export { normalizeError, CHAINS };
