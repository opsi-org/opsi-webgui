# Proposal

## Why

The configuration creation dialog lets users define Unicode possible values and defaults in separate lists, making them duplicate nearly identical entries. It also exposes a multivalue setting for Bool configurations and only accepts single-line values, while the existing value editor cannot reliably preserve a newline inside one member of a multivalue value. In the shared create/edit dialog, warnings, staged-change information, and submission errors can scroll out of view with the form, making important feedback easy to miss.

## What Changes

- Hide multivalue selection for Bool configurations and ensure Bool configurations are created as single-valued.
- Let users enter each Unicode possible value once and mark entries as defaults from the same list. Single-value configurations allow at most one default; multivalue configurations allow several.
- When changing from multivalue to single-value mode with multiple defaults selected, require the user to resolve the selection rather than silently dropping defaults.
- Support newline-containing Unicode values during creation and preserve each member as a distinct value when editing multivalue configurations.
- Name the Unicode value-entry section "Values" and explain that selecting a value marks it as a default.
- Keep entered values in a vertically scrollable area and align each remove control at the far right consistently in single- and multivalue modes.
- In single-value mode, let each multiline value preview's scrollable area use the available row width between its selector and remove control.
- In the Unicode creation form's multivalue mode, provide a translated, accessible clear-all action when one or more defaults are selected; clearing defaults does not remove possible values.
- Offer a clear-selection action in the existing configuration multivalue picker, including for manually added values.
- Keep all active configuration warnings, staged-change information, and submit errors in a sticky alert area below the modal header while the form fields scroll behind it in both create and edit modes; preserve keyboard access to fields.
- Keep value-row controls and text vertically centered, constrain multiline value content to its own scrollable area, and show the default-selection hint without a separate heading even when the list is empty.
- Keep the existing API payload shape and allow no default value.

## Capabilities

### New Capabilities

- `configuration-values`: Define Bool and Unicode configuration value options and defaults, and preserve Unicode values during editing.

### Modified Capabilities

None.

## Impact

- Frontend: `HostsCreateConfigModal`, `CoreAppPropertyFormItem`, and related translations and tests.
- API: Existing `possibleValues` and `defaultValues` string-array payload fields remain unchanged; no backend or persistence migration is expected.
