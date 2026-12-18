# Tasks

## 1. Audit and Shared Standards

- [x] 1.1 Inventory input forms and identify placeholder-only labels, missing persistent labels, and fields without nearby helper text; verify the inventory covers create/edit dialogs and shared form components.
- [x] 1.2 Update reusable form components or add shared presentation helpers so persistent labels and helper text can be used consistently; verify focused component tests cover accessible names and visible labels.
- [x] 1.3 Define localized English, German, and French text patterns for labels, optional markers, and actionable validation messages; verify the same field concepts have equivalent translations.

## 2. Pilot Migration

- [x] 2.1 Migrate the configuration create/edit dialogs first; verify every input form control has a visible label and no placeholder is used.
- [x] 2.2 Add or refine nearby helper text for format-sensitive configuration fields and inline validation; verify invalid values identify the affected field and explain correction.
- [x] 2.3 Verify create/edit dialog layouts remain usable on desktop and mobile; verify a primary field flow is vertical and keyboard focus remains visible.

## 3. Consistent Application

- [x] 3.1 Migrate other application input forms to the shared label and helper-text patterns; verify migration work does not change search or filter field behavior.
- [x] 3.2 Replace placeholder-only identification in input forms with persistent visible labels; verify no placeholder attributes remain in form controls outside explicitly excluded search/filter components.
- [x] 3.3 Ensure submit actions are disabled while required validation is unresolved and successful submissions show visible confirmation; verify the behavior in focused interaction tests.

## 4. Verification

- [x] 4.1 Add or update focused unit and end-to-end tests for labels, placeholders, validation, submission state, and success feedback; verify the form-design specifications are covered by tests.
- [x] 4.2 Run the focused frontend test suite, lint, formatting checks, and strict OpenSpec validation; verify all tasks and artifacts remain complete and consistent.
