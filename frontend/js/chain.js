/* GenLayer onchain client: wallet connect, reads, writes. */

import { createClient } from 'genlayer-js';
import { studionet, testnetBradbury, localnet } from 'genlayer-js/chains';
import { TransactionStatus } from 'genlayer-js/types';
import { rpcRead, rpcClear, readKey, READ_TTL_MS } from './rpc.js';

const CHAINS = {
  studionet: { chain: studionet, name: 'studionet', id: studionet.id },
  localnet: { chain: localnet, name: 'localnet', id: localnet.id },
  testnet_bradbury: { chain: testnetBradbury, name: 'testnet_bradbury', id: testnetBradbury.id }
};

const HARDCODED_CONTRACT = '0x5e05d72f40C6E7ffc22A00F7578eCFa741c40e18';
const HARDCODED_NETWORK = 'studionet';

let readClient = null;
let writeClient = null;
let account = null;
let selectedProvider = null;
let listeners = [];

function emit(event, detail) {
  window.dispatchEvent(new CustomEvent(event, { detail: detail || {} }));
  listeners.forEach(function (fn) { try { fn(event, detail); } catch (e) { /* ignore */ } });
}

export function onChainChange(fn) { listeners.push(fn); return function () { listeners = listeners.filter(function (f) { return f !== fn; }); }; }

export function getConfig() { return { contract: HARDCODED_CONTRACT, network: HARDCODED_NETWORK }; }
export function getAccount() { return account; }
export function getChain() { return CHAINS[HARDCODED_NETWORK] || CHAINS.studionet; }
export function isConnected() { return !!account; }
export function hasContract() { return true; }
export function setConfig() { /* hardcoded */ }

export function getReadClient() {
  if (!readClient) {
    const chain = getChain().chain;
    readClient = createClient({
      chain: chain,
      provider: {
        request: async function () {
          throw new Error('Wallet provider not available for read-only client.');
        }
      }
    });
  }
  return readClient;
}

export function getWriteClient() {
  if (!account) throw new Error('Wallet not connected.');
  if (!writeClient) {
    writeClient = createClient({
      chain: getChain().chain,
      account: account,
      provider: selectedProvider || window.ethereum
    });
  }
  return writeClient;
}

export async function connectWallet(provider) {
  const p = provider || window.ethereum;
  if (!p) {
    throw new Error('No wallet provider found. Install MetaMask or another wallet.');
  }
  const accounts = await p.request({ method: 'eth_requestAccounts' });
  const list = Array.isArray(accounts) ? accounts : [];
  if (!list.length) throw new Error('No account returned by wallet.');
  account = list[0];
  selectedProvider = p;
  writeClient = null;
  emit('aegis:wallet', { account: account, connected: true });
  return account;
}

export async function disconnectWallet() {
  account = null;
  writeClient = null;
  selectedProvider = null;
  emit('aegis:wallet', { account: null, connected: false });
}

export function shortAddress(addr) {
  if (!addr) return '';
  return addr.slice(0, 6) + '...' + addr.slice(-4);
}

export async function readContract(functionName, args) {
  if (!hasContract()) throw new Error('Contract address is not configured.');
  const client = getReadClient();
  const a = args || [];
  return rpcRead(readKey(functionName, a), READ_TTL_MS, function () {
    return client.readContract({
      address: HARDCODED_CONTRACT,
      functionName: functionName,
      args: a
    });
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
    address: HARDCODED_CONTRACT,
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
    console.warn('Fee estimation for write failed, trying generic estimate:', err);
    try {
      const generic = await client.estimateTransactionFees({});
      fees = {
        distribution: generic.distribution,
        feeValue: generic.feeValue
      };
      if (generic.messageAllocations) fees.messageAllocations = generic.messageAllocations;
    } catch (err2) {
      console.error('Generic fee estimation failed:', err2);
      throw new Error('Could not estimate transaction fees: ' + normalizeError(err));
    }
  }
  const txHash = await client.writeContract(Object.assign({}, write, { fees: fees }));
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
  rpcClear();
  return { hash: txHash, receipt: receipt };
}

export { normalizeError, CHAINS };
