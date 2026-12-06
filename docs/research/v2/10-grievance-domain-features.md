# 10 — Grievance-Domain Features: What a College Actually Needs

> RESEARCH ONLY — no product code changed. Repo root: `casestudy_cca`.
> Current core (frozen, `contracts/ComplaintRegistry.sol`): `submitComplaint(bytes32 contentHash, Category)`, `updateStatus` (Pending→UnderReview→Resolved), `closeComplaint` (Resolved→Closed), `addRemark`, `getComplaint`, `totalComplaints`; `Status` + `Category{Academic,Hostel,Facility,FeesAdmin,Other}` enums; `ComplaintSubmitted` / `StatusUpdated` / `RemarkAdded` events; `STAFF_ROLE` via OZ AccessControl.
> Audience: security/blockchain architect evaluator; cash prize. Goal: make this feel 10× better than CRUD by mirroring **real college-grievance workflows**, not crypto gimmicks.
> Companion doc: `07-feature-expansion.md` (15-feature build/cut analysis + contract diff). This doc is the **domain audit** behind it: what real systems do, and which 8 additions earn their place in 2 days.

## 0. TL;DR

Real grievance systems are **queue-management + reasoned-disposal + appeal** systems, not form-to-database systems. UGC e-Samadhan, CPGRAMS, OIA-UK, Title IX-US, TEQSA-Australia, Zendesk/Freshdesk/JSM/Linear, and FixMyStreet/Decidim all converge on the same canonical set: **categorized intake → triage/assignment → time-bounded investigation with evidence → reasoned outcome → student-visible history → appeal → aggregate oversight**.

The dapp's on-chain job is narrow: **tamper-evident log of IDs, hashes, statuses, assignments, and reasons**. Everything else (routing views, timers, notifications, analytics) is off-chain display over that log.

**Top 8 to add** (ranked by domain-value × demo-impact / effort): (1) assignment/ownership + department queue, (2) reasoned resolution notes, (3) appeal/reopen, (4) search + filter dashboard, (5) stats + aging strip, (6) hash-anchored evidence (local-only), (7) SLA/aging display with escalation stub, (8) tab-open watcher + student-confirm close (CSAT stub). Details in §B. Recommended scope in §E.

---

## 1. Domain audit: how real systems work (with sources)

### 1.1 Indian institutional systems (primary sources)

**UGC e-Samadhan (samadhaan.ugc.ac.in) — the single-window pattern.**
Live About page (`https://samadhaan.ugc.ac.in/Pages/AboutUs`, fetched for this doc): centralized registration of grievances/feedback/queries; **Grievance ID per filing; auto-reflection into the concerned Nodal Officer / bureau-head account; trackable status; weekly review; reminders to non-responding HEIs**. Time limits stated on the live page: **20 working days (student grievances), 15 (teaching/non-teaching staff), 20 (HEI grievances)**; ragging/gender routed to existing 24×7 helpline `1800-180-5522` / `helpline@antiragging.in`. Toll-free `1800-111-656` + `e-samadhan@ugc.gov.in` for general queries. Outcomes claimed: centralized registering, enhanced tracking via Unique Grievance ID, HEI accountability. Students are expected to approach the institution first; UGC is the escalation tier. Portal: `https://samadhaan.ugc.ac.in/`.

**UGC (Redressal of Grievances of Students) Regulations, 2023 — the legal workflow.**
Gazette PDF (`https://www.ugc.gov.in/pdfnews/4675881_Regulation.pdf`; plain-English summary with clocks verified at `https://www.orbii.in/blog/ugc-grievance-redressal-regulations-2023-sgrc-ombudsperson/`): every HEI must run an **online portal + Students' Grievance Redressal Committee (SGRC) + Ombudsperson**. Pipeline: student files → institution refers to SGRC **within 15 days** → SGRC hears and reports **preferably within 15 working days** → student may appeal to Ombudsperson **within 15 days** → Ombudsperson tries to resolve **within 30 days**. Grievance defined as a **closed list of heads** (admission, prospectus/fees, scholarships, exams/results, evaluation, withheld certificates, amenities, discrimination against SC/ST/OBC/women/minority/disabled, harassment/victimisation — sexual harassment goes to the Internal Committee under the 2015 regulations, ragging to the anti-ragging committee). Non-compliance teeth: loss of UGC grant eligibility + public "does not meet minimum standards" notice. SGRC composition prescribed (Professor chair + 4 senior faculty + 1 student invitee). What evaluators check is **dated milestones** (when did it reach SGRC? when did it report? was appeal offered?), not raw reply speed.

**AICTE mechanism.**
`https://www.aicte.gov.in/bureaus/grievance-redressal` + Approval Process Handbook Appendix-15 (`https://www.aicte.gov.in/sites/default/files/approval/2023-24/Appendix-15.pdf`): every AICTE-approved institution must constitute a Grievance Redressal Committee and run an **online portal where any aggrieved student may apply**; GRC meets as required, assesses merit, decides. Categories mirror UGC (admissions contrary to merit, irregularity, withheld certificates/documents, demand of money, service matters). Reinforces: committee + portal + recorded decision is the compliance floor.

