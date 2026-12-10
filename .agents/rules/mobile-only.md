---
trigger: always_on
description: Enforce strict write boundary so AI agents only modify files inside mobile/.
---

# Rule: Mobile-Only Write Scope

1. **Allowed Write Path:** You may ONLY create, edit, rename, or delete files inside `mobile/`.
2. **Forbidden Write Paths:** Do NOT modify, create, or delete any files inside:
   - `backend/`
   - `docs/`
   - Repository root files (`README.md`, `.gitignore`, `referensi.html`, `AGENTS.md`, etc.)
3. **Read Access:** You MAY read files in `backend/`, `docs/`, `README.md`, and `referensi.html` as read-only references for MQTT topics, Supabase schema, PRD requirements, and UI design tokens.
4. **Explicit Override Only:** Only touch files outside `mobile/` if the user explicitly requests changes to those specific paths in their message (for example, migrating `expo/` into `mobile/`).
5. **Pre-Commit Verification:** Whenever preparing commits or patches on branch `mobile`, verify with `git status` that no unintended changes exist outside `mobile/`.
