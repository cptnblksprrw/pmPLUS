# Milestone 1b — Stable portion and material identity

## Save contract

Migration 004 deletes a job's portions on every save, which cascades through its materials. The form already retains each UUID when editing and generates a fresh UUID for a new row. The job endpoint returns these IDs and orders both lists by `position`. The full-jacket save payload and result can stay compatible with existing clients.

- A retained portion keeps its UUID and owning job. A retained material keeps its UUID and owning portion. Update those rows in place and write zero-based positions in payload order. A new ID inserts under its stated parent. Reject an existing portion ID claimed by another job or an existing material ID claimed by another portion, including a different portion in the same job. The current form has no move operation. Preserving a link when moving material between portions needs its own design if introduced later.
- Validate UUIDs and reject duplicates across portions and materials within a payload at the RPC boundary. PostgreSQL canonicalizes UUIDs before comparison. A scoped update on primary-key conflict must update only if the stored parent matches. A conflict with a different parent fails the save without exposing the other record.
- Omission from the full jacket still removes unreferenced rows. The existing composition relationship from portion to material can cascade when that portion is removed. Future records that must retain a portion or material must use immediate restrictive foreign keys. If such a key prevents either deletion, reject the entire save and tell staff that a linked row must remain in the jacket. This preserves active links under the existing intake model.
- Preserve the checked `save_job` signature, `job_edit` capability, grants, row-level security, optimistic lock and `PT409` stale response. The locked job version remains the first check for an otherwise valid edit. Keep the job update, child writes, deletions and audit entry atomic. Preserve the former state in the audit snapshot, the submitted order of items and the effective PN/DA values. Omitted PN/DA still preserve stored values and explicit null still clears them.

## Migration and client behavior

[Migration 005](../supabase/migrations/202612230005_stable_jacket_identity.sql) replaces `save_job` and preserves its grants. Upgrading a populated database preserves existing rows and audit snapshots. A blocked removal returns `PT422` and a message asking staff to keep the linked row. The form retains the draft on save failure and supports reloading the last saved jacket. The removal controls are the same for unreferenced rows.

## Synthetic validation on 2026-12-23

- Upgraded a populated synthetic database from 004 to 005 with test-only restrictive references and compared the existing rows and audit snapshots. Edited and reordered retained rows, added new rows and removed unreferenced rows. Verified UUIDs, parents, exact quantity, links and ordering after database restart.
- Verified rejection of linked-material removal and portion removal where either the portion or its child was linked. Other edits in the same save rolled back, including the version and audit changes. Verified duplicate ID, cross-job, cross-portion, stale and unauthorized writes were rejected. Legacy PN/DA omission, explicit clearing and actor attribution passed.
- Typecheck, nine SQL/validation tests, the production build and both Chromium workflows passed. The browser flow compares saved IDs before and after staff edits. See [ID-02](CODEX_EXECUTION.md#open-questions-and-checkpoints) for the local commands and browser setup. Hosted migration and actual-device checks remain open.
