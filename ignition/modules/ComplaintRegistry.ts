import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

/**
 * Deploys the single ComplaintRegistry used by the demo.
 * initialAdmin manages roles; initialStaff can move complaint status.
 * Both are supplied per-network via ignition/parameters/*.json.
 */
const ComplaintRegistryModule = buildModule("ComplaintRegistryModule", (m) => {
  const initialAdmin = m.getParameter("initialAdmin");
  const initialStaff = m.getParameter("initialStaff");

  const registry = m.contract("ComplaintRegistry", [initialAdmin, initialStaff]);

  return { registry };
});

export default ComplaintRegistryModule;
