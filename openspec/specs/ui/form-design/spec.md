# Form Design Specification

## Purpose

Defines concise, accessible form presentation and interaction rules for consistent application forms.

## Requirements

### Requirement: Forms ask only for necessary information
Forms SHALL keep the number of fields to the minimum needed for the task. Optional fields SHALL be identified by the translated optional marker. Required fields SHALL NOT carry a visual required marker, including an asterisk.

#### Scenario: Review an existing form
- **WHEN** a form is displayed
- **THEN** it contains no avoidable optional fields
- **AND** optional fields carry the translated optional marker
- **AND** required fields carry no visual required marker

### Requirement: Forms use a clear vertical structure
Forms, including forms in process-action and quick-action dialogs, SHALL group logically related fields, place visible labels above their controls, and use a one-column field flow.

#### Scenario: Inspect a desktop or mobile form
- **WHEN** fields and field groups are displayed
- **THEN** related fields are grouped together
- **AND** labels remain above their controls
- **AND** fields follow a one-column vertical reading direction

#### Scenario: Inspect an action form
- **WHEN** form fields are displayed in a process-action or quick-action dialog
- **THEN** fields follow the same one-column vertical flow and label placement as other application forms

### Requirement: Forms do not use placeholders
Every form control SHALL have a persistent, visible, and accessible label. Placeholder text SHALL NOT be used in input forms.

#### Scenario: Enter text in a form
- **WHEN** a user focuses or completes a form control
- **THEN** the control remains identified by a visible label
- **AND** no placeholder is shown as a substitute for that label

### Requirement: Form copy is concise and actionable
Labels and helper text SHALL use sentence case and explain the required action or non-obvious constraint without unnecessary words. Helper text SHALL NOT repeat a label or state an obvious data format. Button labels SHALL describe the action being performed.

#### Scenario: Understand and submit a form
- **WHEN** a user reads labels, helper text, or a submit button
- **THEN** the copy clearly describes the field or action
- **AND** helper text needed to avoid input uncertainty is visible next to the relevant field
- **AND** obvious format examples or explanations that repeat the label are omitted

### Requirement: Form errors appear close to the affected field
Validation SHALL communicate actionable errors inline where the affected field is being completed and SHALL keep existing submitted values visible.

#### Scenario: Enter invalid data
- **WHEN** a field fails validation
- **THEN** an understandable error explains how to correct the value
- **AND** the error remains associated with the affected field

### Requirement: Forms provide clear completion feedback
Forms SHALL disable a submission action while required validation is unresolved and SHALL show visible confirmation after a successful submission.

#### Scenario: Submit a valid form
- **WHEN** all required validation passes and the user submits
- **THEN** the submit action becomes available only for valid state
- **AND** the interface displays clear success feedback after submission

### Requirement: Client domain is required
Client creation, cloning, and renaming forms SHALL require a domain and SHALL reject submission when the domain is empty.

#### Scenario: Submit a host form without a domain
- **WHEN** a user submits a client creation, cloning, or renaming form with an empty domain
- **THEN** submission is blocked
- **AND** an actionable validation error is associated with the domain field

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
