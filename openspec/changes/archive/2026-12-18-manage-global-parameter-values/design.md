# Design

## Context

See [proposal.md](proposal.md) for motivation and [global-configuration-management](specs/global-configuration-management/spec.md) for the behavior contract.

The global configuration endpoint reads configuration definitions by joining `CONFIG` to `CONFIG_VALUE`, so definitions without value rows are omitted. The host-specific endpoint loads configuration definitions independently and then attaches per-host values. The shared global-value editor can add values and toggle defaults, but its save operation updates default flags without deleting possible-value rows.

## Goals / Non-Goals

**Goals:**
- Keep the global and host-specific configuration views consistent about which definitions exist.
- Separate permanent possible-value removal from selecting or deselecting global defaults.
- Allow authorized users to edit global configuration definitions through the existing configuration form.
- Preserve host-specific configuration state when a global possible value is removed.
- Enforce server-configuration write authorization and the configuration's editable restriction for possible-value removal.
- Warn before changing multi-value mode and clearly identify the configuration/value affected by confirmations without exposing full multiline values in dialog titles.

**Non-Goals:**
- Change per-host values or validate them against the current possible-value list.
- Change value-selection semantics or the database representation.

## Decisions

### Return definitions with no value rows

Change the global configuration query to retain every `CONFIG` row when no matching `CONFIG_VALUE` rows exist. Normalize missing aggregate results as empty possible/default values before converting and returning each definition. This follows the host-specific endpoint's behavior and keeps the existing response shape.

Filtering out definitions without values was considered but rejected: the backend already returns those definitions in host-specific views, and empty values are a valid configuration state.

### Remove possible values inline or stage them in the edit form

The inline Global Parameters row uses a dedicated server-configuration API operation to remove one possible value. It remains a confirmed action, and the operation checks the persisted configuration's editable state. The existing values endpoint remains responsible for changing default selection; overloading it to infer deletions from a submitted selection would make an empty default selection ambiguous and could delete options unintentionally.

In the configuration edit dialog, possible-value additions and removals are staged locally with the rest of the definition. Show a persistent warning that staged removals take effect only on Save; do not open a confirmation dialog per value. Cancel discards the draft. Save submits the complete edited possible/default values through the server-write-protected definition update and `config_updateObjects`, allowing multiple staged removals in one save. The standalone inline-removal API continues to enforce persisted editability; the definition update is available to server-write-authorized users regardless of the editable setting, as for other definition edits.

Gate inline removal by server configuration write authorization and persisted editability. In edit mode, use the current form's editable selection to immediately show or hide possible-value addition and removal controls. When editing is disabled, existing possible values remain available for default selection, but no values can be added or removed from the form. Staged additions/removals already made while editing was enabled remain in the draft and are committed if Save is pressed, even if editing is subsequently disabled. Configuration editing remains available regardless of the persisted editable setting, allowing an authorized user to change it.

Removing a possible value also removes its global-default selection, while preserving existing host-specific configuration values. Selecting or deselecting a default changes only its selection state and remains immediate, without confirmation. Confirmation applies to inline removal of the underlying possible value or deletion of the complete configuration entry.

### Use supported configuration RPCs for mutations

Perform global configuration mutations through the supported opsi configuration RPC methods rather than direct SQL updates or deletes. Use `config_updateObjects` to update a definition or its possible/default values, including removing one possible value. Use `config_deleteObjects` or `config_delete` to delete a complete configuration entry and its associated data. Retain the existing authorization checks and verify through backend tests that the intended RPC is called and database mutation is not performed directly.

### Edit a global configuration definition

Reuse `CreateConfigModal.vue` in edit mode instead of creating a separate form. Prefill the description, type, multi-value mode, editable setting, possible values, and defaults from the existing definition. Keep the configuration ID fixed/read-only. Continue to use the create form's type-specific validation and presentation.

