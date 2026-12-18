# multivalue-configuration-editing Specification

## Purpose

TBD: Update Purpose after archive.

## Requirements

### Requirement: Multiline members can be added through a dialog
The multivalue editor SHALL provide a visibly distinct, icon-only “Add multiline value” action with a localized tooltip and accessible name that opens a dialog for adding one multiline value, whether or not the configuration has predefined possible values. Its icon SHALL differ from the ordinary single-line Add icon.

#### Scenario: Add a multiline member with predefined possible values
- **WHEN** a user enters text containing line breaks in the add-value dialog and confirms the addition
- **THEN** the complete text is added as one distinct selected member
- **AND** the configured possible-value options remain available

#### Scenario: Add a multiline member without predefined possible values
- **WHEN** a user enters text containing line breaks in the add-value dialog and confirms the addition
- **THEN** the complete text is added as one distinct member

#### Scenario: Distinguish multiline addition from single-line addition
- **WHEN** the multivalue editor displays a single-line add control
- **THEN** the multiline-add action displays a distinct multiline icon without visible text and exposes the localized “Add multiline value” tooltip and accessible name
- **AND** it is placed beside the single-line add control

### Requirement: Existing multiline members can be edited in free-entry mode
The free-entry multivalue editor SHALL allow a user to edit the content of an existing multiline member without changing other members.

#### Scenario: Edit an existing free-entry multiline member
- **WHEN** a user activates the edit action beside an existing multiline member and confirms the edited text
- **THEN** the dialog starts with that member's complete text
- **AND** only that member is replaced by the edited text, preserving its embedded line breaks and all other members

#### Scenario: Cancel editing a free-entry multiline member
- **WHEN** a user changes text in the edit dialog and cancels
- **THEN** the existing member and all other members remain unchanged

### Requirement: Predefined possible-value members are not editable
The predefined-options multivalue editor SHALL NOT provide a way to change the content of an existing member.

#### Scenario: View existing predefined-option members
- **WHEN** a user views members in a multivalue configuration with predefined possible values
- **THEN** no edit action is provided for changing a member's content

### Requirement: Multivalue selection can be cleared individually or together
The existing-configuration multivalue editor SHALL allow individual values to be deselected or removed and SHALL provide a bulk clear-selection action. Clearing the selection SHALL NOT remove the configured possible-value options.

#### Scenario: Remove one selected member
- **WHEN** a user removes or deselects one selected member
- **THEN** only that member is removed and other selected members remain unchanged

#### Scenario: Clear all selected members
- **WHEN** a user activates the clear-all action in the predefined-options picker
- **THEN** all selected members are cleared
- **AND** the configured possible-value options remain available for selection
