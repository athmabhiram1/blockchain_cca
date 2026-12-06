# 04 — Compliance & Honest-Framing Research (UGC / DPDP / Public-Chain Privacy)

> Scope: seminar prototype "college complaint management" dapp for BMSIT&M, Bengaluru. Stores **only keccak256(synthetic text) + status** on Sepolia; text stays in browser (localStorage). **Not an official institutional system.**
> Date researched: Dec 2026. Substantive DPDP duties commence **13 May 2027 (computed)** — not yet in force at time of writing. Markers `UNVERIFIED` = could not confirm against a primary source.

Primary sources used (fetch/verify before copying into report/UI):

- UGC (Redressal of Grievances of Students) Regulations, 2023 — Gazette PDF: https://www.ugc.gov.in/pdfnews/4675881_Regulation.pdf
- UGC regulation index: https://www.ugc.gov.in/regulations/UGC_Regulations_Student_Centric
- UGC e-Samadhan — official About: https://samadhaan.ugc.ac.in/Pages/AboutUs
- DPDP Act, 2023 — MeitY PDF: https://www.meity.gov.in/static/uploads/2024/06/2bf1f0e9f04e6fb4f8fef35e82c42aa5.pdf ; e-Gazette: https://egazette.gov.in/WriteReadData/2023/248045.pdf ; India Code: https://www.indiacode.nic.in/handle/123456789/22037?locale=en
- DPDP Rules, 2025, Rule 1 (phasing): https://privacylawhub.com/bare-acts/dpdp-rules-2025/rule-1-short-title-and-commencement ; timeline aggregators cross-checked vs G.S.R. 843(E)/846(E): https://www.agicentral.com/resources/dpdp-timeline , https://dpdprules.org/timeline
- DPDP Rule 7 (breach): https://dpdprules.org/rules/7 ; explainer: https://www.vratex.com/dpdp-act/breach-notification
- EDPB Guidelines 02/2025 on blockchain (v2, adopted 7 July 2026): https://www.edpb.europa.eu/documents/guideline/guidelines-022025-on-processing-of-personal-data-through-blockchain_en and PDF https://www.edpb.europa.eu/system/files/2026-07/edpb_guidelines_202502_blockchain_v2_en.pdf
- CPGRAMS portal: https://www.pgportal.gov.in ; DARPG closure/escalation circular (example host): https://mcnoida.esic.gov.in/attachments/circularfile/Complete_Redressal_Closure_of_Grievances_on_CPGRAMS_portal_English_1755848872.pdf

---

## 1. UGC (Student Grievances) Regulations, 2023 — what is actually required

**Instrument.** University Grants Commission (Redressal of Grievances of Students) Regulations, 2023, F.1-13/2022(CPP-II), notified New Delhi **11 April 2023**, under s.26(1)(g) UGC Act 1956, superseding 2019 regs. Applies to every university, deemed university, college under s.12A(1)(b), affiliated institutions. In force from Gazette publication.

**"Grievance" is a closed list (Reg. 2(f), 18 heads, i–xviii).** Includes: admission contrary to merit/declared policy; irregular admission process; refusal per policy; non-publication of prospectus; false/misleading prospectus; withholding/return of certificates to coerce fees; excess fee demands; reservation-law violations; scholarship/financial-aid delay; exam/result delays vs academic calendar; failure to provide promised amenities; non-transparent evaluation; fee-refund delay on withdrawal; discrimination (SC/ST/OBC/women/minorities/PwD); denial of promised quality education; harassment/victimisation (**other than** matters under penal law); acts contrary to statutes/ordinances/rules; acts contrary to UGC/regulatory-body norms. A generic "hostel Wi-Fi / canteen / faculty complaint" demo covers only a slice of this list.

**Two-tier redress (mandatory), not a single "status flag":**

