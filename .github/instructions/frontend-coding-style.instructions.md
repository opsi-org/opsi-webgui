---
description: 'Use when editing frontend code, UI components, button styles, action hierarchy, or frontend specifications.'
applyTo: 'frontend/**/*.{ts,js,vue,json,css,md,yml,yaml}'
---

# Frontend coding standards

- Format with Prettier using `frontend/.prettierrc`; lint with ESLint. Avoid other formatters.
- Prefer typed composables, stores, and props; reuse `frontend/app/components/core/` components.
- Preserve accessibility, including accessible names for icon-only controls and keyboard access to scrollable regions.
- For button styles, consult the [button specification](../../spec/ui/button-actions.md). Follow accepted decisions within their scope; proposals require approval before implementation. Ask before changing a decision or adding an exception.
- For forms and multi-control settings surfaces, follow the [form specification](../../openspec/specs/ui/form-design/spec.md). Use rendered-content boundaries: 4 px between an above-control label and control, 12 px between adjacent fields in a group, and 16 px between distinct groups. Use `gap-1`, `gap-3`, or `gap-4` / `space-y-1`, `space-y-3`, or `space-y-4` only after checking wrapper padding and margins. Measure within 1 CSS px in browser tests; do not add padding to `CoreAppFormField` to create the label gap.
