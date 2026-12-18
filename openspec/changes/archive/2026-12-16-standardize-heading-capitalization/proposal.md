# Proposal

## Why

Headings and table column headers inconsistently appear in all capitals because of global and component-specific presentation rules. Natural, localized capitalization improves consistency and readability without changing the existing hierarchy of headings.

## What Changes

- Display headings and table column headers in natural, locale-appropriate capitalization rather than forcing all capitals for styling.
- Preserve meaningful uppercase such as abbreviations, product names, and other intentional language-specific forms.
- Replace the existing requirement to preserve legacy global capitalization, while retaining the existing heading weights and other established UI behavior.
- Keep general form-label presentation, unrelated typography, and hover-versus-click behavior outside this change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ui/interactive-surface-design`: Establish a consistent capitalization convention for headings and table column headers, replacing the existing legacy-casing restriction.

## Impact

Frontend heading and table-header styles, shared components, and localized heading copy may require changes. Existing form-label styling must be preserved where selectors are shared. There are no intended API, data, or interaction changes.