| Tier | Composition / forum | Timelines in the Regulation |
|---|---|---|
| **SGRC** (Students' Grievance Redressal Committee), Reg. 5 + 8 | Complaint addressed to **Chairperson, SGRC**. Per SGRC: **1 Professor (Chair) + 4 Professors/senior faculty + 1 student Special Invitee** (nominated on academic merit / sports / co-curricular). **≥1 woman** and **≥1 SC/ST/OBC** among Chair/members. Term 2 yrs (Invitee 1 yr). Quorum 3 excluding Invitee. Principles of **natural justice**. Sends **report + recommendations to competent authority + copy to student, preferably within 15 working days** of receipt. | Institution must have an **online portal within 3 months** of notification (Reg. 8(i)); on online complaint, refer to SGRC **with comments within 15 days**; SGRC fixes hearing date, student may appear in person or via representative. |
| **Ombudsperson** (appeal), Reg. 6–8 | Each **University appoints** Ombudsperson for itself + affiliated colleges (so a college does not appoint its own). 1+ part-time. Eligibility: **retired VC, or retired Professor (ex-Dean/HOD, 10 yrs as Professor at Central/State/INI/Deemed univ.), or former District Judge**. No conflict of interest (incl. 1 yr prior). Term **3 yrs or age 70**, re-appointment once. Sitting fee. Removal only after inquiry by person ≥ retired HC judge with hearing. | Hears **appeals only after other remedies exhausted**, appeal within **15 days** of SGRC decision. Exam malpractice/evaluation referrals allowed but **no revaluation/re-totalling appeals** absent specific irregularity/discrimination. Amicus curiae possible. **Resolve within 30 days** of appeal. Reasoned written order to both sides; **institution shall comply**. Frivolous-complaint referral possible. |

**Publicity + teeth.** Institution must publish SGRC + Ombudsperson details on website/prospectus (Reg. 9). Non-compliance (Reg. 10): withdrawal of s.12B fitness, withholding grants, ineligibility for UGC assistance / Online-ODL approvals, public notice of non-compliance, disaffiliation recommendation, action vs deemed/State universities — after hearing.

### What the demo must NOT claim to satisfy

- It is **not** an SGRC, not an Ombudsperson appeal, and does **not** implement natural-justice hearings, representation, reasoned orders, or the 15-day / 30-day clocks.
- It does **not** run the Reg. 8 online-portal workflow (receipt → 15-day referral with comments → hearing → report to competent authority).
- "Closed = resolved" is **false equivalence**: closure on-chain proves a state variable changed, not that a competent authority accepted SGRC recommendations, that relief was granted, or that appeal rights were exhausted.
- It does not cover the 18-head grievance definition, discrimination/amicus handling, or false-complaint routing.
- Penalty/non-compliance consequences (grants, affiliation) are inapplicable to a student demo and must never be implied.

Honest line: *"Demonstrates tamper-evident logging of a case identifier; does not implement or satisfy the UGC 2023 redressal procedure."*

---

## 2. DPDP Act 2023 + Rules 2025

### 2.1 Core concepts (plain terms)

- **Personal data** — s.2(t): *"any data about an individual who is identifiable by or in relation to such data."* Deliberately broad; no "sensitive" tier in the Act. **Digital** personal data (s.2(n)) is what's regulated.
- **Data Principal** (s.2(j)): the individual the data relates to (= GDPR "data subject"). **Data Fiduciary** (s.2(i)): whoever determines purpose/means (= "controller"). **Data Processor** acts for the fiduciary.
- **Consent** (s.6): free, specific, informed, unconditional, unambiguous, by clear affirmative action; limited to **necessary** data for the specified purpose; plain-language notice (s.5) with data/purpose, rights-exercise path, Board-complaint path, DPO contact; withdrawable as easily as given; fiduciary bears proof. Consent-manager route (s.6(7)–(9)) exists but only s.6(9) (registration) is in the early phase — see timeline.
- **Principal's rights**: s.11 access summary (what data, with whom shared, etc.); **s.12 correction/completion/updating + erasure** (erase on request **unless retention necessary for specified purpose or legal compliance**); s.13 grievance redressal against fiduciary/consent manager (must exhaust before approaching Board); s.14 nomination on death/incapacity.
- **Fiduciary duties** (s.8): purpose limitation, security safeguards s.8(4)/(5), **breach notification s.8(6)** to Board + each affected principal, retention only while purpose served, publish contact, etc. Breach = unauthorised/accidental processing or disclosure compromising confidentiality/integrity/availability (s.2(u)-numbering varies by print; substance per s.2 breach definition).
- **Penalties** (Schedule, s.33 — Board imposes only if breach "significant", weighing nature/gravity/duration/mitigation): safeguards failure **up to ₹250 cr**; **failure to notify breach up to ₹200 cr**; children's duties up to ₹200 cr; other defaults lower bands. Figures widely reproduced (e.g. LawCodeHub s.8; Sansa Legal); verify band numbers against Gazette before printing in report.

### 2.2 Breach notification (Rule 7, G.S.R. 846(E))

Two tracks, both **without delay** on becoming aware; only the Board's *detailed* report has a 72-hour clock:

1. **To each affected principal** — concise, clear, plain: what happened, likely consequences, mitigation done, self-protection steps, contact person; via user account or registered communication mode.
2. **To the Board** — immediate description (nature/extent/timing/location/likely impact) + **updated detailed report within 72 hours** (or longer if Board allows on written request): facts/circumstances/causes, measures, findings on cause, remediation.

Parallel CERT-In 6-hour cyber-incident duty may apply — `UNVERIFIED` for this fact pattern, flag for counsel.

### 2.3 Phased commencement (the single most mis-cited point)

Two instruments: Act commencement notification **G.S.R. 843(E)** + **Rule 1** of the Rules (G.S.R. 846(E)), both dated **13 Nov 2025**. Periods stated, calendar dates computed; PIB release 2336151 corroborates 13 May 2027 for the main tranche.

| Phase | Basis | In force | Practical meaning |
|---|---|---|---|
| **I — 13 Nov 2025** | Act: ss.1(2), 2, 18–26, 35, 38–43, 44(1)/(3); Rules 1, 2, 17–21 | Definitions + Board constitution/machinery only | No enforceable notice/consent/rights/breach regime yet |
| **II — ~13 Nov 2026** (one year after publication) | Act: s.6(9), s.27(1)(d); Rule 4 + First Schedule | Consent-Manager registration | Not the general consent/rights regime |
| **III — ~13 May 2027** (eighteen months after publication) | Act: ss.3–5, 6(1)–(8)+(10), 7–17, 27 (rest), 28–34, 36–37, 44(2); Rules 3, 5–16, 22, 23 | Notice, consent, fiduciary duties, security, breach, retention, children's data, principal rights, transfers, Board inquiry/penalties/appeals | **The compliance regime evaluators will test against** |

Implication for the seminar: do **not** claim "DPDP-compliant". Correct posture is *"designed with DPDP ss.5/6/8/12 and Rule 7 in mind; substantive duties commence May 2027; this prototype has not been assessed by counsel and processes only synthetic data."* Any claim of present enforceability of ss.8/11–13 is anachronistic as of Dec 2026.

### 2.4 Hash + wallet address on a public immutable ledger

**Is a bare keccak256(complaint text) "personal data"? Honest answer: treat it as such whenever linkability exists — which in this design it does.**

- DPDP's test is identifiability "by or in relation to" data. A hash that can be tied to a person via the **reporter address stored alongside it**, via retained original text, via a lookup table, or via brute-force/dictionary recomputation (especially for short, low-entropy, synthetic complaint strings) keeps that route open. Unsalted keccak of predictable text is **reversible in practice** — anyone holding the text (or guessing it) recomputes the identical digest and confirms the match.
- GDPR parallel is now explicit and citable: **EDPB Guidelines 02/2025 v2 (7 July 2026), §§52/104–105**: salted/keyed hashes are still **personal data** (plus any identifiers); unsalted/unkeyed hashes are **insufficient for confidentiality on a public chain**; *"it is not advisable to register personal data in [clear/encrypted/hashed] forms on a blockchain — store off-chain instead."* Encrypted data likewise stays personal data; key-deletion is at best a proxy for erasure, not anonymisation. Anonymity requires a three-criteria test (no isolation, no linkage, no inference) — essentially never met by a public case log with sender addresses.
- **Wallet address = pseudonymous identifier, not anonymity.** EDPB + Recital 26 GDPR: public keys/addresses are personal data where identification is reasonably likely (own KYC/mapping, breach, clustering, ENS/CEX linkage, RPC/IP metadata). Industry analyses (Nansen/Arkham-style clustering; Chainalysis-type estimates that a material share of active addresses are label-linked — treat % figures as `UNVERIFIED`) confirm pseudonymity degrades with reuse. In this dapp the reporter address is **stored per case and reused across cases**, building a permanent behavioural graph on Sepolia explorers.
- Bottom line for UI/report: never say "anonymous" or "confidential". Say *"pseudonymous: cases are keyed to a transaction address visible to anyone; the address links every case from the same sender."* Never say the hash "contains no personal data". Say *"a hash of the text plus the sender address is recorded publicly and cannot be deleted; treat the pair as identifying in any linkability analysis."*

---

## 3. Public-chain privacy: why hashes + addresses are not private

1. **Pseudonymity ≠ anonymity** (GDPR Rec.26; EDPB 02/2025; CNIL 2018 line carried forward). A random-looking string that can be re-linked is still regulated data.
2. **Reporter→case linkage is the leak.** Even with text off-chain, `msg.sender → complaintId → hash + status + timestamps` is world-readable forever on Sepolia/Etherscan equivalents. Address reuse aggregates a student's entire filing history.
3. **Hash confirmation attack is trivial here.** keccak256 is deterministic and unsalted; complaint text is short English ("wifi slow in hostel", "fee receipt delay"). An observer with a guess recomputes and confirms content — no key needed. Salting/keying (EDPB §52) would mitigate confirmation but the salt/key must then live off-chain confidentially, and the on-chain value *remains* personal data in the EDPB view.
4. **Metadata compounds it.** RPC endpoints, block timestamps, gas patterns, demo-device IPs, GitHub/LinkedIn write-ups tying an address to a name — each narrows the anonymity set.
5. **Immutability vs erasure is structural.** DPDP s.12(3) erasure (from May 2027) and GDPR Art.17 both assume deletion is possible. Append-only ledgers cannot delete; EDPB requires **erasure-by-design before deployment** (off-chain storage + deletable mapping; on-chain value must be renderable anonymous by deleting the off-chain link — *"technically demanding and often difficult"*, so prefer other tools if strong integrity isn't needed, §§104–105). Deleting browser localStorage on one laptop does **not** erase the on-chain hash/address or copies in archives/explorers.
6. **Retention conflict.** GDPR Art.5(1)(e) storage limitation + DPDP Rule 8 retention schedules vs "store forever because chain". Controllers must justify retention; permanence-by-default fails.

Compliant pattern (EDPB-preferred): personal data **off-chain in a deletable store**; chain holds at most a **non-identifying commitment** with a managed deletion path; DPIA + Art.25 design review before any on-chain write. This prototype inverts none of that for real data only because it uses **synthetic** text — that is the entire basis for calling it safe to demo.

---

## 4. How real Indian grievance systems work (what to mirror vs avoid)

### UGC e-Samadhan (official; https://samadhaan.ugc.ac.in)

- **Single-window, 24×7**: web + email + toll-free **1800-111-656** (ragging kept separate: 1800-180-5522 / helpline@antiragging.in).
- **Grievance ID / docket**: assigned on registration, auto-reflected to HEI Nodal Officer / UGC bureau head; role-based access; status trackable; bureau head/secretary/chairman weekly review (press statements).
- **Official time limits (About page)**: Students **20 working days**; Teaching/non-teaching **15 working days**; HEIs **20 working days**; ragging/gender per existing norms. (Older press: "10 days students / 15 teaching / 20 HEI" — treat press figures as superseded by the live About page; note the discrepancy in a footnote.)
- **Accountability loop**: reminders to non-responding HEIs; escalation; data feeds policy. Students expected to approach **institution first**, e-Samadhan handles escalations.
- **Mirror**: docket/ID per case; trackable status; nodal routing; reminders/escalation timers; first-approach-at-institution rule; separate fast-track for ragging/gender/safety. **Avoid**: implying UGC visibility, SLA guarantees, or that a chain write equals Nodal-Officer receipt.

### CPGRAMS (pgportal.gov.in — the central-government pattern evaluators know)

- Omni-channel (portal/app/email/social), **unique registration number**, auto-routing to Ministry/Dept, **21-day disposal** per Aug 2024 DARPG guidelines (cut from 30; average claimed ~15 days in 2025 — cite PIB/DARPG, not as SLA), **feedback call centre + one appeal to Nodal Appellate Authority (30 days)**, AI validation vs "fake closures"/transfer-closures, exclusions (RTI, sub judice, religious, service/disciplinary matters).
- **Mirror**: registration number, routed queue, reasoned disposal text, feedback/appeal affordance, closure-quality checks. **Avoid**: "resolved" on bare status flip; CPGRAMS teaches that *disposal text + feedback + appeal* is what makes closure credible.

### Credible-demo rule of thumb

Mirror **workflow affordances** (IDs, tracking, routing, reasons, escalation, appeal stub) and explicitly stub out what you don't implement (hearings, reasoned orders, Nodal/Board integration, SLA clocks). Never borrow the authority of UGC/CPGRAMS names, logos, toll-free numbers, or docket formats in a way that suggests filing there.

---

## 5. Safe-claims checklist (drives UI copy + report)

| Claim | Allowed? | Honest phrasing to use |
|---|---|---|
| Anonymous | **No** | "Pseudonymous: your Sepolia address is public and links all cases you file. Anyone can see it on a block explorer." |
| Confidential | **No** | "Not confidential. The hash + sender + status + timestamps are world-readable. Only the text stays in this browser — and a hash of guessable text can be confirmed by recomputation." |
| Tamper-proof | **No (as stated)** | "Tamper-evident: changing history would require rewriting Sepolia history. Local text can still be lost/edited; the chain copy cannot be corrected — that is a limitation, not a guarantee of truth." |
| Transparent | **Only qualified** | "Selectively transparent: case existence, hash, status transitions and sender are publicly auditable; content and deliberation are not on-chain at all." |
| Official portal | **No** | "Student seminar prototype. Not BMSIT&M's system, not UGC e-Samadhan, not CPGRAMS. Filings here go nowhere official." |
| Legally compliant (UGC/DPDP) | **No** | "Designed with UGC Regs 2023 and DPDP (in force May 2027) in mind; not compliant, not assessed by counsel. Synthetic data only." |
| Data-protected | **No as guarantee** | "Data-minimised for demo: synthetic text only, kept in browser, only its hash + your address on-chain. Real complaints need a full DPDP design (notice, consent, rights, breach plan, retention) before any deployment." |
| Auditable | **Qualified yes** | "Publicly auditable that *a* record with *this* hash moved Submitted→…→Closed at *these* times by *these* addresses. Does not prove the complaint's truth, fairness of process, or that relief was granted." |

Banner line (paste into UI): *"Seminar demo — synthetic data only. What you file here is public on Sepolia (hash + wallet + status) and cannot be deleted. It is not filed with BMSIT&M, UGC, or any authority."*

---

## 6. Six traps that make an evaluator call this naive / non-compliant

1. **"Anonymous" while storing `msg.sender`.** Address-keyed cases + address reuse = permanent pseudonymous profile. Claiming anonymity contradicts EDPB 02/2025 and Rec.26. Fix: label pseudonymous, show the explorer link.
2. **"GDPR/DPDP-compliant / data-protected" as a badge.** Substantive DPDP duties start **May 2027**; no DPIA, notice, consent record, rights workflow, breach plan, or retention schedule exists here. Fix: "considers" + counsel disclaimer + synthetic-only enforcement.
3. **Storing (or implying you could store) real PII on-chain — or that a hash solves it.** Unsalted keccak of short text is confirmable; EDPB says hashed/encrypted on-chain data stays personal data and advises against it. Fix: synthetic-only guardrails + documented confirmation-attack note.
4. **"Closed = resolved."** UGC requires hearing → recommendations → competent-authority decision → reasoned order → 15-day appeal window → 30-day Ombudsperson clock. A status enum proves none of that. Fix: rename to `Closed (demo)` with "no relief implied; no appeal implemented" + require a disposal-reason string before close in the demo flow to mirror CPGRAMS practice.
5. **Implying institutional or UGC standing.** Using BMSIT&M branding, "official portal", e-Samadhan/CPGRAMS docket shapes, or SLA language ("resolved in N days") suggests filings have effect. Fix: persistent non-affiliation banner; synthetic seeded cases; no real names/IDs; Sepolia watermark.
6. **No erasure / breach story.** Right to erasure (DPDP s.12 / GDPR Art.17) cannot be honoured on-chain; this design has no rights-request path, no breach notification (Rule 7: without-delay + 72h detail), no retention rule. An evaluator will ask "show me delete + breach drill." Fix: document the gap explicitly — off-chain text deletable locally, on-chain hash/address **not deletable**; breach drill = revoke demo, rotate addresses, disclose; real deployment needs full rights + Rule 7 runbook before mainnet or real data.

---

## 7. One-page "Compliance & honesty framing" (paste into report / UI)

> **What this is.** A student seminar prototype built for classroom discussion at BMSIT&M. It logs `keccak256(synthetic complaint text)` plus a status enum on **Sepolia testnet**; the text never leaves the browser. It is **not** an official BMSIT&M, UGC, or government portal, and filings here have **no institutional effect**.
>
> **What it does not do (UGC 2023).** The UGC (Redressal of Grievances of Students) Regulations, 2023 (11 Apr 2023) require a Professor-chaired SGRC with student invitee, natural-justice hearings, a report to the competent authority (preferably 15 working days), and a reasoned, appealable Ombudsperson order (appeal 15 days; disposal 30 days) via an institutional online portal. This demo implements **none** of that: no hearings, no reasons, no relief, no appeal. `Closed` means a demo state changed — not that a grievance was redressed.
>
> **Data honesty (DPDP, in force May 2027).** India's DPDP Act 2023 + Rules 2025 phase in from Nov 2025; the operative duties (notice, consent, fiduciary safeguards, breach notice, principal rights incl. erasure) commence **~13 May 2027**. This prototype is **not DPDP-compliant** and has no counsel assessment. It is safe to operate **only** because all text is synthetic. A hash is **not** anonymisation: paired with your **public wallet address** on an **immutable, world-readable ledger**, it is linkable and **cannot be erased** — unsalted hashes of guessable text can be confirmed by anyone who guesses the text. Real complaints would need off-chain storage, consent/notice, access/correction/erasure workflows, Rule 7 breach notification (without delay + 72-hour detail to the Board), and retention rules **before** any deployment.
>
> **How to read the chain.** Sepolia shows *that* a hashed record moved through states, *when*, and *by which addresses* — nothing about truth, fairness, or outcome. Do not enter real names, IDs, or facts. Clearing browser storage deletes local text; the on-chain hash and address **remain permanently**.
>
> **Sources.** UGC Regs PDF (ugc.gov.in/pdfnews/4675881_Regulation.pdf); e-Samadhan About (samadhaan.ugc.ac.in/Pages/AboutUs); DPDP Act (meity/egazette/indiacode); DPDP Rule 1 phasing + Rule 7 (dpdprules.org, privacylawhub, agicentral); EDPB Guidelines 02/2025 v2 on blockchain (edpb.europa.eu, 7 July 2026).

---

### Evaluator Q&A stubs (keep answers under 30 seconds)

- *"Is it anonymous?"* → No — pseudonymous; address links cases publicly.
- *"Is the hash personal data?"* → Treat as yes while linkable; unsalted keccak of short text is confirmable.
- *"Can a user erase?"* → Local text yes; on-chain hash/address no — document as limitation.
- *"UGC-compliant?"* → No — no SGRC/hearing/reasons/appeal implemented.
- *"Production with real data?"* → Not without counsel, DPIA, off-chain store, rights + breach + retention design, and institutional adoption.
