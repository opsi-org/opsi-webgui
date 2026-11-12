# Tasks

## 1. Include Empty Global Configuration Definitions

- [x] 1.1 Update the server configuration listing to include definitions with no `CONFIG_VALUE` rows and normalize missing aggregate values to empty values; add backend coverage for empty Bool and Unicode definitions.
- [x] 1.2 Add a focused Global Parameters regression test proving definitions without possible or default values are displayed, while host-specific values continue to render correctly.

## 2. Edit and Mutate Global Configuration Definitions Safely

- [x] 2.1 Add a dedicated API operation to remove one possible value from a global configuration definition through `config_updateObjects`, not direct SQL; use the existing read-only and server-write authorization checks and reject removal when the persisted configuration is not editable. Verify deleting a default clears its selection and does not change host-specific states.
- [x] 2.2 Add backend tests for removal of default and non-default possible values, non-editable configurations, unauthorized requests, unknown configuration/value handling, and preservation of unrelated possible values and host-specific values; verify `config_updateObjects` is used and configuration rows are not mutated directly with SQL.
- [x] 2.3 Update the permission-checked definition API to save staged possible-value additions/removals together with description, type, multi-value mode, editable setting, and defaults through `config_updateObjects`, without changing the configuration ID; allow the edit save regardless of the persisted editable setting.
- [x] 2.4 Add backend tests for authorized and unauthorized definition updates, immutable IDs, non-editable definitions, type-specific resets, multiple staged possible-value removals and default cleanup, and use of `config_updateObjects` rather than direct SQL mutation.
- [x] 2.5 Add a permission-checked API operation to delete any global configuration entry, including definitions without possible/default values, through `config_deleteObjects` or `config_delete`, not direct SQL; determine definition existence independently of possible/default value rows.
- [x] 2.6 Add backend tests for whole-configuration deletion of definitions with and without possible/default values, cascade behavior, unauthorized requests, and genuinely unknown configuration handling.

## 3. Add Confirmed Removal to Global Parameters

- [x] 3.1 Keep inline possible-value removal as a confirmed action, gated by server write access and persisted editability. In the edit dialog, stage removals without per-value confirmation and show a persistent warning; gate add/remove controls by the current editable selection, retain existing default selection controls when disabled, and apply staged removals only on Save.
- [x] 3.2 Add translated, accessible labels and confirmation text in English, German, and French; quote configuration IDs and displayed possible values, keep possible values out of dialog titles, and show only a truncated single-line preview for multiline/long values. Warn that changing type clears possible values and resets type-specific values, and verify confirmations are usable by keyboard.
- [x] 3.3 Add focused UI coverage for authorized and read-only views, inline confirmed removal, edit-dialog staged removals with no per-value popup, the persistent warning, cancel/save outcomes, and the empty state after removing the last option.
- [x] 3.4 Reuse the configuration-creation dialog in edit mode, prefilled with existing values; keep the configuration ID fixed and allow editing the description, type, multi-value mode, editable setting, possible values, and defaults. Gate possible-value add/remove controls immediately by the current editable selection while preserving default selection for existing values when disabled; retain already-staged value changes if editability is switched off before Save. Keep type and multi-value-mode confirmations with their respective warnings.
- [x] 3.5 Add focused UI coverage for editing authorized and non-editable definitions, immediate control changes when editable is toggled, selecting defaults while non-editable, no value additions/removals while disabled, staged changes surviving a toggle off, cancel discarding changes, and Save applying staged changes while preserving host-specific values.
- [x] 3.6 Add separate edit and delete actions to every global configuration entry, both placed beside its ID and styled like the adjacent copy and description controls; give delete warning/destructive red styling. Gate actions by server configuration write access and require deletion confirmation.
- [x] 3.7 Add focused UI coverage for whole-configuration deletion, including built-in and empty definitions, confirmation and cancellation, the resulting absent state, and both ID-adjacent controls' placement and styling, including the delete action's warning/destructive color.
- [x] 3.8 Add focused UI coverage proving inline multiline possible-value removal confirmation uses a concise title and quoted, truncated one-line value preview, while edit-dialog removal of a multiline value is staged with a warning and no confirmation popup.

## 4. Integration Verification

- [ ] 4.1 Run focused backend and frontend tests, frontend lint and formatting checks, frontend typecheck, and strict OpenSpec validation.