Add a permission-checked update API operation for the definition's editable fields, implemented with `config_updateObjects`. It must be available to server-write-authorized users even when the persisted definition is non-editable. The edit form stages possible-value additions and removals locally and submits the edited possible/default values with the definition on Save. This allows multiple removals to be applied together without per-value confirmation dialogs; Cancel discards the staged changes. The update API can apply the staged list regardless of the final editable setting, because the form exposes removal only while its current editable selection is enabled and the caller must have server-configuration write permission.

The standalone inline removal action remains a distinct, confirmed operation using the possible-value removal API and `config_updateObjects`; that API continues to check the persisted editable state. In the edit dialog, the current editable selection immediately controls whether add/remove actions are offered. Existing values remain selectable as defaults when editing is disabled, and changes already staged while enabled remain in the draft if editing is later disabled.

When the type changes in edit mode, require confirmation before applying the change. The confirmation must warn that all existing possible values will be cleared and type-specific values reset to the selected type's standard defaults. Canceling preserves the original type, possible values, and defaults. On confirmation, reset type-specific state to the selected type's defaults, matching the creation form: Bool uses its default false value and has no multi-value mode or Unicode values; Unicode starts with empty possible/default values and single-value mode. Preserve type-independent fields such as the description and editable setting.

Changing the multi-value setting in edit mode also requires confirmation before applying the change. Warn that existing host-specific values may be stale or inconsistent with the new mode. Canceling preserves the prior setting; confirming changes the definition but does not silently rewrite host-specific state.

### Delete a complete global configuration entry

Provide separate edit and delete actions beside each configuration ID in Global Parameters. Match their compact styling to the adjacent copy and description controls, but give delete a warning/destructive red color. Require confirmation before invoking `config_delete` or `config_deleteObjects` through the supported configuration RPC interface. Resolve whether the definition exists independently of possible/default value rows; an existing definition with no values must still be deletable, and absence of value rows must not produce a false "does not exist" result. These operations remove the definition, its possible values and defaults, and its associated host-specific data. After success, refresh the global definition list.

### Format configuration confirmation dialogs

Surround configuration IDs and any possible values shown in confirmation or warning dialogs with quotation marks. Keep dialog titles concise and do not interpolate possible values into titles. For multiline or long possible values, show only a truncated one-line preview, enclosed in quotation marks, instead of the full value. This keeps removal confirmation readable while still identifying the target value.

Use the same read-only and server-write authorization boundary as possible-value removal. A configuration's `editable` flag does not restrict deleting or editing its definition.

### Preserve object-specific configuration state

Removing one global possible value deletes only that option. Do not delete matching host-specific configuration states: those are stored separately and may be intentional overrides. Host-specific views can continue to display an override as a custom value even if it is no longer among the global possible values. This preservation applies to removing one option, not deleting its entire configuration entry.

Deleting object-specific states as part of possible-value removal was rejected because it would silently alter per-host settings outside the scope of the user's confirmed action.

## Risks / Trade-offs

- [A possible value may remain in use as a host-specific override after removal] -> Preserve the override to avoid data loss; show it as a custom value in the host-specific editor.
- [A non-editable configuration may be confused with one that cannot be definition-edited] -> Keep definition editing available to authorized users; apply the editable restriction only to removing possible values.
- [Deleting a configuration entry also deletes its host-specific data] -> Require explicit confirmation and enforce server-write authorization before mutation.
- [A multi-value mode change may make existing host-specific values stale] -> Warn before applying the change, preserve host-specific state, and require explicit confirmation.
- [Multiline possible values can overwhelm confirmation dialogs] -> Keep the title concise and show only a quoted, truncated one-line preview in the dialog body.
- [Default selection changes could become unnecessarily disruptive] -> Apply selection and deselection immediately without confirmation.
- [An empty configuration may still have no selectable values] -> Keep the configuration row visible and render the established empty-value state.

## Migration Plan

No schema migration is required. Deploy the API and frontend changes together. Removed possible-value rows and deleted configuration data are not restored by rollback; restore them through the supported configuration-management path or database recovery if needed.
