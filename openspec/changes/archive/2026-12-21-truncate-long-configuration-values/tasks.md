# Tasks

## 1. Bound Configuration Selector Values

- [x] 1.1 Apply bounded previews, full-value tooltips, and aligned option rows/highlights to editable single-value, non-editable single-value, and predefined multivalue selectors, including their selected-value displays; preserve underlying values and verify all variants with focused E2E coverage for long values, tooltips, highlight width, and horizontal overflow.
- [x] 1.2 Investigate and fix long possible-value truncation in predefined multivalue selector options so it matches single-value selectors. Add focused regression coverage for visible truncation, full-value tooltips, and unchanged selection values; run the focused test.
- [x] 1.3 Constrain editable single-value and predefined multivalue menus to the available configuration control width. Extend focused E2E coverage to compare menu and control widths for all three selector variants and verify that the selected non-editable option's highlight fills its row; run the focused test.

## 2. Integration Verification

- [x] 2.1 Run the focused E2E tests for all configuration selector variants, frontend lint and formatting checks, and frontend typecheck.
- [x] 2.2 Extend focused E2E coverage for editable single-value, non-editable single-value, and predefined multivalue selectors: select previously unselected long values, save, and assert that the submitted values retain the complete strings rather than previews. Run the focused tests.
