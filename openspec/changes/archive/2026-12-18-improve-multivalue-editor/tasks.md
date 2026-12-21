# Tasks

## 1. Multiline Add Dialog

- [x] 1.1 Use a multiline-specific icon-only add action with a translated tooltip and accessible name, distinct from the ordinary Add icon, and place it beside the inline single-line add control where present; preserve its add-only dialog behavior in both layouts. Verify accessible labeling, placement, multiline preservation, whitespace rejection, duplicate prevention, and unchanged single-line addition in focused E2E coverage.
- [x] 1.2 Keep members in the predefined-options picker non-editable and retain the single-value multiline editor. Verify predefined members remain selectable/removable individually and single-value multiline editing remains available.
- [x] 1.3 Add an edit action beside each existing multiline member in the free-entry multivalue layout; open a prefilled dialog whose confirmation replaces only that member and whose cancellation preserves all members. Verify editing, cancel behavior, line-break preservation, and individual removal with focused E2E coverage.

## 2. Individual Selection Controls

- [x] 2.1 Keep the bulk clear-selection action in the predefined-options multivalue picker while preserving individual selection and removal. Verify clearing removes selected values without removing configured options, and individual values remain operable.

## 3. Integration Verification

- [x] 3.1 Run the focused multivalue E2E tests, lint and formatting checks for changed frontend files, frontend typecheck, and strict OpenSpec validation after the add/edit dialog changes.
