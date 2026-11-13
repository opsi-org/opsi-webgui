# Spec Delta

## Purpose

Define how Bool and Unicode configuration values, possible values, and defaults are created and edited while preserving the complete content of Unicode values.

## ADDED Requirements

### Requirement: Bool configurations are single-valued
The configuration creation form SHALL NOT offer multivalue selection for Bool configurations and SHALL create them as single-valued with the selected boolean default.

#### Scenario: Create a Bool configuration
- **WHEN** a user selects the Bool configuration type
- **THEN** the form does not offer multivalue selection and creates a single-valued configuration with the selected true or false default

### Requirement: Unicode defaults are selected from possible values
The form SHALL let users enter each Unicode possible value once and mark defaults from that list. A single-valued configuration SHALL allow at most one default, while a multivalue configuration MAY have multiple defaults; neither mode requires a default.

#### Scenario: Choose a single default
- **WHEN** a user creates a single-valued Unicode configuration and marks a possible value as its default
- **THEN** that value is included in the defaults and no other value is marked as a default

#### Scenario: Choose multiple defaults
- **WHEN** a user creates a multivalue Unicode configuration and marks several possible values as defaults
- **THEN** each marked value is included in the defaults

#### Scenario: Create without a default
- **WHEN** a user creates a Unicode configuration without marking any possible values as defaults
- **THEN** the configuration is created with no default values

### Requirement: Unicode default selection is understandable
The Unicode value-entry section SHALL be titled "Values" and show a translated default-selection hint without a separate "Default" heading. The hint SHALL remain visible when the list is empty.

#### Scenario: Understand default selection
- **WHEN** a user views the Unicode values list
- **THEN** the translated hint, without a separate "Default" heading, makes clear that the radio or checkbox selects a default value

#### Scenario: Understand default selection before adding values
- **WHEN** a user opens the Unicode values section before adding any values
- **THEN** the translated default-selection hint is visible even though the list is empty

### Requirement: Unicode value list is compact and accessible
The values SHALL appear in a vertically scrollable region when needed. Each remove control SHALL be aligned at the far right of its row in both single- and multivalue modes, and row text and controls SHALL be vertically centered. The list and its controls SHALL remain keyboard accessible.

#### Scenario: Manage a long values list
- **WHEN** the values list exceeds its available vertical space
- **THEN** the values region scrolls without expanding the dialog to fit the entire list
- **AND** each value's remove control remains aligned at the far right of its row in either cardinality mode
- **AND** the row's text, radio or checkbox, and remove control are vertically centered
- **AND** the list and its controls remain operable by keyboard

### Requirement: Multiline value previews remain compact
Multiline value content in the creation list SHALL be constrained to its own keyboard-scrollable region so it does not make the row excessively tall.

#### Scenario: Read a multiline value in the values list
- **WHEN** a value contains multiple lines
- **THEN** its displayed content is constrained to a keyboard-scrollable region within the row
- **AND** the row remains compact with its text and controls vertically centered

#### Scenario: Use available width for a single-value preview
- **WHEN** a multiline value is displayed in single-value mode
- **THEN** its scrollable text viewport expands to use the available row width between the radio selector and remove control
- **AND** the value row remains within the dialog width

### Requirement: Creation-form multivalue defaults can be cleared together
The Unicode creation form SHALL provide a translated, accessible clear-all action in multivalue mode when at least one default is selected. Invoking it SHALL clear all selected defaults without removing or changing possible values or changing the selected multivalue mode.

#### Scenario: Clear all creation-form defaults
- **WHEN** a user invokes the clear-all action in the Unicode creation form's multivalue mode
- **THEN** no possible values are removed or changed
- **AND** multivalue mode remains enabled
- **AND** no defaults remain selected
- **AND** if the form is submitted, the request contains no default values

### Requirement: Existing multivalue selections can be cleared together
The existing-configuration multivalue picker SHALL provide an accessible clear-selection action when one or more values are selected. Invoking it SHALL clear all selected values, including manually added values, without changing the configured possible-values options.

#### Scenario: Clear all selected multivalue entries
- **WHEN** a user invokes the clear-selection action in the existing-configuration multivalue picker
- **THEN** the selected value list becomes empty
- **AND** configured possible values remain available for selection

### Requirement: Switching to single-value mode preserves default intent
When a Unicode configuration changes from multivalue to single-value mode while multiple defaults are marked, the form SHALL require the user to resolve the selection before creation and SHALL NOT silently discard defaults.

#### Scenario: Resolve multiple defaults before creating a single-valued configuration
- **WHEN** a user tries to switch a Unicode configuration to single-value mode while multiple defaults are marked
- **THEN** the form keeps multivalue mode active and explains that the user must deselect defaults until at most one remains before switching
- **AND** the form does not silently remove any marked default

### Requirement: Unicode values preserve embedded newlines
The form and configuration value editor SHALL preserve newlines within each Unicode value, including when a configuration contains multiple values.

#### Scenario: Add a multiline possible value
- **WHEN** a user enters and adds a Unicode possible value containing line breaks
- **THEN** the complete value, including its line breaks, is retained as one possible value

#### Scenario: Edit multiline values in a multivalue configuration
- **WHEN** a user edits a multivalue configuration containing one or more values with line breaks
- **THEN** each value remains a distinct item and its complete content is preserved when the edit is applied

### Requirement: Configuration feedback uses a consistent alert location
The create and edit configuration dialogs SHALL keep all active mode warnings, staged-change notices, and submission errors visible in a sticky alert area below the dialog header while form fields scroll behind it.

#### Scenario: Keep configuration feedback visible while scrolling
- **WHEN** a user scrolls the form while one or more alerts are active
- **THEN** all active alerts remain visible in the sticky area below the header
- **AND** the alert area remains legible above the scrolling fields
- **AND** keyboard users can focus and reach fields without them being obscured by the alert area
