import React from "react";
import { createRoot } from "react-dom/client";
import { PrivyProvider } from "@privy-io/react-auth";
import { defineChain } from "viem";
import { sepolia } from "viem/chains";
import App from "./App.jsx";
import { ToastProvider } from "./lib/toast.jsx";
import { WalletProvider } from "./lib/wallet.jsx";
import { CHAIN_ID, RPC_URL } from "./lib/contract.js";
import "./styles.css";

const privyAppId = (import.meta.env.VITE_PRIVY_APP_ID || "").trim();

// The signing chain follows VITE_CHAIN_ID so a local demo never points users at Sepolia.
const appChain =
  CHAIN_ID === 11155111
    ? sepolia
    : defineChain({
        id: CHAIN_ID,
        name: CHAIN_ID === 31337 ? "Local test chain" : `Chain ${CHAIN_ID}`,
        nativeCurrency: { name: "Test Ether", symbol: "ETH", decimals: 18 },
        rpcUrls: { default: { http: [RPC_URL || "http://127.0.0.1:8545"] } },
      });

const tree = (
  <ToastProvider>
    <WalletProvider>
      <App />
    </WalletProvider>
  </ToastProvider>
);

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    {privyAppId ? (
      <PrivyProvider
        appId={privyAppId}
        config={{
          loginMethods: ["google"],
          appearance: { theme: "light", accentColor: "#7A1C1C" },
          embeddedWallets: { ethereum: { createOnLogin: "users-without-wallets" } },
          defaultChain: appChain,
          supportedChains: [appChain],
        }}
      >
        {tree}
      </PrivyProvider>
    ) : (
      tree
    )}
  </React.StrictMode>
);