**3–4 actual college portals (what fields/screens they expose).**
- **NIT Calicut Grievance Redressal Portal** (`https://grievance.nitc.ac.in/`, `https://grievance.nitc.ac.in/about`): one-line pattern — **file under appropriate category → reference number generated → track status with reference number**. Categories + tracking, nothing else public.
- **NIT Hamirpur NICMP** (`https://complaints.nith.ac.in/`): **category-filed general grievances (policy/procedural/service quality), regular status updates via email + portal**; separate construction/maintenance CMS (`https://cms.nith.ac.in/`) for wardens/centre-heads to file/track campus maintenance — i.e., **department-routed queues**.
- **NIT Warangal SGRC page** (`https://nitw.ac.in/SGR`): student tracks through portal **and can download a copy of the order** — the "reasoned order as artifact" pattern.
- **NIT Surathkal / Jaipur / IIT-Mandi grievance cells** (representative: `https://nitj.ac.in/admin/student-sgrc.html`, `https://students.iitmandi.ac.in/main/grievances/index.html`): separate tracks for **anti-ragging, Internal Complaints Committee (sexual harassment), hostel, academic, research-scholar** committees — i.e., **category determines committee (routing), and sensitive tracks are structurally separate**.

Takeaway for the dapp: **category dropdown + reference ID + track view + routed queue + downloadable/reasoned outcome** is the table-stakes college UX. None of these portals shows public upvotes, tokens, or on-chain anything.

**CPGRAMS (pgportal.gov.in) — the central-government reference evaluators know.**
FAQ (`https://pgportal.gov.in/Home/FAQ`): unique registration number, auto-routing to Ministry/Department, **reasoned disposal text, one appeal to the Nodal Appellate Authority within 30 days**. Timelines (PIB `https://www.pib.gov.in/Pressreleaseshare.aspx?PRID=1846752`, DARPG guidelines via `https://pgportal.gov.in/Home/Preview/T21SZWR1Y3Rpb25PZlJlZHJlc3NhbFRpbWVMaW1pdFRvNDVEYXlzLnBkZg%3D%3D`): disposal **promptly, max 30 days** (cut from 45, earlier 60); interim reply if sub judice/policy blocks disposal; appeal disposal within 30 days. Intake explicitly invites **supporting documents**. DARPG flags **"fake/transfer closures"** ("does not pertain" one-liners) via AI quality checks — the direct precedent for requiring a **resolution note** before this dapp allows Resolve/Close.

### 1.2 International university systems

**UK — Office of the Independent Adjudicator (OIA) + provider Good Practice Framework.**
Framework (`https://www.oiahe.org.uk/resources-and-publications/good-practice-framework/handling-complaints-and-academic-appeals/the-process/`, fetched): three internal stages — **(a) early resolution** (local, informal, apology/explanation/conciliation allowed, recorded), **(b) formal stage** (investigation by someone not previously involved, written outcome), **(c) review stage** (procedural/ reasonableness check by fresh staff, not a re-investigation). Complete formal+review **within 90 calendar days**; flexible late acceptance with recorded reasons; named investigator (no anonymous deciders); mediation/conciliation available at any stage; panels must be unbiased, diverse, include a student member where good practice. Then **Completion of Procedures Letter → 12-month window to complain to the OIA** (`https://www.oiahe.org.uk/students/how-to-complain-to-us/`). Safeguards to steal: **early-resolution tier, named owner, written reasons at every stage, review-before-external-appeal, deadline + progress updates**.

**US — Title IX / student conduct (ED Final Rule pattern).**
Summary of major provisions (`https://www.ed.gov/sites/ed/files/about/offices/list/ocr/docs/titleix-summary.pdf`; campus implementations e.g. Brown, Clemson, SDSU): **formal complaint → written notice to both parties → investigation (burden on school, both sides see evidence ≥10 days, investigative report) → live hearing (postsecondary) with cross-examination → written determination (findings, rationale per allegation, sanctions, remedies) → appeal on three narrow grounds** (procedural irregularity, new evidence, conflict/bias). Informal resolution (mediation/restorative) allowed only with voluntary written consent, never for employee-on-student sexual harassment. Safeguards to steal: **notice to parties, right to evidence, separation of investigator/decision-maker, written determination with rationale, narrow appeal grounds** — i.e., process fairness is proven by **who decided + what evidence + written why**, all of which map to timeline entries.

**Australia — TEQSA + National Student Ombudsman.**
TEQSA statement of regulatory expectations (`https://www.teqsa.gov.au/sites/default/files/2025-10/statement-of-regulatory-expectations-student-grievance-complaint-mechanisms.pdf`): complaint = implied/express dissatisfaction where response is sought/required. Standard institutional 4-stage pattern (e.g. `https://tiis.edu.au/downloads/policies/Management/Students%20Complaint%20and%20Grievance%20Policy.pdf`): **1 informal → 2 formal → 3 internal appeal → 4 external** (now the **National Student Ombudsman**, `https://www.education.gov.au/national-student-ombudsman`, for TEQSA-registered providers). TEQSA itself only takes systemic concerns (`https://www.teqsa.gov.au/about-us/contact-us/raising-complaint-or-concern`). Safeguard to steal: **explicit stage labels so the student always knows "which stage am I in and what is next"** — the dapp's 4 statuses should be presented exactly this way.

### 1.3 Commercial case-management (canonical ticket feature set)

