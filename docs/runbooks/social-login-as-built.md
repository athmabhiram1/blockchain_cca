# Social login, as built (frontend v2): Google first, browser wallet optional

- Public sign-in is **Google only** (`loginMethods: ["google"]`, direct OAuth through `useLoginWithOAuth`). In the Privy dashboard enable **Google** only, and add `http://localhost:5173` plus the Vercel URL to Allowed origins.
- Paste the App ID into gitignored `frontend/.env` as `VITE_PRIVY_APP_ID`. Without it the UI says Google sign-in is not set up and offers the advanced browser-wallet path.
- Browser wallets (MetaMask) stay under "Advanced" for staff and local development. If both are present, Google wins.
- One signer seam: `src/lib/wallet.jsx` (`useWallet().getSignerInfo()`). Views never touch `window.ethereum`.
- Google wallets start with a zero balance. The UI shows a low-balance notice with a copy-address button and faucet links (`GasNotice`).
- To make someone staff: they sign in with Google, copy the address from the account menu, and an admin pastes it on the Admin page. For the first admin and staff, sign in once, copy each address, and put them in `ignition/parameters/sepolia.json` before deploying.
- Routes: `/`, `/report`, `/check?id=N`, `/how-it-works`, `/staff`, `/admin`. The Vercel rewrite in `frontend/vercel.json` already covers them.
- Network text comes from `VITE_CHAIN_ID` (Sepolia or local 31337). Nothing is hardcoded to Sepolia.
