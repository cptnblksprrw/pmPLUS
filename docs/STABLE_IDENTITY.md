# Milestone 1b — Stable portion and material identity

## Save contract

Migration 004 deletes a job's portions on every save, which cascades through its materials. The form already retains each UUID when editing and generates a fresh UUID for a new row. The job endpoint returns these IDs and orders both lists by `position`. The full-jacket save payload and result can stay compatible with existing clients.

- A retained portion keeps its UUID and owning job. A retained material keeps its UUID and owning portion. Update those rows in place and write zero-based positions in payload order. A new ID inserts under its stated parent. Reject an existing portion ID claimed by another job or an existing material ID claimed by another portion, including a different portion in the same job. The current form has no move operation. Preserving a link when moving material between portions needs its own design if introduced later.
- Validate UUIDs and reject duplicates across portions and materials within a payload at the RPC boundary. PostgreSQL canonicalizes UUIDs before comparison. A scoped update on primary-key conflict must update only if the stored parent matches. A conflict with a different parent fails the save without exposing the other record.
- Omission from the full jacket still removes unreferenced rows. The existing composition relationship from portion to material can cascade when that portion is removed. Future records that must retain a portion or material must use restrictive foreign keys. If such a key prevents either deletion, reject the entire save and tell staff that a linked row must remain in the jacket. This preserves active links without changing the intake model to include archives or adding a transfer policy.
- Preserve the checked `save_job` signature, `job_edit` capability, grants, row-level security, optimistic lock and `PT409` stale response. The locked job version remains the first check for an otherwise valid edit. Keep the job update, child writes, deletions and audit entry atomic. Preserve the former state in the audit snapshot, the submitted order of items and the effective PN/DA values. Omitted PN/DA still preserve stored values and explicit null still clears them.

## Migration and client behavior

Add migration `202612230005_stable_jacket_identity.sql` with a replacement `save_job` function and the same grants. Migration application should leave existing rows and audit snapshots unchanged. Use a distinct `PT422` for a blocked removal so the application can explain it without returning raw database details or confusing it with a concurrent save. The form already retains a draft on save failure and supports reloading the last saved jacket. Keep the existing removal controls.

## Synthetic validation

- Populate a database through 004, create test-only restrictive references to a portion and a material, then upgrade to 005. Compare the existing rows and audit snapshots across the migration. Edit and reorder retained rows with those references in place, add new rows, and remove unreferenced rows. Check UUIDs, parents, exact quantities, links and ordering after reload.
- Reject linked-material removal and removal of portions both directly linked and linked through a child material. Assert that other changes in the same attempt, the version, references and audit history all remain as before. Assert rejection of duplicate IDs, cross-job collisions, cross-portion material IDs and stale or unauthorized writes. Exercise legacy PN/DA omission, explicit clearing and actor attribution.
- Re-run the normal browser workflow with a saved-jacket ID comparison after editing. Re-run typecheck, SQL/validation, build and both browser workflows. Hosted migration and actual-device acceptance remain separate.