Surveyed: Zendesk (priority→SLA trigger docs, `https://support.zendesk.com/hc/en-us/articles/4408845755546`), Freshdesk (priority/type/status/source model, `https://support.freshdesk.com/support/solutions/articles/37626-understanding-sla-policies`), Jira Service Management (request types, queues, SLA management, `https://support.atlassian.com/jira-service-management-cloud/docs/get-to-know-the-main-jira-service-management-features/`), Linear (triage inbox, triage rules/Intelligence, priority, SLAs, labels, `https://linear.app/docs/triage`). Converged canonical set:

1. **Intake forms** (request types + templates + required fields) → dapp analogue: category dropdown + required description.
2. **Categories + labels/tags** (routing + slicing) → on-chain category + off-chain labels.
3. **Priority** (filer-suggested or auto, drives SLA) → staff-set priority, never filer-asserted alone.
4. **Assignment/ownership** (team queue → named assignee, round-robin triage responsibility) → the single highest-ROI staff feature.
5. **SLA timers** (response/resolution clocks, breach warnings, business-hour calendars) → display-only aging in a 2-day build.
6. **Status workflow** (Open→Pending→Resolved→Closed + custom; auto-reopen on reply) → already in contract; add reopen/appeal edge.
7. **Internal vs public comments** (agent-only notes vs requester-visible replies) → `RemarkAdded` public + clearly-labeled "internal note (this-browser only)" if needed.
8. **Attachments** (access-controlled store, hash-verified) → local-only + hash (never public-permanent in demo).
9. **Duplicate/merge/link** (one canonical issue, N reporters linked) → "duplicate of #N" resolution note (no merge workflow).
10. **CSAT/feedback** (resolve→requester confirms/satisfies→close) → student-confirm close handshake.
11. **Knowledge base deflection** (suggest FAQ before filing) → static FAQ stub; do not build a KB.
12. **Analytics** (volume by category, breach rate, avg resolution, agent load) → 4 cards + aging list.
13. **Audit log** (every state/assignment/comment timestamped + actor) → on-chain event timeline is the audit log.
14. **Notifications** (assignment, SLA-breach, resolution pings; subscription per issue) → tab-open watcher only in demo.
15. **Export** (CSV/SLA reports) → CSV + print receipt.

Linear's **Triage inbox** is the sharpest model for the staff side: everything new lands unassigned; a "goalie" accepts/assigns/labels; automation suggests assignee/label/duplicates (`https://linear.app/now/cx-in-linear`). The dapp's Staff view should be a mini-triage queue, not just a lookup box.

### 1.4 Civic reporting (what makes them trusted)

- **FixMyStreet** (`https://www.fixmystreet.com/`, Pro manual `https://fixmystreet.org/pro-manual/admin-tasks/`): report on map → **auto-routed by location+category to the responsible authority** → public report page with **status + public updates from staff (response templates)** → reporter follow-ups; stale reports marked "unknown". Trust comes from **routing transparency + visible status history + staff response text**, not from voting. (They explicitly refuse cross-area league tables from report data — a warning against dapp "leaderboard" analytics.)
- **SeeClickFix / CivicPlus 311** (`https://www.civicplus.help/seeclickfix/docs/common-request-categories-by-department`): same pattern with **per-department request categories**; ~half of reports get fixed; trust via **department queue + fix confirmation**.
- **Decidim** (`https://decidim.org/features`, accountability docs `https://docs.decidim.org/en/develop/admin/components/accountability.html`): proposals → **accountability component tracks implementation: results subdivided into projects, progress statuses, % complete, milestones, history of modifications**, plus **follow/subscribe notifications**. Trust via **post-decision execution tracking** — the direct precedent for the dapp showing Resolved→Closed as *execution*, not just a label flip, with resolution text + verification.

---

## 2. Feature inventory (24 features)

Legend — Effort: **S** = hours, **M** = ~half-day, **L** = day+ or demo-risky. Verdicts assume a **<2-day AI-agent build** on the current contract.

