# Tasks

## 1. Make shared interactive wrappers explicit

- [x] 1.1 Remove hover-open behavior from the shared interactive popover and select-menu wrappers; verify closed overlays stay closed on pointer entry and open from click and keyboard activation.
- [x] 1.2 Add or update focused wrapper tests for pointer, click, keyboard, and tooltip behavior; verify informational tooltips still open on hover and keyboard-visible focus.

## 2. Migrate interactive surfaces

- [x] 2.1 Migrate hover-open call sites in data-table settings and filters, global search, client/product action menus and filters, client logs, language selection, config creation, terminal quick commands, and unsaved-change actions; convert the informational group drag-help popover to a tooltip. Verify no interactive surface opens from pointer hover alone.
- [x] 2.2 Update the relevant component end-to-end coverage for explicit activation and tooltip exceptions; verify with `pnpm --dir frontend test:e2e:actions` and the affected data-table, client, and product Playwright specs.

## 3. Make the collapsed Admin flyout explicit

- [x] 3.1 Change the collapsed Admin trigger to open and close its flyout through click/tap or keyboard activation, keeping submenu navigation on its links; verify the trigger's expanded state and keyboard access.
- [x] 3.2 Update collapsed-navigation end-to-end tests to assert hover alone does not open the flyout and explicit activation does; verify the relevant permissions/navigation Playwright spec passes.
- [x] 3.3 Dismiss the collapsed Admin flyout on outside click/tap, Escape, or link selection without closing on interaction inside; verify with focused keyboard and pointer end-to-end coverage.

## 4. Keep Quick Panel item actions visible

- [x] 4.1 Keep the single per-item remove button visible without row hover; verify it remains directly operable on narrow/touch layouts and that row hover feedback is unchanged.
- [x] 4.2 Update Quick Panel end-to-end coverage to remove reliance on hover for item removal; verify the Quick Panel Playwright spec passes on desktop and mobile viewports.

## 5. Keep parameter copy and help controls discoverable

- [x] 5.1 Update `ParametersTreeForm.vue` and `AppPropertyFormItem.vue` so copy actions are directly visible when they are the only action, grouped behind a persistent trigger when there are multiple commands, and info triggers remain visible when descriptions are available; verify the controls remain visually clear in dense rows.
- [x] 5.2 Add or update parameter-form tests for copy without hovering and info-tooltip access by hover and keyboard focus; verify these behaviors on narrow layouts as well.

## 6. Run integration checks

- [x] 6.1 Run frontend type checking and the focused interaction, navigation, Quick Panel, and parameter end-to-end specs; verify all modified surfaces preserve keyboard access, mobile behavior, permissions, and translations.
