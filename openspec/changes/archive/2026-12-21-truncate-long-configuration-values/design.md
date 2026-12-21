# Design

## Context

See [proposal.md](proposal.md) for motivation and [global-configuration-management](specs/global-configuration-management/spec.md) for the behavior contract.

The shared configuration-value control has three predefined-value selector variants: editable single-value, non-editable single-value, and multivalue. Long single-line values can expand their option rows or selected-value displays. The existing `formatConfigValuePreview` helper already produces a normalized, bounded preview for multiline and long values. The shared `CoreAppSelectMenu` also serves unrelated app-wide menus and intentionally sizes its popup to fit item labels.

## Goals / Non-Goals

**Goals:**
- Use a consistent bounded preview for long values in all three configuration selector variants, including selected-value displays.
- Keep each full value available as tooltip text without changing the value passed to selection or copy actions.
- Constrain selector layouts so option-row backgrounds and highlights remain aligned without horizontal overflow.
- Keep generic app-wide menu sizing and unrelated controls unchanged.

**Non-Goals:**
- Change configuration values, selection behavior, or submitted API data.
- Change multiline value editing or the display of values in unrelated controls.

## Decisions

Use the existing configuration-value preview helper for visible labels in the editable single-value, non-editable single-value, and predefined multivalue selectors. Retain the original value as tooltip text and as the option value, so display formatting does not change selection, copy actions, or submitted data. Apply the preview to selected-value triggers and multivalue chips as well as dropdown options.

Constrain selector triggers, option text, and their flex parents with shrinkable minimum widths. Keep option rows at the available menu width so selected and hover backgrounds cover the same area regardless of label length. For the non-editable single-value selector, apply a configuration-local width override and preview labels rather than changing `CoreAppSelectMenu`'s global label-fitting behavior. The preview also bounds intrinsic text size; CSS ellipsis remains useful for values that still exceed the available width.

Expanding every row to the longest option was considered but rejected because one unusually long value could widen the entire popup. Changing the generic `CoreAppSelectMenu` behavior was also rejected because it is used by unrelated settings and filter menus. CSS-only truncation is insufficient by itself: flex items can retain their min-content width unless their parents and text items are allowed to shrink.

## Risks / Trade-offs

- [A tooltip may not be discoverable on touch-only devices] → Keep the full value in the control's accessible text and preserve the tooltip as the visual full-value affordance.
- [A fixed preview may hide a distinguishing suffix] → Show the complete value in the tooltip and preserve the full value for selection and copying.

## Migration Plan

No data or API migration is required. The change is limited to frontend display and regression coverage.
