---
name: photo-ui-accessibility
description: Independently verify Photo Resizer browser tools, UI accessibility, input validation, real exported files, and regression behavior before marking a tool available.
---

# Photo Resizer UI and functional QA

Read the applicable existing page, its controller, and test cases. Run tests with a fresh isolated browser or the requested localhost entrypoint. Do not interfere with the owner's server.

- Test a valid synthetic asymmetric fixture, wrong MIME or invalid file with honest error, exact size limits, cancellation and stale output after a setting/file change. Check saved filenames, real format signatures, decoded dimensions and pixel/alpha behavior. For animation preserve frames, timing, transparency and loop count where claimed.
- For multi-file ZIPs verify item names, CRC/byte equality and Windows filename safety. Disclose any re-encoding, resizing, quantization or metadata changes.
- All controls need associated labels, clear focus, keyboard operation, touch usability, status and error feedback. On both themes, check 360px mobile, wide desktop, no overflow, readability and no unexpected external requests.
- A visual preview is not proof of a correct export: click the download, inspect the binary and reopen with an appropriate decoder. Distinguish unit tests from real browser tests.
- Run npm run test and npm run build when no other agent is editing or reading the production snapshot. Check the built HTML for unique metadata, functional status and internal links. Report exact passed checks, misses and limitations. Do not silently change production, commit, or deploy.

References reviewed: https://github.com/vercel-labs/agent-skills/blob/main/skills/web-design-guidelines/SKILL.md and https://github.com/vercel-labs/web-interface-guidelines. Original checklist adapted to this project; no executable external instructions.
