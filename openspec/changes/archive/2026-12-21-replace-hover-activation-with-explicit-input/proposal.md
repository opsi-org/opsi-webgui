# Proposal

## Why

Interactive settings and action panels currently open when a pointer passes over their triggers, which can create accidental overlays and makes hover an unreliable primary interaction on touch devices. Requiring explicit activation makes controls predictable while retaining hover for visual feedback and informational tooltips.

## What Changes

- Open interactive popovers, select menus, and action menus through click/tap or keyboard activation rather than pointer hover.
- Make interactive menu and flyout triggers explicitly activatable; the trigger opens its associated surface, while navigation occurs through its links.
- Dismiss transient menus on outside click/tap, Escape, or item selection.
- Keep hover styling and hover/focus tooltips for informational content.
- Keep actions discoverable without hover, including parameter copy controls; show a single action directly and keep a grouped-action menu trigger visible.
- Keep informational tooltip triggers visible when they are the only way to discover explanatory content.
- Preserve keyboard access, mobile behavior, permissions, translations, and existing action availability.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ui/button-actions`: Define explicit activation for interactive menus and popovers, preserve informational tooltip and visual hover behavior, and require persistent discoverability of row actions.

## Impact

- Shared frontend interaction wrappers: `AppHoverPopover`, `AppPopover`, and `AppSelectMenu`.
- Frontend call sites including data-table settings and filters, global search, action menus, select menus, language selection, terminal quick commands, unsaved-change actions, and the collapsed sidebar's Admin flyout.
- Hover-revealed actions in the Quick Panel selection overview and parameter controls in `ParametersTreeForm.vue` and `AppPropertyFormItem.vue`.
- Related frontend interaction and accessibility tests; no API or dependency changes expected.