| # | Feature | Who uses it | Value (domain) | On-chain feasible? | Off-chain feasible? | Effort | Verdict (2-day) |
|---|---|---|---|---|---|---|---|
| F1 | **Category / grievance heads** (Academic/Hostel/Facility/FeesAdmin/Other) | Student (selects), staff (filters/routes) | Expected by UGC 18-head list, CPGRAMS routing, NITC/NICMP portals; makes stats + queues meaningful | Yes — `Category` enum + indexed event (ALREADY IN CONTRACT) | Yes (dropdown + chips) | S | **INCLUDE (done on-chain; finish UI filters)** |
| F2 | **Department routing / team queue** (Hostel→Warden, Fees→Accounts…) | Staff coordinator | NICMP/CMS pattern; without it every case sits in one pile | Map derivable off-chain (category→dept label); on-chain dept enum = bloat | Yes — frontend map + queue filter | S | **INCLUDE (off-chain map)** |
| F3 | **Assignment / ownership** (named staff + unassigned triage) | Staff | Linear-triage + OIA "named investigator" pattern; fixes "nobody owns it" | Yes — `AssigneeSet` event (small) | Yes — localStorage/IndexedDB assignment | S | **INCLUDE (event + UI; see §B1)** |
| F4 | **Priority / severity** (Urgent/High/Normal/Low) | Staff (sets/triages) | Zendesk/Freshdesk SLA driver; filer-asserted priority games queues | Possible but subjective + mutable — poor chain data | Yes — staff label, drives aging sort | S | **INCLUDE off-chain only; CUT on-chain** |
| F5 | **Extended status workflow** (Pending/UnderReview/Resolved/Closed + Reopened/Rejected) | Both | OIA 3-stage + TEQSA 4-stage + CPGRAMS appeal; bare 4-state with no return path traps genuine disputes | Yes — allow `Resolved→UnderReview` (appeal) + `Rejected` terminal | Yes — display labels | S | **INCLUDE reopen edge; CUT Rejected unless free** |
| F6 | **Reasoned resolution / disposal notes** (staff must write why) | Staff writes; student reads; evaluator judges | CPGRAMS reasoned-disposal rule; UGC reasoned order; DARPG fake-closure checks | Yes — event-only (`RemarkAdded` ALREADY IN CONTRACT; LOG gas, not SSTORE) | Yes — IndexedDB mirror for fast render | S | **INCLUDE (UI-require on Resolve/Close)** |
| F7 | **Internal vs public comments** | Staff | JSM/Linear split; keeps deliberation honest without leaking it | Public event only (chain has no ACL reads) | Yes — "internal (this browser)" label | S | **INCLUDE as copy convention; CUT crypto-ACL** |
| F8 | **Evidence attachments** (photo/PDF + hash) | Student (proves), staff (verifies) | CPGRAMS "upload supporting documents"; Title IX evidence exchange | Hash-only feasible; file bytes on-chain = gas + permanent-PII disaster | Yes — IndexedDB ≤2 MB + `keccak256(file)` composite hash (preferred) | S | **INCLUDE local-only; CUT IPFS/Storacha pin** |
| F9 | **Search (ID) + filter (status/category/reporter)** | Staff + student | e-Samadhan/CPGRAMS queue management; turns N cases into a system | No (reads are free; no chain index needed at demo scale) | Yes — `queryFilter` + `getComplaint` loop, 20/page | S–M | **INCLUDE** |
| F10 | **SLA / aging timers + breach badges** | Staff (acts), student (expects) | UGC 15/30-day, e-Samadhan 15/20-day, CPGRAMS 30-day clocks exist in law | CUT enforcement — `block.timestamp` miner-skewable, needs `escalate()` auth design, time-travel tests | Yes — `now−updatedAt` badges with **demo thresholds** | S display / L enforce | **INCLUDE display; CUT enforcement** |
| F11 | **Escalation** (auto/manual to SGRC→Ombudsperson / Nodal Appellate) | Student/staff/system | UGC two-tier + CPGRAMS appeal + OIA external review; the accountability loop | Event-only escalation stub feasible; auto-escalation consensus = theater | Yes — "escalate" button = reassign + label + timeline entry | S stub / L auto | **INCLUDE manual stub; CUT auto-escalation** |
| F12 | **Appeal / reopen by student** | Student | UGC Ombudsperson 15→30-day; CPGRAMS 30-day appeal; OIA Completion-of-Procedures→12-month; Title IX 3-ground appeal | Yes — `Resolved→UnderReview` reopen edge or `AppealFiled` event | Yes — button + reason field | S | **INCLUDE** |
| F13 | **Student confirmation / CSAT** (confirm fix → Close; rating) | Student | SeeClickFix fix-confirmation; Decidim execution tracking; CPGRAMS feedback call centre; closes the loop | Yes — `ConfirmedByReporter` event or staff-only Close kept + off-chain ack | Yes — "does this resolve it? Yes/No" + 1–5 stub | S | **INCLUDE confirm-handshake; CSAT optional stub** |
| F14 | **Notifications / watch** (assignment, status change, aging) | Both | e-Samadhan/CPGRAMS SMS-email; Decidim follow; Linear goalie ping | No — on-chain subscribe registry = spam-able bloat | Tab-open watcher + toasts YES; email/SMS/push NO (backend+PII+consent) | S watcher / L push | **INCLUDE watcher+toasts; CUT email/SMS/push** |
| F15 | **Audit timeline / history** (who, what, when, tx) | Both + evaluator | e-Samadhan "enhanced tracking via ID"; OIA written-outcome chain; Decidim modification history | Yes — events ARE the log (ALREADY EMITTED) | Yes — rail UI over `queryFilter` + `getBlock` timestamps | S | **INCLUDE as hero** |
| F16 | **Role admin** (grant/revoke staff, duty roster) | Admin | e-Samadhan Nodal-officer assignment; OZ `RoleGranted/Revoked` feed = staffing half of audit | Already available (OZ events, no contract change) | Yes — admin-gated tab | S | **INCLUDE** |
| F17 | **Stats / reports** (counts, avg resolution, aging, export) | Staff lead, evaluator | DARPG weekly review + disposal analytics; NAAC evidence files | No (compute off-chain from logs) | Yes — pure frontend reduce + CSV | S | **INCLUDE** |
| F18 | **Receipt / export** (printable docket, CSV) | Student (proof), staff (evidence) | CPGRAMS/NITC registration-slip pattern; judge takeaway | No | Yes — print-CSS + Blob CSV, zero deps | S | **INCLUDE** |
| F19 | **Duplicate link ("duplicate of #N")** | Staff | CPGRAMS duplicate/transfer-closure problem without merge workflow | Note text suffices; merge workflow needs auth + consent txns | Yes — resolution-note convention | S | **INCLUDE convention; CUT merge workflow** |
| F20 | **Tags / labels** (e.g. `mess`, `wifi`, `scholarship`) | Staff | Linear labels; slices stats without new enums | Possible but unbounded strings = gas + governance | Yes — local labels | S | **INCLUDE off-chain; CUT on-chain** |
| F21 | **Confidential / anonymous reporting** | Student (sensitive cases) | Real need (harassment/ragging tracks are separate committees), but chain breaks it | No — `reporter` + hashes + logs are public; ZK/stealth = L+ research | Partial — routed "sensitive → ICC/anti-ragging, not this dapp" copy | L+ | **CUT mechanism; INCLUDE honest routing copy** |
| F22 | **Knowledge base / FAQ deflection** | Student | JSM Confluence; reduces duplicate filings | N/A | Yes — 5-line static FAQ ("before filing: mess timings…") | S | **COULD-HAVE stub only** |
| F23 | **Multi-language + accessibility** (empty/loading/error states, keyboard, responsive) | All | FixMyStreet Welsh version; WCAG 2.1; judges hold phones | N/A | Yes — CSS + copy | S | **INCLUDE cheap wins; DEFER full i18n/dark mode** |
| F24 | **Grievance-ID UX** (copy, QR, `?id=` deep link, Etherscan links) | Student + judge | e-Samadhan/CPGRAMS docket-ID pattern; judge photographs QR | N/A | Yes — frontend only | S | **INCLUDE** |

