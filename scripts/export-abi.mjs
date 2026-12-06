// Reads the compiled artifact and writes its ABI for the frontend.
// Usage: node scripts/export-abi.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const artifactPath = join(root, "artifacts", "contracts", "ComplaintRegistry.sol", "ComplaintRegistry.json");
const outPath = join(root, "frontend", "src", "lib", "complaintAbi.json");

const artifact = JSON.parse(readFileSync(artifactPath, "utf8"));
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(artifact.abi, null, 2) + "\n");
console.log(`ABI exported: ${outPath} (${artifact.abi.length} entries)`);
