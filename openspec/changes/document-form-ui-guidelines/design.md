# Design

## Context

Form behavior is spread across reusable frontend components and page-specific dialogs. See proposal.md for motivation and specs/ui/form-design/spec.md for the externally observable requirements.

## Goals / Non-Goals

**Goals:**

- Establish and apply a shared form presentation and interaction baseline.
- Keep the scope limited to input forms; search and filter fields are outside this change.
- Make placeholders unnecessary by requiring persistent labels and visible helper text where additional guidance is needed.

**Non-Goals:**

- Defining separate standards for search or filter fields.
- Replacing the existing button specification or introducing a new form component library.

## Decisions

### Enforce semantics at shared form components

Future migrations should prefer the existing CoreAppInput and CoreAppTextarea wrappers and add visible label/helper structure around them. This keeps accessible names and keyboard behavior centralized while allowing page-specific layout.

Alternative: Add placeholder-removal rules only to individual forms. This was rejected because it would leave inconsistent component behavior and require repeated fixes.

### Use visible labels, not placeholder text

Labels must remain visible while the field is empty, focused, or filled. Helper text should remain visible when format or required context would otherwise be unclear.

Alternative: Use placeholder text together with accessible names. This was rejected because placeholders disappear during entry and can reduce readability and accessibility.

### Keep the layout rule pragmatic

Use a one-column structure for primary create and edit flows. Compact two-column or table-like layouts may remain where they provide a clear technical or data-management benefit.

Alternative: Require every form to be strictly one-column. This was rejected because technical forms, narrow viewport layouts, and existing data-heavy screens need context-specific layout decisions.

### Validate before submission and near the field

Form validation should identify the affected field and explain how to correct it inline. A submit action should remain unavailable while required state is invalid.

Alternative: Validate only at submission. This was rejected because it delays actionable feedback and disrupts progress.

## Risks / Trade-offs

- [Removing placeholders across many forms can require a broad UI migration] -> Complete the migration incrementally, starting with create/edit dialogs and shared form components.
- [Visible labels and helper text can increase vertical height] -> Preserve one-column flows, group related fields, and omit optional fields that do not support the task.
- [Strict inline validation may interrupt users on partial input] -> Validate only where constraints are known and show clear, reversible correction guidance.
- [Existing forms may temporarily remain inconsistent] -> Keep this change as a documented baseline and track future migrations through implementation tasks.

## Migration Plan

1. Audit reusable form components, configuration create/edit dialogs, and other application input forms.
2. Establish reusable visible-label and helper-text patterns and equivalent English, German, and French copy.
3. Replace placeholder-only labels with persistent visible labels, remove placeholders from input forms, and add helper text where needed.
4. Apply inline validation and success feedback consistently without changing search or filter behavior.
5. Add focused accessibility and interaction tests and verify desktop/mobile layout and keyboard focus.

The migration is reversible through normal component and locale changes.