Notes on feasibility shorthand: "on-chain feasible" means *can be logged without breaking gas/privacy/demo* — not *should be enforced by consensus*. Enforcement (SLA, escalation, anonymity) is almost always CUT; **logging + off-chain display** is almost always INCLUDE. Storage rule (from `04-compliance.md` + EDPB 02/2025 §§52/104–105): **never put PII, file bytes, or confidential text on Sepolia in any form (clear/encrypted/hashed)** — hashes of small-domain data are confirmable; wallet addresses are pseudonymous identifiers, not anonymity.

---

## 3. Top 8 to add beyond the current core

Ranked by **(domain value × demo impact) / effort**. Each entry gives the **exact UI surface** and the **minimal contract change** (prefer none).

### #1 — Assignment + department queue (the "someone owns it" feature)
**Why first:** every real system routes: NICMP splits general vs construction queues by category; CPGRAMS auto-routes to Ministry; Linear triage has a named goalie; OIA demands a named, previously-uninvolved investigator. An unassigned pile is the #1 reason grievances rot — and the #1 evaluator question after "who can update status?" is "who is *supposed* to?"
**UI surface:** Staff → All cases: new `Assignee` column (`Unassigned` default, `0x…` short + copy when set); `Triage` filter chip (Unassigned / Mine / All); case view: `Assign to…` input (address or staff short-name map) + `Take it` (self-assign) button; timeline entry "Assigned to 0x… by 0x…".
**Contract change (minimal, additive):** `event AssigneeSet(uint256 indexed id, address indexed assignee, address indexed setBy);` + `function setAssignee(uint256 id, address a) onlyRole(STAFF_ROLE)`. No struct growth (derive current assignee from latest event off-chain). Effort **S**. Fallback if frozen: off-chain assignment in IndexedDB — but the event is ~5 lines + 1 test, worth it.

