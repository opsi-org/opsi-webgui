# Proposal

## Why

The Quick Panel's group tree uses a different horizontal indentation rhythm than the Groups editor. Aligning the per-level spacing makes nested groups easier to scan and keeps the hierarchy visually consistent across both views.

## What Changes

- Use a 16 px indentation increment per hierarchy level in the Quick Panel's client and product group trees and the Groups editor, with a fixed additional 4 px row inset only in the Quick Panel.
- Set the first actual Quick Panel group row to 20 px of indentation (16 px hierarchy indentation plus the 4 px row inset) and the first actual Groups editor group row to 16 px; keep section and root headings in their current positions.
- Preserve the existing group-section header, row controls, selection behavior, and tree connectors except where needed to keep connectors aligned with the adjusted rows.

## Capabilities

### New Capabilities
- `ui/group-tree-indentation`: Defines consistent per-level horizontal indentation for group hierarchies in the Quick Panel and Groups editor.

### Modified Capabilities

## Impact

- Affected UI: `frontend/app/components/quickpanel/GroupSelectionTree.vue` and `frontend/app/components/groups/ActionsTreeNode.vue`.
- Use the existing focused Quick Panel browser suite as a smoke check; no pixel-specific assertion is needed.
- No API, data model, or dependency changes.
