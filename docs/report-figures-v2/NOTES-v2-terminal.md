# Terminal figures retake (v2) — NOTES

Date: 2026-12-07. Output dir: `docs/report-figures-v2/` (new; `docs/report-figures/` untouched as backup).

## Font verdict (STEP 0)

- Capture host: **Windows Terminal** (default profile font **Cascadia Mono**, size 12).
- Test line `✔ ✖ ─ │ √ 47 passing (4s)` screenshot-verified at pixels: **all glyphs render, zero tofu/mojibake**.
- **No font change was needed.** (Old shots were likely taken in a conhost/bitmap-font console; WT + Cascadia Mono fixes it.)
- PowerShell 5.1 (`powershell.exe`) used for the visible shells to match the old figures' look.

## Method (one fresh WT window per figure)

Each runner `.ps1` (ASCII-only, UTF-8-safe for PS 5.1): `cd` repo → echo `PS <path>> <cmd>` →
`cmd /c "<cmd> > tmp.txt 2>&1"` (byte-clean stdout+stderr, ANSI colors preserved) →
`Get-Content -Encoding UTF8` to display → copy to final `.txt` → write DONE marker.
Python harness sized the window (1360×800 logical for 05/06, 1360×400 for 07),
waited for DONE, foregrounded the window, cropped the screenshot to the window rect,
and bottom-trimmed empty rows. `-NoLogo` used so no PS banner pollutes short captures.

## Results

| Fig | Command | Result |
|---|---|---|
| fig05-hardhat-test | `npx hardhat test` | **47 passing (3s)** + `47 passing (47 mocha)`; 47× ✔ (U+2714) in txt; ANSI colors preserved |
| fig06-coverage | `npx hardhat test --coverage` | **47 passing (4s)**; table `contracts\ComplaintRegistry.sol │ 100.00 │ 100.00 │ -`; box-drawing ║═╗ etc. all render |
| fig07-slither | exact command from `docs/audit-report.md` §5 (via wrapper .bat, same argv) | `INFO:Slither:contracts/ComplaintRegistry.sol analyzed (6 contracts with 102 detectors), 0 result(s) found` — byte-identical shape to v1 txt |

Slither 0.11.6 + solc 0.28 present — **no install needed, nothing skipped**.

## Notes / caveats

- Fig07 first take showed the PS 5.1 banner (short output, no scroll) + empty bottom area → retaken with `-NoLogo`, shorter window, better trimmer. Final is tight (1700×303).
- `npx hardhat test --coverage` regenerates `coverage/html/` (normal byproduct of the required command; no source/config touched).
- No hardhat node started/stopped; no ignition deployments touched.
- Fig windows + helper PowerShell processes closed after capture; temp scripts under `%TEMP%\opencode` deleted.
- Nothing left unverified: all three PNGs were eyeballed (✔/─│/table glyphs OK); all three TXTs byte-checked (✔ count, `47 passing`, `100.00`, `0 result(s) found`).

## Files

- `fig05-hardhat-test.png` / `.txt`, `fig06-coverage.png` / `.txt`, `fig07-slither.png` / `.txt`, this file.
