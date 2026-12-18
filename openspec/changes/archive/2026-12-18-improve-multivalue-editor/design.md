# Design

## Context

See [proposal.md](proposal.md) for motivation and [multivalue-configuration-editing](specs/multivalue-configuration-editing/spec.md) for the behavior contract.

The multivalue editor has two layouts in `AppPropertyFormItem`: a searchable popover when predefined possible values exist, and selected-value tags with a single-line input when values are entered freely. Both layouts provide a dedicated add-multiline-value dialog; the free-entry layout also needs an edit action for each existing multiline member. The single-value multiline editor remains separate. The existing API represents a multivalue setting as an array of strings.

## Goals / Non-Goals

**Goals:**
- Add one multiline member at a time through an explicit dialog action in both multivalue layouts.
- Keep each accepted textarea value as one array member, including embedded line breaks.
- Allow editing a free-entry multiline member in place without changing other members; keep predefined-option members non-editable.
- Make the multiline-add action visibly distinct from single-line addition and position it beside the inline single-line add control where present.
- Preserve individual deselection or removal.
- Retain the clear-all selection action for efficiently resetting selected values while keeping possible-value options available.
- Preserve existing single-line entry and single-value multiline editing behavior.

**Non-Goals:**
- Change the API representation, possible-value definitions, or backend validation.
- Change single-value configuration editing.
- Add bulk-clear behavior to the existing-configuration multivalue picker.

## Decisions

### Keep multiline addition separate from single-line entry

Use an icon-only action with a multiline-specific icon rather than visible text. The icon differs from the ordinary Add icon, and the localized “Add multiline value” tooltip and accessible name identify its purpose. In the predefined-options layout, place the action inside the picker popover beside the single-line custom-value input/Add control. In the free-entry layout, place it beside the inline single-line entry control. The action opens a dialog with one textarea. Add appends the complete string as one array member and closes the dialog; Cancel discards the draft. Keep the single-value multiline editor and its edit action unchanged.

An inline textarea was considered, but it would add a tall control to both compact multivalue layouts and compete with the possible-value search input. A separate dialog keeps the existing single-line add/search interactions compact and consistent.

### Edit multiline values only in free-entry mode

In the free-entry layout, show an edit action beside each existing member that contains line breaks. The edit dialog starts with that member's complete string; confirming replaces only the member at that array position, while Cancel leaves the array unchanged. Keep single-line members editable only through the existing single-line entry flow, and retain each tag's individual removal action.

In the predefined-options layout, keep the searchable possible-value popover and its single-line custom-value input intact. Do not expose edit actions for selected members; a multiline value added through the dialog is a selected custom value, and the predefined options remain available.

Preserve the current exact-string duplicate check and whitespace-only rejection when adding multiline members. Preserve complete text, including line breaks, when adding or editing a value.

### Retain bulk clearing and individual removal

Keep the clear-all action in the predefined-options picker for efficiently resetting the selected values without removing the available possible-value options. Keep checkbox toggling for predefined and selected custom options, and keep each free-entry tag's individual remove control. Provide localized tooltips and accessible names for icon-only multiline-add actions and translated accessible names for edit actions.

## Risks / Trade-offs

- [Predefined-option members cannot be corrected in place] -> Keep this mode's values non-editable as specified; users can deselect a custom member and add a corrected value.
- [A dialog adds an extra step compared with inline entry] -> Keep the dialog limited to one textarea and explicit Add/Cancel actions; leave single-line entry inline.
- [Bulk clear can be triggered unintentionally] -> Keep the action clearly labeled and grouped with the selection controls; individual deselection and removal remain available.

## Migration Plan

No data migration is required. The API continues to receive the same array of strings; the single-value editing dialog remains unchanged.
