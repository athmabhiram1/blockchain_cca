import { ethers } from "ethers";

const SEPOLIA_CHAIN_ID = 11155111;

/**
 * Privy embedded-wallet signer bridge.
 * Returns the EXACT shape of `getSignerInfo()` in contract.js
 * ({ provider, signer, address, chainId }) so both signers feed the
 * unchanged write path (`getWriteContract`, `parseTxError`, ...).
 * Never imports from contract.js — the dependency stays one-directional.
 */
export async function getPrivyEthersSigner(embeddedWallet) {
  if (!embeddedWallet) {
    throw new Error("No embedded wallet connected — log in with email or Google first.");
  }
  // Safety net only: PrivyProvider already sets defaultChain to Sepolia.
  try {
    await embeddedWallet.switchChain?.(SEPOLIA_CHAIN_ID);
  } catch {
    /* best-effort: continue on the wallet's current chain */
  }
  const eip1193 = await embeddedWallet.getEthereumProvider();
  const provider = new ethers.BrowserProvider(eip1193);
  const signer = await provider.getSigner();
  const address = await signer.getAddress();
  const network = await provider.getNetwork();
  return { provider, signer, address, chainId: network.chainId };
}
