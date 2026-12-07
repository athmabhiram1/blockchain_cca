# Terminal figures retake (v3) — NOTES

Date: 2026-12-07. Output dir: `docs/report-figures-v3/` (new; `docs/report-figures/` and `docs/report-figures-v2/` untouched as backups).
Scope of this note: fig05/fig06/fig07 only. Other files in this dir (fig08/fig20/fig21, NOTES-v3-chain.md, seed-state-v3.json, revert-*.txt) belong to the parallel chain-figure session, not this retake.

## Font verdict (STEP 0)

- Host: **Windows Terminal**, default profile (settings.json has no fontFace override → factory default **Cascadia Mono**, size 12), stock dark (Campbell) theme, PowerShell 5.1.
- Test line `✔ ✖ ─ │ √` + box row `║═╗ ╚═╝ │─` captured and eyeballed at pixels (`font-check.png`): **all glyphs render, zero tofu/mojibake** (✔/✖ fall back to a symbol face, same as v2). **No font change needed.**
- Window client width 1342px (≥1280) for STEP 0.

## Method (one fresh WT window per figure)

Same proven shape as v2, one deviation (see below). Each runner `.ps1` (ASCII-only, PS 5.1-safe): set unique window title → `cd` repo → `Write-Host` the `PS <path>> <cmd>` echo → `cmd /c "<cmd> > tmp 2>&1"` (byte-clean stdout+stderr) → `Get-Content -Encoding UTF8` to display → copy bytes to final `.txt` → DONE marker. `$env:FORCE_COLOR='1'` for the two hardhat runs so PNG+TXT keep mocha ANSI colors. Slither ran via wrapper `.bat` with the exact argv from `docs/audit-report.md` §5/§10.
Python harness: launch `wt`, wait DONE, resize (1900×1000 for 05/06, 1900×450 for 07), capture, tight-crop (blank-bottom trim, scrollbar-aware), save PNG.

**Deviation (forced, documented): the workstation screen was LOCKED** (foreground window: "Windows Default Lock Screen"; `ImageGrab` returned only lock-screen wallpaper). So capture used `PrintWindow(PW_RENDERFULLCONTENT)` — real pixels painted by the actual WT window (verified: tab titles, glyph shapes, colors all render). No bleed possible by construction (capture is the window rect only). Everything else (WT + Cascadia Mono, fresh window per fig, prompt line, dark theme, sizes) per spec.

## Results

| Fig | Command | Result |
|---|---|---|
| fig05-hardhat-test | `npx hardhat test` | **47 passing (4s)** + `47 passing (47 mocha)`; 47× ✔ (U+2714) in txt; ANSI colors kept |
| fig06-coverage | `npx hardhat test --coverage` | **47 passing (4s)**; table `contracts\ComplaintRegistry.sol │ 100.00 │ 100.00 │ -`; box-drawing ║═╗ etc. all render |
| fig07-slither | exact command from `docs/audit-report.md` | `INFO:Slither:contracts/ComplaintRegistry.sol analyzed (6 contracts with 102 detectors), 0 result(s) found` |

Slither 0.11.6 + solc present — **nothing skipped, no toolchains installed**.

## Notes / caveats

- Fig05 first take showed a doubled prompt line (runner echo + live shell prompt) → runner fixed, retaken; final has one prompt line.
- Trim fix: WT background dithers between near-black shades, so blank-row detection uses in-row pixel spread, ignoring the scrollbar column.
- `npx hardhat test --coverage` regenerates `coverage/html/` (gitignored; normal byproduct, no source/config touched).
- No hardhat node started/stopped; no deployments touched. Fig windows closed after capture; temp scripts deleted.
- All three PNGs eyeballed (✔/─│/table glyphs OK); all three TXTs byte-checked (✔ count, `47 passing`, `100.00`, `0 result(s) found`); TXTs are valid UTF-8, byte-identical to command output.

## Files (this retake)

- `fig05-hardhat-test.png` / `.txt`, `fig06-coverage.png` / `.txt`, `fig07-slither.png` / `.txt`, `font-check.png`, this file.
