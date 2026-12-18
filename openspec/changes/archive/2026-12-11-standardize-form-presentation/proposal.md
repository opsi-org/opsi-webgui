# Proposal

## Why

Form presentation is inconsistent across the application: host forms use side-by-side fields and obvious format hints, while settings use a simpler vertical layout. In addition, Domain is labeled optional and accepted empty in host creation, cloning, and renaming, although it must be required.

## What Changes

- Standardize form fields on a vertical flow with labels above controls, including forms in process-action and quick-action dialogs.
- Do not mark required fields with an asterisk; identify optional fields with a translated optional marker.
- Make Domain required wherever a host name is entered, including creation, cloning, and renaming.
- Remove helper descriptions that state obvious formats or repeat the label; retain guidance needed to explain non-obvious requirements.
- Keep related fields in a single vertical column.
- Use the settings form as the visual reference for the stacked field presentation.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ui/form-design`: Specify required/optional marking, concise helper text, vertical field flow, and consistent application to action forms.

## Impact

- Frontend forms for client creation, cloning, and quick actions, plus product process-action and quick-action dialogs.
- Validation and translated labels for the required Domain field.
- Focused frontend tests for field layout and required-domain behavior.
