# Tasks

## 1. Configuration Creation Form

- [x] 1.1 Refactor `HostsCreateConfigModal` to enter Unicode possible values once, select defaults from those values, hide multivalue selection for Bool, and retain the first selected default when switching to single-value mode; verify creation payloads retain the existing API shape and correct type/default cardinality.
- [x] 1.2 Add English, German, and French labels and guidance for the shared values list, multiline entry, and default selection; verify the create-dialog interaction and visible labels in each locale.

## 2. Multivalue Editing

- [x] 2.1 Replace newline-joined editing in `CoreAppPropertyFormItem` with a structured editor that edits each multivalue member independently, including configurations with possible values; verify applying edits preserves embedded newlines and keeps each member distinct.
- [x] 2.2 Add focused regression coverage for multiline values in single-value and multivalue configurations, including keyboard access and add/remove behavior; verify values round-trip without trimming or splitting.

## 3. Integration Verification

- [x] 3.1 Run the focused frontend tests, lint, and formatting checks for the changed components and translations; verify the OpenSpec change validates with all required artifacts present.

## 4. Values List UI Refinements

- [x] 4.1 Rename the Unicode creation section to "Values" and add translated guidance so the purpose of the radio/checkbox controls is clear; verify the wording and interactions in English, German, and French.
- [x] 4.2 Bound the values list in a vertically scrollable region and align each remove control at the far right in both single- and multivalue modes; verify keyboard access and responsive layout.

## 5. Follow-up Verification

- [x] 5.1 Run focused tests for the revised values list, lint and formatting checks for changed frontend files, and strict OpenSpec validation.

## 6. Follow-up Selection and Layout

- [x] 6.1 Add a translated, accessible clear-selection action with wording distinct from per-value removal and default-selection clearing to the existing-configuration multivalue picker; verify it clears all selected values, including manually added values, while retaining possible values.
- [x] 6.2 Vertically center value-row text, selectors, and remove controls, and constrain multiline value content to a keyboard-scrollable viewport; verify layout and scrolling behavior.
- [x] 6.3 Remove the separate "Default" heading and show only the translated default-selection hint, including when no values have been added; verify the empty and populated states in English, German, and French.

## 7. Follow-up Verification

- [x] 7.1 Run focused selection and values-list tests, lint and formatting checks for changed frontend files, and strict OpenSpec validation.

## 8. Follow-up Values List Behavior

- [x] 8.1 Make the single-value multiline preview's scrollable area use the available row width between its radio selector and remove control; verify horizontal fill, keyboard scrolling, and no dialog overflow.
- [x] 8.2 Add a translated, accessible clear-all action to the creation form's multivalue default list, shown only when defaults are selected; verify it clears defaults without changing possible values or multivalue mode and submits no defaults.
- [x] 8.3 Run focused layout, selection, and values-list tests, frontend lint and formatting checks, and strict OpenSpec validation.

## 9. Shared Configuration Feedback

- [x] 9.1 Render mode warnings, staged-change information, and submission errors in one alert area below the modal header in create and edit modes; verify each alert type appears in the shared location and retains its dismissal and visibility behavior.

## 10. Persistent Configuration Feedback

- [x] 10.1 Keep all active alerts in a sticky, opaque stack below the modal header while form fields scroll underneath; verify alert visibility, keyboard focus and scroll access to fields, and behavior at short viewport heights in create and edit modes.
