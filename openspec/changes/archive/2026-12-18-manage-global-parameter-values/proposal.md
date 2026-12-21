# Proposal

## Why

Global Parameters omits configuration definitions that have no possible-value rows, even though host-specific parameter views display them. Users can add possible values and change global defaults, but cannot permanently remove an obsolete possible value or edit an existing global configuration definition.

## What Changes

- Include server configuration definitions in Global Parameters even when they have no possible or default values.
- Allow users with server-configuration write access to edit any global configuration definition through the prefilled configuration-creation dialog. Keep the configuration ID fixed; allow editing its description, type, multi-value mode, editable setting, possible values, and defaults.
- Place the edit action beside the configuration ID in the Global Parameters tree and style it like the adjacent copy and description controls. Style the delete action with a warning/destructive red color while keeping its placement beside the ID.
- Require confirmation before switching between Bool and Unicode in the edit dialog, warning that all existing possible values will be cleared and type-specific values reset to the selected type's defaults.
- Require confirmation before changing whether an edited configuration supports multiple values. Warn that host-specific values may be stale or inconsistent with the new mode; do not silently alter host-specific values.
- Allow users with server-configuration write access to permanently remove a possible value only when the configuration is editable. Inline Global Parameters removal remains a distinct, confirmed action. In the edit dialog, stage removals locally and show a persistent warning instead of opening a confirmation dialog for every value; apply staged removals only when the user saves, and discard them on cancel. Removing a value also removes its global-default selection, while preserving existing host-specific configuration values.
- In the edit dialog, make possible-value controls respond immediately to the current editable selection: allow adding/removing values only while editable is selected, and when it is not selected keep existing possible values available for default selection without offering value additions or removals. Staged additions/removals remain pending if editable is switched off afterward and are committed only when the user saves.
- Allow users with server-configuration write access to delete any global configuration entry, including definitions with no possible or default values, through a confirmed action; deleting the configuration also deletes its possible values, defaults, and host-specific data. Determine whether the definition exists independently of its possible/default value rows so empty definitions can be deleted and only genuinely absent definitions are reported as not found.
- Treat global defaults as a selection of possible values, not independently removable values; selecting or deselecting defaults is immediate, without confirmation. Confirmation is reserved for inline permanent removal of a possible value or deletion of a configuration entry.
- In confirmation and warning dialogs, put configuration IDs and any displayed possible values in quotation marks. Keep dialog titles concise and do not put a possible value in the title; display multiline possible values only as a truncated, single-line preview rather than showing the full value.
- Perform global configuration mutations through the supported opsi configuration RPC methods: use `config_updateObjects` to update configuration definitions and possible values, including possible-value removals saved from the edit dialog, and `config_deleteObjects` or `config_delete` to delete configurations. Do not mutate these entries through direct SQL queries.

## Capabilities

### New Capabilities

- `global-configuration-management`: List global configuration definitions, including definitions without values, and manage their possible values and defaults.

### Modified Capabilities

None.

## Impact

- Frontend: server Global Parameters, the shared configuration-value control, and the configuration creation dialog reused for editing, including confirmation copy and action placement/styling.
- Backend: server configuration listing and permission-checked operations using the supported configuration RPC methods to update or delete a configuration definition and remove a possible value.
- Tests: API and UI coverage for empty definitions, editing, authorization, type and multi-value-mode changes, confirmed inline removal, staged edit-dialog removal and its warning, editable-dependent add/remove controls, quoted/truncated removal confirmation previews, configuration deletion including empty definitions, default cleanup, action placement/styling, and the respective host-specific state behaviors.
