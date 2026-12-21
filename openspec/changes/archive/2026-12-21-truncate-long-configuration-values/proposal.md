# Proposal

## Why

Long, single-line possible values can make configuration selectors inconsistent: option rows and highlights may expand beyond the control, while selected values can overwhelm the available space. Bounded previews across configuration-value selectors will keep their layout compact while tooltips retain access to full values.

## What Changes

- Show bounded single-line previews for long possible values in editable and non-editable single-value selectors, and in predefined multivalue selectors, including their selected-value displays.
- Keep each full possible value available through a tooltip without changing the underlying value or selection behavior.
- Keep option rows and selection highlights aligned within each configuration selector, including for long unbroken values.
- Add focused UI regression coverage across all three configuration-value selector variants, including selecting previously unselected long values and verifying their full values in the saved result.
- Leave unrelated app-wide menus and non-combobox value controls unchanged.

## Capabilities

### New Capabilities

- `global-configuration-management`: Keep long possible-value labels compact and consistently aligned across configuration-value selectors while preserving access to full values.

### Modified Capabilities

None.

## Impact

- Frontend: all possible-value selector variants in the shared configuration-value control and its existing preview formatting helper.
- Tests: focused frontend E2E coverage for editable single-value, non-editable single-value, and predefined multivalue selectors.
- No backend API or data representation changes.
