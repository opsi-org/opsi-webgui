# Spec Delta

## ADDED Requirements

### Requirement: Forms use consistent visible vertical spacing
Forms and multi-control settings surfaces throughout the application SHALL use visible vertical gaps of 4 CSS px between an above-control label and its control, 12 CSS px between adjacent fields within a group, and 16 CSS px between distinct groups.

#### Scenario: Inspect fields in one group
- **WHEN** adjacent fields in a group are displayed, including on the login form
- **THEN** each above-control label is 4 CSS px above its control
- **AND** the preceding field's last visible content is 12 CSS px above the next field's label or, if it has no separate above-control label, its control

#### Scenario: Inspect distinct groups
- **WHEN** distinct groups are displayed in a form or multi-control settings surface
- **THEN** the preceding group's last visible content is 16 CSS px above the next group's heading or, if it has no heading, its first field's label or control
- **AND** the separation remains clear without a decorative divider

#### Scenario: Show helper text or a validation error
- **WHEN** a field displays helper text or a validation error
- **THEN** that text remains visibly associated with the field
- **AND** the gap to the next field or group is measured from the bottom of the field's last visible content
- **AND** the error remains accessible and does not overlap another field

#### Scenario: Change viewport or visible fields
- **WHEN** a form is viewed at desktop or mobile width, or conditional fields are shown or hidden
- **THEN** the same visible spacing hierarchy applies to the remaining adjacent fields and groups
- **AND** labels, controls, feedback, and keyboard focus remain visible and usable

#### Scenario: Measure rendered gaps
- **WHEN** vertical spacing is measured at 100% browser zoom
- **THEN** the distances are measured between the rendered content boundaries in CSS pixels, including any intervening wrapper padding or margins
- **AND** checkbox or radio labels placed beside their controls are not subject to the above-control label gap
