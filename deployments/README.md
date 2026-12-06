# Deployments

This folder records **where the live demo contract is** so judges can verify it independently. Two manifests, kept separate:

- `sepolia.json` (copy from `sepolia.example.json`) — the **primary** Hardhat/Ignition Sepolia deployment.
- `sepolia-remix-fallback.json` (copy from `sepolia-remix-fallback.example.json`) — the **emergency** Remix IDE deployment, used only if the Hardhat path fails on demo day.

**They must stay separate.** Never overwrite one with the other. If both paths were executed, keep both files and state clearly (in the demo and README) which address is live. The example files in this folder are templates with placeholder values — no real deployment is claimed.

## Field reference

| Field | Meaning |
|---|---|
| `chainId` | Chain ID of the deployment network (`11155111` for Sepolia) |
| `address` | Deployed `ComplaintRegistry` contract address |
| `deployTx` | Transaction hash of the deployment transaction |
| `deployBlock` | Block number the contract was deployed in |
| `initialAdmin` | Constructor arg: address receiving `DEFAULT_ADMIN_ROLE` |
| `initialStaff` | Constructor arg: address receiving `STAFF_ROLE` |
| `compiler` | Exact Solidity version used (must be `0.8.28`) |
| `optimizerRuns` | Optimizer runs (must be `200`) |
| `evmVersion` | EVM target (must be `cancun`) |
| `verified` | Whether the contract source is verified on an explorer |
| `verificationUrl` | Link to the verified contract page (or `null` if unverified) |
| `sourceCommit` | Git SHA of the deployed source, or `"remix-browser"` for an uncommitted Remix paste (then back up the pasted source) |
