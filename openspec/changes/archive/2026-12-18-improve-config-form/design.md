# Design

## Context

See [proposal.md](proposal.md) for motivation and [configuration-values](specs/configuration-values/spec.md) for the behavior contract.

The create dialog currently keeps `possibleValues` and `defaultValues` in separate arrays and uses single-line inputs for both. The API already accepts these as arrays of strings. The multivalue property editor currently joins its items with newlines and splits on newlines when applying edits, which cannot represent an item containing a newline.

## Goals / Non-Goals

**Goals:**
- Keep the API request shape and persisted configuration representation unchanged.
- Make possible values the single source from which Unicode defaults are selected.
- Preserve each Unicode value, including embedded newlines, as one string through creation and editing.
- Keep type-specific controls clear and accessible.

**Non-Goals:**
- Change backend validation, configuration storage, or unrelated configuration editing behavior.
- Add multiline Bool values or allow Bool configurations to be multivalue.

## Decisions

### One Unicode value list with default selection

Use one list of entered Unicode values. Each list item has a default selector: single selection when multivalue is off and multiple selection when it is on. An explicit no-default choice is available in single-value mode; multivalue mode permits all selectors to be unchecked. On submit, derive the existing `possibleValues` and `defaultValues` arrays from that list. This avoids duplicate entry and retains the current API contract.

Keep values as entered rather than trimming their content; use a whitespace check only to reject an empty entry and exact-string comparison for duplicates. A textarea and an explicit Add action allow Enter to insert line breaks instead of submitting a value.

An alternative was to retain separate possible/default entry controls and synchronize them. That duplicates state and still allows defaults that are not valid possible values, contrary to the agreed subset behavior.

### Values-list presentation

Label the Unicode entry section "Values" because its entries serve as both possible values and candidates for defaults. Show a short translated hint explaining that selecting an entry marks it as a default, without a separate "Default" heading. Keep the hint visible even before the user adds values so the selection behavior is clear from the start.

Keep the entries as a responsive list rather than a table. Multiline content and narrow dialog layouts would make a table harder to scan and use. Bound the list's height and make its content vertically scrollable when it exceeds the available space. Constrain multiline value text to its own keyboard-scrollable viewport within the row so long entries do not dominate the dialog. Vertically center each row's text, default selector, and remove action; keep the remove action at the far right independent of whether the selector is a radio or checkbox. Preserve keyboard access and visible focus within both scrollable regions.

In single-value mode, make the multiline text viewport use the row's remaining horizontal space between the radio selector and remove action rather than sizing itself to the text.

### Type and cardinality transitions

Show the multivalue control only for Unicode. Selecting Bool forces the submitted multivalue value to false. If the user switches back to Unicode, start in single-value mode rather than restoring a hidden multivalue setting.

When switching off multivalue, retain the first selected default and deselect the others. In edit mode, apply this only after confirming the change to existing host-specific values. In single-value mode, provide an explicit no-default choice so a selected radio value can be cleared.

### Multiline value editing

Keep the existing single-value multiline editor. For multivalue configurations, replace the combined newline-delimited editing surface with a structured editor that presents one textarea per member, with controls to add or remove members. Use the same representation for configurations with or without possible values so an embedded newline is never treated as a member separator. Keep the possible-value selection UI for choosing allowed values; the structured editor edits the actual selected values.

The alternative of escaping or serializing members into one textarea was rejected: it adds a second syntax users must learn and risks changing valid value content. The API and backend already handle value lists as strings, so no migration or server contract change is needed.

Translate new labels and guidance in English, German, and French. Give each repeated textarea an accessible name that identifies its value entry, and retain keyboard access to add, edit, remove, and select defaults.

### Clearing existing multivalue selections

Add a translated, accessible action to the existing-configuration multivalue picker. Label it distinctly as deselecting all selected values, separate from clearing creation-form defaults or removing one value. It clears every currently selected value, including manually added values, but does not remove or alter the configured possible values. Make the action available when there is a selection to clear.

### Clearing creation-form multivalue defaults

In the Unicode creation form's multivalue mode, show a translated, accessible clear-all action when at least one default is selected. It clears all selected defaults while leaving the possible-values list and multivalue mode unchanged, allowing the configuration to be created without defaults. Keep this action distinct from the existing-configuration picker action above.

### Shared configuration alert placement

Render configuration-mode warnings, staged possible-value change information, and create/update submission errors in one shared alert stack immediately below the modal header and before the form fields. Keep alert text specific enough to identify its context; when multiple messages apply, stack them in the same area rather than placing some beside individual controls or at the end of the form. This keeps feedback in a predictable location in both create and edit modes.

### Persistent alert overlay during scrolling

Keep the shared alert stack sticky at the top of the card's scrollable body, immediately below the fixed modal header, with an opaque surface and stacking order above the fields. The form fields continue to scroll underneath the stack, and all active alerts remain displayed. Account for the stack's height when scrolling keyboard-focused fields so focus is not hidden behind the overlay. A separate non-scrolling alert shelf was considered, but it would permanently reduce the form's viewport rather than overlaying the content as requested.

## Risks / Trade-offs

- [Multiline entries are harder to scan in compact value lists] -> Show a first-line preview and provide a clear edit affordance while retaining the complete value as its accessible title.
- [Switching off multivalue removes additional defaults] -> Retain the first selected default and keep all possible values available.
- [Exact-string preservation changes the current trimming behavior for newly added values] -> Reject whitespace-only entries but preserve intentional leading, trailing, and embedded whitespace.
- [The sticky alert stack can cover a large part of the form on short viewports, especially when several alerts are active] -> Keep it compact and opaque, preserve keyboard access to fields underneath, and verify scrolling at small viewport heights.

## Migration Plan

No data migration is required. Existing API fields remain unchanged. The change is limited to the frontend; rollback restores the old entry and editing controls without changing stored values.
