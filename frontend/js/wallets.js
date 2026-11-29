// EIP-6963 wallet discovery. Lets user pick a specific wallet provider.

export function subscribeWallets(onWallet) {
  if (typeof window === 'undefined') return function () {};
  const handler = function (event) {
    const detail = event.detail;
    if (detail && detail.info && detail.info.rdns && detail.provider) onWallet(detail);
  };
  window.addEventListener('eip6963:announceProvider', handler);
  window.dispatchEvent(new Event('eip6963:requestProvider'));
  return function () { window.removeEventListener('eip6963:announceProvider', handler); };
}

export function getLegacyWallet() {
  if (typeof window === 'undefined') return null;
  const injected = window.ethereum;
  if (!injected) return null;
  return {
    info: { uuid: 'legacy-injected', name: 'Browser Wallet', icon: '', rdns: 'legacy.injected' },
    provider: injected
  };
}

export function discoverWallets(timeoutMs) {
  return new Promise(function (resolve) {
    const found = [];
    const seen = {};
    const unsub = subscribeWallets(function (wallet) {
      if (seen[wallet.info.rdns]) return;
      seen[wallet.info.rdns] = true;
      found.push(wallet);
    });
    setTimeout(function () {
      unsub();
      if (!found.length) {
        const legacy = getLegacyWallet();
        if (legacy) found.push(legacy);
      }
      resolve(found);
    }, timeoutMs || 400);
  });
}
