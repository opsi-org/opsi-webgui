# Tasks

## 1. Shared field spacing and login

- [x] 1.1 Inventory app-wide forms and multi-control settings surfaces, including those without the shared form-field wrapper; record each surface and its semantic groups in the implementation handoff so migration completeness can be checked.
- [x] 1.2 Align shared field layout and the login form with the visible 4 px label gap and 12 px field gap, accounting for wrapper padding; verify the rendered hierarchy without adding duplicate Playwright measurements.
- [x] 1.3 Document the measurement boundaries and shared spacing convention in the relevant frontend guidance; verify the documented approach matches the rendered login form.

## 2. Client and action forms

- [x] 2.1 Align client creation and cloning forms, including deployment fields, groups, checkbox labels, and inline errors.
- [x] 2.2 Align process-action and quick-action forms with 4/12/16 px visible gaps while preserving their controls, group semantics, and scrolling.

## 3. Settings and remaining surfaces

- [x] 3.1 Align preferences and other multi-control settings surfaces, including panels and popovers.
- [x] 3.2 Migrate every remaining inventoried form or settings surface, including those with custom field markup; check each inventory entry against the spacing rules and preserve its existing interactions, access control, and translated labels.

## 4. Integration verification

- [x] 4.1 Run the existing focused browser tests and frontend lint for affected components.
- [x] 4.2 Verify representative forms remain usable in normal and compact layouts and preserve wrapping, scrolling, focus, and controls.

## Implementation inventory

- Login form: username and password field group; server status, credentials, and action areas are distinct groups.
- Client add and clone panels: identity fields, assignment fields and group selector, clone options, and conditional initial-agent setup.
- Product process-action modal: product, visibility, and client-selection fields.
- Product and client quick-action surfaces: conditions, request, scope, and action-specific controls.
- Preferences modal: language, appearance, and default-page fields; auto-refresh checkbox as a separate setting.
- Other custom form/settings surfaces: maintenance, terminal, hosts/configuration, groups, properties, and support/configuration surfaces remain migration candidates and must be checked against the shared rules.
