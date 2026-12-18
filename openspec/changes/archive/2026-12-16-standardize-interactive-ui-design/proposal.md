# Proposal

## Why

Form-design principles such as concise copy, clear grouping, accessible control names, and useful feedback are relevant beyond forms, but the existing form specification does not define their application to other interactive surfaces. A shared, role-based contract would make those surfaces consistent without maintaining a separate list of every popover, search, filter, or settings panel.

## What Changes

- Define shared content and interaction principles for user-facing interactive surfaces, independent of their component or page.
- Establish a visual hierarchy in which a surface title is bold and subordinate titles or subtitles are semibold.
- Apply sentence case and full-contrast utility typography to the specifically standardized popover titles, settings labels, and Quick Panel section headings.
- Eliminate placeholder attributes and text across interactive surfaces. Controls that enter or change values use persistent visible labels; search and filter utilities use persistent accessible names without requiring visible labels, regardless of their location.
- Apply relevant form-design principles (such as single-column vertical flow and visible labels above value-setting controls) while retaining form-only requirements, such as required/optional markers, in the form specification.
- Preserve the distinct action semantics and behaviors already governed by existing UI specifications.
- Leave global heading, general form-label, and table-header capitalization rules unchanged; standardizing those is a separate follow-up.

## Capabilities

### New Capabilities

- `ui/interactive-surface-design`: Shared content hierarchy, clarity, accessibility, and feedback requirements for interactive UI surfaces.

### Modified Capabilities

None.

## Impact

The change affects shared frontend presentation and interaction patterns, especially reusable popovers, search/filter controls, and settings panels. Likely implementation touchpoints include shared heading/popover components and their focused tests. No API or persisted-data changes are expected. Existing form-specific requirements in `ui/form-design` and action semantics in `ui/button-actions` remain in force.
