import React from "react";
import { createRoot } from "react-dom/client";
import { PrivyProvider } from "@privy-io/react-auth";
import { sepolia } from "viem/chains";
import App from "./App.jsx";
import "./styles.css";

const privyAppId = (import.meta.env.VITE_PRIVY_APP_ID || "").trim();

const app = <App />;

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    {privyAppId ? (
      <PrivyProvider
        appId={privyAppId}
        config={{
          loginMethods: ["email", "google", "wallet"],
          embeddedWallets: {
            ethereum: { createOnLogin: "users-without-wallets" },
          },
          defaultChain: sepolia,
          supportedChains: [sepolia],
        }}
      >
        {app}
      </PrivyProvider>
    ) : (
      app
    )}
  </React.StrictMode>
);
