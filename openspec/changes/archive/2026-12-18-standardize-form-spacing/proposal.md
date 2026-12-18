# Proposal

## Why

Form spacing currently varies across the application: for example, the login and preferences forms use different field spacing from the client forms. A shared, measurable hierarchy will make related controls easier to scan without relying on incidental component padding.

## What Changes

- Define app-wide visible vertical spacing for form labels and controls, adjacent fields, and distinct groups: 4 px, 12 px, and 16 px respectively.
- Apply the hierarchy to forms and multi-control settings surfaces throughout the application, including login, client creation and cloning, process and quick actions, and preferences.
- Account for existing wrapper padding, helper text, errors, conditional content, and compact or mobile layouts when measuring spacing.
- Preserve existing form behavior, accessibility, translations, and button styling. Do not prescribe horizontal spacing or a general redesign.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ui/form-design`: Specify measurable vertical spacing for fields and groups on forms and settings surfaces.

## Impact

- Frontend shared form-field styling and individual forms or settings surfaces, including existing locally adjusted client and action forms.
- Browser-based layout and interaction tests for representative forms, validation states, viewport sizes, and translations.
- No backend, API, or dependency changes are expected.
