# Proposal

## Why

Adding a Unicode value that contains newlines currently requires a separate workflow, while single-line values can be added directly in the editor. Dedicated, clearly identified multiline actions provide consistent ways to add values in both multivalue layouts and edit multiline values in free-entry configurations. The picker’s clear-all action provides an efficient way to reset a selection, while individual controls support precise changes.

## What Changes

- Add a clearly distinguishable icon-only “Add multiline value” control with a localized tooltip and accessible name in both multivalue editor modes. Use an icon distinct from the ordinary Add icon. In the predefined-options mode, place it inside the picker popover beside the single-line custom-value Add control; in free-entry mode, place it beside the inline single-line entry control.
- Preserve each submitted multiline entry as one distinct value, including its embedded line breaks, while leaving the existing single-line entry flow unchanged.
- In the free-entry layout, provide an edit action beside each existing multiline value. Its dialog edits that value in place; existing members in the predefined-options layout remain non-editable.
- Keep the clear-all selection action in the existing-configuration multivalue picker alongside individual value selection and removal.
- Do not change the clear-defaults action in the configuration creation dialog.

## Capabilities

### New Capabilities

- `multivalue-configuration-editing`: Add multiline values to multivalue configuration editors and edit multiline members in free-entry configurations.

### Modified Capabilities

None.

## Impact

- Frontend: `CoreAppPropertyFormItem` and related interaction tests.
- No API payload or backend behavior change is expected; values remain strings in the existing multivalue representation.