### #2 — Reasoned resolution notes (the "Closed means what?" feature)
**Why:** CPGRAMS *requires* reasoned disposal text and penalizes one-liner closures; UGC requires a reasoned order; NITW lets students download the order. A bare `Resolved→Closed` flip is what DARPG's closure-quality AI flags as fake. This is the cheapest credibility upgrade in the list.
**UI surface:** Staff case actions: `Resolve` and `Close` buttons disabled until a `Resolution note` textarea (≤500 chars, synthetic-only placeholder, e.g. "Mess vendor warned; inspection 12 Dec") is non-empty; note renders under the timeline as "staff note (public log, hash-anchored)" with author + tx link; Track view shows it to wallet-less readers.
**Contract change:** **none** — `addRemark(id, noteHash, note)` + `RemarkAdded` already exist. Frontend enforces required-on-Resolve/Close (contract stays permissive so the demo can't stall). Effort **S**.

### #3 — Appeal / reopen (the two-tier redress mirror)
**Why:** the single most college-specific workflow: UGC SGRC→Ombudsperson (15→30 days), CPGRAMS Nodal Appellate (30 days), OIA Completion-of-Procedures→12-month external review, Title IX 3-ground appeal, TEQSA informal→formal→internal-appeal→Ombudsman. Without a return path the dapp says "staff are always right," which no grievance regulation accepts.
**UI surface:** Track view on `Resolved`: `Appeal / request reopen` button (reporter-wallet only) + reason field (≤300 chars) → case shows `Appeal requested — awaiting staff` badge; Staff view: `Reopen` button moves it back to `UnderReview` with the appeal reason appended to the timeline; after second Resolve, Close requires a note addressing the appeal.
**Contract change (pick one, both S):** preferred — relax `updateStatus` to also allow `Resolved→UnderReview` (one-line `||` + 1 test; semantics: "appeal reopens investigation"); alternative — `event AppealRequested(id, reporter, reasonHash)` with no state change (zero transition risk). Do NOT build Ombudsperson-role or multi-tier committees in 2 days. Effort **S**.

### #4 — Search + filter dashboard (the "this is a system" feature)
**Why:** e-Samadhan role-based queues + CPGRAMS ministry queues + JSM queues are all filter views over one store. A per-ID lookup proves reads; a queue proves operations. "Show me all Hostel cases" is a 5-second judge wow that also proves event-sourcing works.
**UI surface:** Staff → All cases table: ID search box, status chips (All/Pending/UnderReview/Resolved/Closed), category chips (All/Academic/Hostel/Facility/FeesAdmin/Other), reporter substring, assignee filter (ties to #1); 20/page; `?id=7` deep link; skeleton rows + "no cases match — clear filters" empty state.
**Contract change:** **none** (`Category` is already indexed in `ComplaintSubmitted`; client builds index from `queryFilter` + `getComplaint` loop, chunked from deploy block). Effort **S–M**.

### #5 — Stats + aging strip (the "oversight" feature)
**Why:** DARPG runs weekly bureau-head reviews on disposal counts/timelines and escalates non-responders; e-Samadhan promises monitoring + reminders; NAAC teams ask for grievance disposal evidence. Four cards + one list make the demo photographable and answer "how is this college doing?" without claiming SLA enforcement.
**UI surface:** Staff → Overview: cards `Total / Pending / UnderReview / Resolved / Closed`, `by category` mini-bars, `avg hours Submit→Resolve` (block timestamps, "≈, block-time approximate"), `aging >48h (demo threshold — not a UGC/CPGRAMS SLA)` list sorted oldest-first. Zero cases → "—", never NaN.
**Contract change:** **none** (pure reduce over cached cases). Effort **S**.

### #6 — Hash-anchored evidence (the "prove it" feature)
**Why:** CPGRAMS intake invites supporting documents; Title IX gives both sides evidence access; FixMyStreet reports carry photos. Evidence is expected — but in every real system it lives in a **deletable, access-controlled store with a hash/pointer in the record**, never permanently on a public ledger (EDPB + DPDP analysis in `04-compliance.md`).
**UI surface:** Submit: optional file input (png/jpg/pdf, ≤2 MB) → preview + `evidence keccak256: 0x…` shown pre-submit; composite `contentHash = keccak256(abi.encode(textHash, evidenceHash))` submitted on-chain; Track: "evidence stored in this browser only — hash verifies" badge + re-verify button; honest footnote (judges on another laptop see the hash, not the image).
**Contract change:** **none** (composite-hash design; no struct growth). Effort **S**. CUT Storacha/IPFS pinning (keys, gateways, permanent-public-copy — demo-day failure + privacy trap).

### #7 — Aging / SLA display + escalation stub (the "where is the clock?" answer)
**Why:** the evaluator *will* ask. Real clocks: UGC SGRC 15 working days / Ombudsperson 30 days; e-Samadhan 15/20-day tiers; CPGRAMS 30-day disposal + 30-day appeal (+3-day priority class). On-chain enforcement is the classic trap (miner-skewable `block.timestamp`, who-may-`escalate`, timelock fights the 5-min demo). Display earns the credit without the risk.
**UI surface:** every case row + Track header: `Pending 2d (demo threshold 48h → needs attention)` / `UnderReview 4d (demo 72h → stale)` amber badges; `Escalate` button (staff) = reassign to senior address + `RemarkAdded("escalated to …: reason")` timeline entry + `Escalated` label; slide footnote cites the real UGC/CPGRAMS clocks explicitly as *not implemented*.
**Contract change:** **none** (escalation rides on #1 + #2 primitives). Effort **S**.

### #8 — Tab-open watcher + student-confirm close (notifications + CSAT without a backend)
**Why:** e-Samadhan/CPGRAMS send SMS/email; Decidim follow-notifies; Linear pings the goalie — users expect to be told. Email/SMS/push need a backend + PII store + consent (DPDP) and Web Push is unreliable cross-browser (iOS/Safari quirks). The honest 2-day substitute is a watcher + handshake that also delivers CSAT.
**UI surface:** Track: `Watch this case` toggle → polls `getComplaint` + `queryFilter` while tab is open, fires toast + optional `new Notification()` (only if permission already granted; never beg on load); on `Resolved`: reporter sees `Does this resolve it? [Yes, close it / No, appeal]` — Yes → prompts staff Close with CSAT 1–5 stub (off-chain) + receipt; No → jumps to #3 appeal flow. Copy: "alerts while this tab is open; no email/SMS in this demo."
**Contract change:** **none** (close stays staff-only; student Yes/No is off-chain intent + optional `addRemark` "reporter confirmed"). Effort **S**.

---

## 4. The "10×" argument (which 3 change how it feels, and why)

**1. Assignment + department queue (#1) — from "a form" to "an office."**
A bare dapp has one pile and one omnipotent staff key. Real colleges have committees and queues (NICMP general-vs-construction split; CPGRAMS Ministry routing; Linear triage goalie; OIA named investigator). The moment cases show `Unassigned → 0xA… (Hostel)` and filter into `Mine / Unassigned / Hostel`, the product stops feeling like a database and starts feeling like the Dean of Student Welfare's Monday morning. No other single feature so cheaply answers "who is supposed to act?"

**2. Reasoned resolution notes (#2) — from "a button was clicked" to "a decision was made."**
CPGRAMS disposal requires reasoned text and AI-flags empty closures; UGC requires a reasoned order students can download (NITW pattern); Decidim's accountability component exists solely to show *what was done after the decision*. Rendering "Resolved: mess vendor warned; re-inspection 12 Dec — 0x… · tx 0x…" under the timeline is the difference between a status enum and redress. It costs one textarea + one event the contract already has.

**3. Appeal / reopen (#3) — from "staff are infallible" to "students have recourse."**
Every system surveyed has at least one appeal: UGC Ombudsperson, CPGRAMS Nodal Appellate, OIA external review, Title IX 3-ground appeal, TEQSA→National Student Ombudsman. A grievance product with no appeal contradicts its own domain's regulations — evaluators who know UGC 2023 will notice before they notice anything else. One `Resolved→UnderReview` edge + one reason field fixes the product's moral geometry: staff decide, students can challenge, the log shows both.

---

## 5. Anti-features (impressive-looking, wrong for grievances)

| # | Anti-feature | Why it fails here (cite) |
|---|---|---|
| X1 | **Public upvoting / likes / leaderboards** | Neither UGC e-Samadhan nor CPGRAMS has voting — grievances are individual entitlements, not petitions. Needs Sybil resistance (wallets are free); staff-weighted votes reintroduce centralization; FixMyStreet explicitly refuses cross-area comparisons from report data. "Most-upvoted hostel complaint jumps the queue" is an equity question with no good answer. |
| X2 | **On-chain PII / complaint text / evidence bytes** | DPDP Act 2023 s.2(t) personal data + ss.8/12 duties; EDPB 02/2025 §§52/104–105: salted/keyed hashes stay personal data, unsalted hashes are insufficient for confidentiality, "not advisable to register personal data on a blockchain." File bytes = permanent public evidence with no erasure. Hash-only + off-chain text is the compliant pattern. |
| X3 | **Tokenization / rewards for filing or voting** | Turns redress into a farmed incentive; invites spam filings that real systems spend AI budget *suppressing* (DARPG fake-closure/duplicate checks). No UGC/AICTE/CPGRAMS/OIA/Title IX analogue. Security architect reads it as bribery infrastructure. |
| X4 | **Fake anonymity / "private" reporter-hiding** | `reporter` + hashes are public on Sepolia; `keccak256(short text)` is dictionary-confirmable; EDPB says hashed chain data stays personal. Hiding the address in CSS while the explorer shows it ("security-by-hidden-div") destroys credibility the moment the evaluator clicks Etherscan. Honest copy ("pseudonymous, not anonymous; synthetic only") + routing sensitive cases to ICC/anti-ragging tracks is the correct move. |
| X5 | **On-chain SLA enforcement / auto-escalation / penalties** | Timestamp dependence (SWC-116 miner skew), undefined escalation authority, timelock-vs-demo conflict; "the chain forces a professor to act" is unanswerable theater. Display aging; cite real clocks on the slide; enforce nothing. |
| X6 | **Duplicate-merge workflow / petition-threading** | Merge-auth (who decides? staff → then it's just a "duplicate of #N" note, F19) or multi-tx reporter-consent choreography; demo-fragile. CPGRAMS handles duplicates with backend deduplication, not user-facing merge ceremonies. |
| X7 | **Email/SMS/push notifications** | Needs backend + secrets + PII store + DPDP consent; Web Push unreliable on iOS/Safari. A permission prompt that fails on the judge's iPhone is negative demo value. Tab-open watcher + toasts only. |
| X8 | **Public transparency portal (all complaints world-readable with names)** | College grievances include harassment, discrimination, fees distress — publishing them world-readable with reporter linkage chills reporting and may breach institutional confidentiality duties (cf. Title IX privacy, ICC confidentiality). Transparency = **reporter sees their own full history + staff see queues + aggregate stats are public**, not doxxing complainants. Per-case share links (`?id=`) with explicit reporter consent copy, never a public wall of names. |

---

## 6. Recommended final scope (2-day build)

Assumes current contract + additive `AssigneeSet`/`setAssignee` + `Resolved→UnderReview` reopen edge (both S, pre-redeploy; everything else frontend-only).

**Must-have (demo fails without it):**
- Submit with category + optional local evidence + composite hash; success card (big ID, Copy, QR, `?id=` link, Etherscan link, Print receipt)
- Track: hero audit timeline (Pending→UnderReview→Resolved→Closed + assignments + notes + appeal entries; actor + block time + tx links; `removed:false` filtering; `getComplaint` fallback)
- Staff: triage queue (search + status/category/assignee filters, 20/page), Take/Assign, Advance + **required resolution note on Resolve/Close**, Reopen on appeal
- Student: appeal/request-reopen + confirm-handshake on Resolved
- Overview stats strip (counts, by-category, avg resolution ≈, aging demo list) + CSV export
- Role admin tab (grant/revoke + `RoleGranted/Revoked` feed) — already free via OZ events
- Honest banners everywhere (synthetic-only, hash+wallet+status public, not anonymous, not official, demo thresholds)

**Should-have (build in order; stop when the clock runs out — every prefix ships):**
1. Assignment event + queue filters (#1)
2. Required-note enforcement + note rendering (#2)
3. Reopen edge + appeal UI (#3)
4. Dashboard search/filter polish (#4)
5. Stats + aging (#5)
6. Evidence input + hash verify (#6)
7. Aging badges + manual Escalate stub (#7)
8. Watcher toggle + toasts + confirm/CSAT stub (#8)

**Could-have (only if must + should are green and rehearsed):**
- Reporter "my cases" view (address-filtered list, same components as staff queue)
- FAQ-before-filing stub (5 static entries: mess/fee/exam contacts + "sensitive? → ICC/anti-ragging, not this dapp")
- Print-CSS receipt polish + QR deep-link phone test
- Off-chain tags (`mess`, `wifi`) as local labels

**Won't-have (explicitly cut; name on one slide as future work with citations):**
on-chain SLA/escalation enforcement · email/SMS/push · anonymity/ZK/stealth · upvoting/leaderboards · duplicate-merge workflow · Storacha/IPFS pinning · multisig implementation (document Safe+timelock path only) · dark-mode theme system · on-chain history arrays/factory/proxy · severity/department on-chain enums · public wall of named complaints · tokenization.

---

## 7. Sources (primary first)

- UGC e-Samadhan portal: `https://samadhaan.ugc.ac.in/` · About (ID tracking, tiers, helplines): `https://samadhaan.ugc.ac.in/Pages/AboutUs`
- UGC Redressal of Grievances of Students Regulations, 2023 (Gazette): `https://www.ugc.gov.in/pdfnews/4675881_Regulation.pdf` · clock summary: `https://www.orbii.in/blog/ugc-grievance-redressal-regulations-2023-sgrc-ombudsperson/`
- AICTE grievance redressal + Appendix-15: `https://www.aicte.gov.in/bureaus/grievance-redressal` · `https://www.aicte.gov.in/sites/default/files/approval/2023-24/Appendix-15.pdf`
- NITC portal + about: `https://grievance.nitc.ac.in/` · `https://grievance.nitc.ac.in/about` · NIT Hamirpur NICMP: `https://complaints.nith.ac.in/` · CMS: `https://cms.nith.ac.in/` · NITW SGRC (downloadable order): `https://nitw.ac.in/SGR`
- CPGRAMS FAQ + timelines: `https://pgportal.gov.in/Home/Faq` · `https://www.pib.gov.in/Pressreleaseshare.aspx?PRID=1846752` · DARPG guidelines (21/30-day, interim reply, appeal, fake-closure checks) via `https://pgportal.gov.in/Home/Preview/Q29tcHJlaGVuc2l2ZUd1aWRlbGluZXNGb3JIYW5kbGluZ1RoZVB1YmxpY3MHJpZXZhbmNlc0cGRm`
- UK OIA Good Practice Framework (3 stages, 90-day, Completion of Procedures → 12-month OIA): `https://www.oiahe.org.uk/resources-and-publications/good-practice-framework/handling-complaints-and-academic-appeals/the-process/` · `https://www.oiahe.org.uk/students/how-to-complain-to-us/`
- US Title IX Final Rule summary (notice, evidence, hearing, written determination, 3-ground appeal): `https://www.ed.gov/sites/ed/files/about/offices/list/ocr/docs/titleix-summary.pdf`
- Australia TEQSA expectations + 4-stage pattern + National Student Ombudsman: `https://www.teqsa.gov.au/sites/default/files/2025-10/statement-of-regulatory-expectations-student-grievance-complaint-mechanisms.pdf` · `https://tiis.edu.au/downloads/policies/Management/Students%20Complaint%20and%20Grievance%20Policy.pdf` · `https://www.education.gov.au/national-student-ombudsman`
- Zendesk SLA/priority triggers: `https://support.zendesk.com/hc/en-us/articles/4408845755546` · Freshdesk SLA/type/priority/status: `https://support.freshdesk.com/support/solutions/articles/37626-understanding-sla-policies` · JSM features/queues/SLAs: `https://support.atlassian.com/jira-service-management-cloud/docs/get-to-know-the-main-jira-service-management-features/` · Linear triage/rules/SLA/labels: `https://linear.app/docs/triage` · `https://linear.app/now/cx-in-linear`
- FixMyStreet routing/status/updates: `https://www.fixmystreet.com/` · `https://fixmystreet.org/pro-manual/admin-tasks/` · SeeClickFix/311 categories: `https://www.civicplus.help/seeclickfix/docs/common-request-categories-by-department` · Decidim accountability/follow: `https://decidim.org/features` · `https://docs.decidim.org/en/develop/admin/components/accountability.html`
- Compliance backstops (from `04-compliance.md`): DPDP Act 2023 (MeitY PDF) · EDPB Guidelines 02/2025 on blockchain §§52/104–105
- In-repo: `contracts/ComplaintRegistry.sol` (current core) · `docs/research/v2/07-feature-expansion.md` (build/cut companion) · `docs/research/v2/02-contract-architecture.md` · `03-frontend.md` · `04-compliance.md`

*Document status: research only. No code, tests, or deployment manifests changed.*
