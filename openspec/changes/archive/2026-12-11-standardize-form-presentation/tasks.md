# Tasks

## 1. Shared field presentation

- [x] 1.1 Update `CoreAppFormField.vue` to display the translated optional marker only for optional fields, with no decorative required marker while preserving required and accessible state on controls; verify the rendered labels and required behavior in focused frontend tests.

## 2. Client host forms

- [x] 2.1 Update `AddForm.vue`, `CloneForm.vue`, and the rename form in `clients/QuickActionsDropdown.vue` to use a one-column field flow; remove obvious format helper text but retain useful guidance, and verify vertical field layout, labels, and helper text in focused client-form end-to-end tests.
- [x] 2.2 Require a non-empty domain in client creation, cloning, and renaming, preserve depot/source prefills, and add translated inline validation where needed; verify empty submissions are blocked and valid host IDs retain the expected hostname-plus-domain value in focused end-to-end tests.

## 3. Action dialog forms

- [x] 3.1 Update `ProcessActionsModal.vue` and `products/QuickActionsDropdown.vue` to stack form labels above controls in a single-column flow while preserving selection, preview, scope guidance, modal scrolling, and action behavior; add focused end-to-end coverage and verify the relevant action-dialog tests pass.
- [x] 3.2 Review the client quick-action dialogs for consistent required/optional markers and vertically stacked fields, retaining non-obvious deployment and action guidance; verify notification, deployment, and rename dialogs remain usable by keyboard and at narrow viewports in focused end-to-end tests.
