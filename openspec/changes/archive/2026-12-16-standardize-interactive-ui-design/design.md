# Design

## Context

See [proposal.md](proposal.md) for motivation and [interactive-surface-design](specs/ui/interactive-surface-design/spec.md) for the behavior contract.

The frontend already has shared components for popover headings and section headings. Both currently use semibold text, while the form and action specifications separately define form-specific behavior and action semantics. Search and filter inputs currently use placeholders in compact layouts; these must be replaced with persistent accessible names, without requiring visible labels that consume space.

## Goals / Non-Goals

**Goals:**

- Apply heading weight by semantic role through shared presentation components rather than by enumerating individual pages.
- Replace placeholders on interactive surfaces with persistent accessible names. Use visible labels for controls that enter or change values; search and filter utilities do not require visible labels.
- Keep the new cross-surface rules complementary to the existing form and button-action specifications.
- Preserve current interaction timing, persistence, localization, and responsive behavior.

**Non-Goals:**

- Change the behavior or persistence scope of table settings, searches, filters, or global preferences.
- Change popover trigger interaction from hover to click (tracked as a separate, dedicated interaction enhancement).
- Standardize capitalization globally across headings, general form labels, and table column headers; preserve existing casing except for explicitly standardized popover titles, settings labels, and Quick Panel section headings.
- Redefine action colors, toggle states, or table-selection behavior already specified by `ui/button-actions`.

## Decisions

### Apply visual hierarchy by semantic role

Use semantic roles to apply the shared hierarchy: primary surface titles are bold; subordinate section titles, action dialog subtitles/descriptions, and interactive table column headers are semibold. Preserve existing heading level, casing, color, size, spacing, and layout by default. Shared popover titles are an explicit exception: they use bold, sentence-case text with full contrast.

An alternative was to style each popover or settings page separately. This was rejected because equivalent headings would drift and new surfaces would need bespoke rules.

### Keep utility-control typography compact and readable

Visible labels for value-setting controls within standardized settings utilities use sentence-case UI typography with full contrast rather than muted text. Field labels are medium weight and section headings are semibold. Quick Panel section headings are semibold and use sentence case with full contrast. These local treatments do not change global casing rules for headings, general form labels, or table headers.

### Generalize only principles that fit interactive surfaces

Carry over concise copy, relevant content, logical grouping, single-column vertical flow (top-to-bottom reading with visible labels above controls that enter or change values), persistent accessible names, and context-appropriate feedback. Search and filter inputs used to narrow a list, table, or selection are utility controls: they require a persistent accessible name but not a visible label, regardless of component or location. Generalize the existing no-placeholder rule to all interactive surfaces. Keep form-specific rules such as required/optional markers, submission gating, and form success behavior in `ui/form-design`; do not reinterpret them as universal rules.

An alternative was to broaden the existing form specification to cover all UI. This was rejected because its form-specific requirements would become ambiguous outside forms.

### Preserve shared action and preference contracts

Use `ui/button-actions` for action appearance, toggle state, and shared popover behavior, and `global-preferences` for preference persistence and dialog behavior. The new capability adds content hierarchy and clarity without changing those contracts.

Immediate settings changes remain immediate. Feedback is required only when the applied result is not otherwise apparent; the design does not introduce a generic save or confirmation step.

### Use persistent labels instead of placeholders

Remove placeholder attributes and placeholder text from inputs on interactive surfaces. Controls that enter or change values on multi-control settings surfaces and forms provide persistent visible translated labels. Search and filter inputs used to narrow a list, table, or selection provide a persistent accessible name (via `aria-label` or `aria-labelledby`) without requiring a visible label, regardless of whether they appear in a toolbar, header, popover, form, or selection surface.

## Risks / Trade-offs

- **A shared heading component may serve more than one semantic role** → Audit its uses and apply weight according to role, not component name alone.
- **Bold titles may alter the established visual balance of compact popovers** → Change weight only except for the explicitly standardized popover titles; preserve existing sizing and spacing, then visually verify representative surfaces.
- **Visible labels may consume space or duplicate context for utility search fields** → Give search and filter inputs persistent accessible names and reserve visible labels for controls that enter or change values.
- **General rules could be read as replacing form-specific requirements** → Keep `ui/form-design` explicit and state the boundary in the new capability.

## Migration Plan

Update shared presentation components and replace placeholder attributes and text with persistent accessible names, using visible labels for value-entry controls. Verify table settings, advanced filters, and global search as representative interactive surfaces. No data migration is required. Rollback consists of reverting the presentation and labeling changes; no stored preferences or APIs change.
