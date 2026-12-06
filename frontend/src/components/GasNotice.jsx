import { COIN_NAME, FAUCET_LINKS, IS_SEPOLIA, shortAddr } from "../lib/contract.js";
import { CopyButton, Notice } from "../lib/ui.jsx";
import { useToast } from "../lib/toast.jsx";
import { useWallet } from "../lib/wallet.jsx";

/**
 * Google-sign-in wallets start with zero balance. Shows nothing for browser wallets or funded accounts.
 * Every transaction needs a small network fee paid in test coins, so this is the first thing a new user hits.
 */
export default function GasNotice() {
  const w = useWallet();
  const toast = useToast();
  if (!w.lowBalance || !w.account) return null;
  return (
    <Notice
      tone="warn"
      title={`Your wallet needs a few ${COIN_NAME}`}
      action={
        <>
          <CopyButton value={w.account} label="wallet address" onToast={toast} text="Copy my wallet address" />
          <button type="button" className="btn btn-sm" onClick={w.refreshBalance}>
            I added coins, refresh
          </button>
        </>
      }
    >
      Saving anything to the registry costs a tiny network fee. These are free test coins with no real value. Copy
      your wallet address ({shortAddr(w.account)}), paste it into a faucet
      {IS_SEPOLIA ? (
        <>
          {" "}
          such as{" "}
          {FAUCET_LINKS.map((f, i) => (
            <span key={f.url}>
              {i ? " or " : ""}
              <a href={f.url} target="_blank" rel="noreferrer">
                {f.name}
              </a>
            </span>
          ))}
        </>
      ) : null}
      , then press refresh.
    </Notice>
  );
}
