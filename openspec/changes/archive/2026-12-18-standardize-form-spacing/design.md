# Design

## Context

`CoreAppFormField` wraps Nuxt UI's `UFormField`; individual surfaces choose their own `space-y-*` classes. Form groups now use `space-y-3` for adjacent fields and `space-y-4` for distinct groups. Consequently a container gap is not necessarily the rendered gap between field contents. Existing form-design and interactive-surface requirements already govern labels, grouping, and accessible errors.

## Goals / Non-Goals

**Goals:**
- Make the distances in the form-design delta observable and testable, including wrapper padding.
- Apply the same hierarchy to existing and future forms and multi-control settings surfaces without changing their behavior.

**Non-Goals:**
- Redesign navigation, button semantics, controls, copy, colors, or horizontal spacing.
- Change API contracts or replace the existing form library.

## Decisions

### Measure content, not utility classes

Measure the vertical difference between rendered bounding rectangles: the label's bottom and control's top; the last visible label/control/helper/error in a field and the next field's first label/control; and the last visible content of a group and the next group's heading or first field. Wrapper padding and margins count toward the resulting distance. Use CSS pixels at 100% zoom with a small subpixel tolerance in browser tests. An inline checkbox/radio label belongs to its control, not a separate above-control label.

Alternative: standardize `space-y-*` classes alone. Rejected because the existing root padding and nested wrappers make the resulting gaps inconsistent.

### Shared conventions with explicit groups

Use the existing shared form field and frontend styling conventions to centralize the label-to-control gap where applicable. Standardize field and group containers with the simplest shared styling that fits the existing code, and migrate per-surface wrappers as needed. Group membership must follow the form's meaning, not DOM nesting alone. Keep 12 px between fields and 16 px between distinct groups even when wrappers have padding, and let validation or conditional content participate in normal flow.

Alternative: a global selector imposing spacing on every child. Rejected because alerts, action bars, inline options, and list items are not interchangeable form fields and a broad selector could break unrelated surfaces.

### Migrate and verify the full scope

Inventory forms and multi-control settings surfaces across pages, dialogs, panels, and popovers, including those not using `CoreAppFormField`. Apply the rules to the login, client creation and cloning, process and quick actions, preferences, and other inventoried surfaces. Preserve semantic grouping, form behavior, keyboard focus, translated content, and permissions; do not remove meaningful separators or controls solely to satisfy spacing.

Retain the existing focused Playwright and visual coverage for representative forms and interactions. Do not add per-component pixel-measurement suites for every migrated surface; existing rendered-layout checks and manual visual review cover desktop, narrow viewports, translations, themes, and compact layouts. Preserve keyboard behavior and long translated labels.

## Risks / Trade-offs

- [Dense or long translated content may wrap] → Measure rendered rectangles after layout, allow content height to grow, and test German, English, and French without overlap.
- [Shared styling can affect unrelated uses] → Scope layout rules to actual form and settings groups; inspect callers and verify representative surfaces before wider rollout.
- [Dynamic errors, hidden elements, or scroll containers can distort gaps] → Use visible content boundaries and test the relevant states and narrow viewport.
- [Exact visual distances can differ by fractional pixels] → Assert a tolerance of at most 1 CSS px around each target while using the agreed values as the design target.

## Migration Plan

Update the shared styling and migrate the inventoried surfaces together; verify the rendered output and existing interactions before release. If a regression appears, revert the affected implementation change using the normal release process; no data migration or backend rollback is required.
