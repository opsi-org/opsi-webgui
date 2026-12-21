# Global Configuration Management Specification

## Purpose

Global configuration management lets administrators inspect and edit every server configuration definition and maintain its possible values and global defaults without changing host-specific configuration state.

## Requirements

### Requirement: Global Parameters includes definitions without values
The Global Parameters view SHALL display every server configuration definition, including definitions with no possible values and no default values.

#### Scenario: Display a definition without possible or default values
- **WHEN** a server configuration definition has no possible-value rows and no defaults
- **THEN** it remains visible in Global Parameters with an empty value state

#### Scenario: Keep a definition visible after removing its last possible value
- **WHEN** the last possible value is removed from a server configuration definition
- **THEN** the configuration definition remains visible in Global Parameters with no possible or default values

### Requirement: Possible values can be permanently removed
The Global Parameters view SHALL allow eligible possible values to be removed. The edit dialog SHALL stage possible-value changes until Save and SHALL gate value controls according to its editable selection.

#### Scenario: Do not offer possible-value removal controls when editing is disabled
- **WHEN** a configuration's editable setting is false
- **THEN** the inline Global Parameters view and edit dialog do not offer possible-value removal
- **AND** the edit dialog does not offer adding possible values
- **AND** existing possible values remain available for default selection
- **AND** a direct request to the standalone inline-removal API is rejected when the persisted configuration is not editable

#### Scenario: Allow possible-value removal for an editable configuration
- **WHEN** a configuration is editable and the user has server configuration write permission
- **THEN** the inline Global Parameters view offers a distinct removal action that requires confirmation
- **AND** the edit dialog offers a distinct removal action that stages the removal without opening a confirmation dialog
- **AND** the edit dialog allows adding possible values

#### Scenario: Stage multiple possible-value removals in the edit dialog
- **WHEN** a user removes multiple possible values while editing a configuration
- **THEN** each removal is staged in the form without a popup confirmation
- **AND** a persistent warning explains that the changes take effect when saved
- **AND** the saved configuration remains unchanged until the user saves

#### Scenario: Cancel staged possible-value removals
- **WHEN** a user cancels or closes the edit dialog after staging possible-value removals
- **THEN** the staged removals are discarded
- **AND** the persisted possible values and defaults remain unchanged

#### Scenario: Change editability while editing possible values
- **WHEN** a user changes the editable setting in the edit dialog
- **THEN** add and remove controls immediately reflect the current setting
- **AND** existing possible values remain available for default selection when editability is off
- **AND** staged additions or removals already made while editability was on remain staged for Save if editability is switched off

#### Scenario: Confirm inline removal of a possible value selected as a default
- **WHEN** a user confirms inline removal of a possible value that is selected as a global default
- **THEN** that value is removed from the global configuration's possible values and its default selection
- **AND** other possible values and defaults remain unchanged

#### Scenario: Confirm inline removal of a possible value that is not a default
- **WHEN** a user confirms inline removal of a possible value that is not selected as a global default
- **THEN** that value is removed from the global configuration's possible values
- **AND** other possible values and defaults remain unchanged

#### Scenario: Save staged possible-value removals
- **WHEN** a user saves an edited configuration after staging possible-value removals
- **THEN** the removals and related default cleanup are applied through `config_updateObjects`
- **AND** the edit dialog does not show a separate confirmation for each removed value
- **AND** staged removals are applied even if the user switched editability off after staging them

#### Scenario: Preserve host-specific values when a possible value is removed
- **WHEN** a user removes a possible value that is present in one or more host-specific configuration states
- **THEN** those host-specific values remain unchanged

### Requirement: Global configuration definitions can be edited
The system SHALL allow users with server configuration write permission to edit any global configuration definition, regardless of its current editable setting. The edit dialog SHALL reuse the configuration-creation form with existing values prefilled. The configuration ID SHALL remain fixed; description, type, multi-value mode, editable setting, possible values, and defaults SHALL be editable.

#### Scenario: Edit a configuration definition
- **WHEN** a user with server configuration write permission saves changes in the edit dialog
- **THEN** the existing configuration definition is updated with the submitted description, type, multi-value mode, editable setting, possible values, and defaults
- **AND** its configuration ID remains unchanged

#### Scenario: Edit a non-editable configuration definition
- **WHEN** a user with server configuration write permission opens a configuration whose editable setting is false
- **THEN** the edit action remains available and the dialog allows editing its definition, including changing the editable setting
- **AND** while the editable setting is false, existing possible values can be selected as defaults but cannot be added or removed

Changing type in the edit dialog SHALL require confirmation. Before applying the change, the dialog SHALL warn that all existing possible values will be cleared and type-specific values reset to the selected type's standard defaults.

Changing whether the configuration supports multiple values in the edit dialog SHALL require confirmation. The warning SHALL explain that existing host-specific values may be stale or inconsistent with the new mode. Changing the mode SHALL NOT silently rewrite host-specific values.

#### Scenario: Cancel changing the configuration type
- **WHEN** a user cancels confirmation after selecting a different configuration type
- **THEN** the original type, possible values, and defaults remain unchanged

#### Scenario: Confirm changing the configuration type
- **WHEN** a user confirms changing a configuration's type in the edit dialog
- **THEN** all existing possible values are cleared
- **AND** type-specific values are reset to the selected type's standard defaults
- **AND** the selected type's fields are initialized consistently with the configuration-creation form

#### Scenario: Reset values to Bool defaults
- **WHEN** a user confirms changing a configuration type to Bool
- **THEN** the Bool default is false
- **AND** Unicode possible values and multi-value mode are cleared

#### Scenario: Reset values to Unicode defaults
- **WHEN** a user confirms changing a configuration type to Unicode
- **THEN** possible and default values are empty
- **AND** multi-value mode is disabled

#### Scenario: Confirm changing multi-value mode
- **WHEN** a user selects or deselects multi-value mode while editing a configuration
- **THEN** the dialog warns that host-specific values may be stale or inconsistent with the new mode
- **AND** the mode change is applied only after confirmation
- **AND** host-specific values are not silently changed

#### Scenario: Cancel changing multi-value mode
- **WHEN** a user cancels confirmation after changing the multi-value selection
- **THEN** the original multi-value mode remains unchanged

### Requirement: Default selection does not require confirmation
Global defaults SHALL be represented only as a selection of possible values, not as independently removable values. The Global Parameters view SHALL apply selection changes without asking for confirmation.

#### Scenario: Change a global default
- **WHEN** a user selects or deselects a possible value as a global default
- **THEN** the selection changes without a confirmation dialog
- **AND** the possible value remains available in the configuration

### Requirement: Global configuration entries can be deleted
The Global Parameters tree SHALL allow confirmed deletion of any configuration entry. Its delete control SHALL be near the configuration ID, match the compact styling of adjacent copy and description controls, and use warning/destructive red styling. The edit control SHALL also be near the ID and match that compact styling.

#### Scenario: Show the delete control near the configuration ID
- **WHEN** a global configuration entry is displayed in the tree
- **THEN** its delete control appears near the configuration ID
- **AND** the delete and edit controls use the same compact styling as the copy and description controls
- **AND** the delete control has warning/destructive red styling

#### Scenario: Cancel deletion of a configuration entry
- **WHEN** a user cancels the confirmation to delete a global configuration entry
- **THEN** the configuration definition, possible values, defaults, and host-specific data remain unchanged

#### Scenario: Confirm deletion of a configuration entry
- **WHEN** a user confirms deletion of a global configuration entry
- **THEN** the configuration definition and its possible values and defaults are deleted
- **AND** host-specific data associated with the configuration is deleted
- **AND** the configuration entry is no longer displayed in Global Parameters

#### Scenario: Delete a definition without possible or default values
- **WHEN** a user confirms deletion of an existing definition with no possible or default values
- **THEN** the definition and any associated host-specific data are deleted successfully
- **AND** the operation does not treat the absence of possible/default value rows as proof that the definition does not exist

#### Scenario: Reject deletion of a genuinely absent definition
- **WHEN** a user requests deletion of a configuration ID for which no definition exists
- **THEN** the API reports that the definition does not exist without mutating other configurations

### Requirement: Global configuration mutations use configuration RPC methods
The WebGUI backend SHALL use supported opsi configuration RPC methods, rather than direct SQL mutations, for global configuration changes. It SHALL use `config_updateObjects` to update configuration definitions and possible values, and `config_deleteObjects` or `config_delete` to delete configurations.

#### Scenario: Update a global configuration through the configuration RPC
- **WHEN** a user updates a global configuration definition or removes a possible value
- **THEN** the backend applies that change through `config_updateObjects`
- **AND** it does not update or delete configuration entries through direct SQL queries

#### Scenario: Delete a global configuration through the configuration RPC
- **WHEN** a user confirms deletion of a global configuration entry
- **THEN** the backend deletes it through `config_deleteObjects` or `config_delete`
- **AND** it does not delete configuration entries through direct SQL queries

### Requirement: Global configuration mutations respect server configuration authorization
The system SHALL permit editing global configuration definitions, permanent removal of eligible global possible values, and deletion of global configuration entries only to users authorized to write server configuration, and SHALL reject unauthorized API requests without mutation.

#### Scenario: Remove a possible value without server write permission
- **WHEN** a user without server configuration write permission attempts to remove a global possible value
- **THEN** the WebGUI does not offer an enabled removal action
- **AND** a direct WebGUI API request is rejected without changing the configuration definition

#### Scenario: Delete a configuration entry without server write permission
- **WHEN** a user without server configuration write permission attempts to delete a global configuration entry
- **THEN** the WebGUI does not offer an enabled delete action
- **AND** a direct WebGUI API request is rejected without changing the configuration definition or its associated data

#### Scenario: Edit a configuration definition without server write permission
- **WHEN** a user without server configuration write permission attempts to edit a global configuration definition
- **THEN** the WebGUI does not offer an enabled edit action
- **AND** a direct WebGUI API request is rejected without changing the definition

### Requirement: Confirmation dialogs identify configurations and possible values safely
Confirmation and warning dialogs for global configuration changes SHALL surround any displayed configuration ID and possible value with quotation marks. A possible value SHALL NOT appear in the dialog title. When a possible value is multiline or too long for concise dialog text, the dialog SHALL show only a truncated, single-line preview of it, enclosed in quotation marks, rather than displaying the full value.

#### Scenario: Confirm removal of a multiline possible value
- **WHEN** a user is asked to confirm removal of a multiline possible value
- **THEN** the dialog title remains concise and does not contain the possible value
- **AND** the dialog identifies the configuration ID in quotation marks
- **AND** any displayed value is a quoted, truncated, single-line preview

#### Scenario: Quote identifiers and values in warnings
- **WHEN** a confirmation or warning dialog identifies a configuration ID or possible value
- **THEN** each displayed identifier and value is surrounded by quotation marks

### Requirement: Long possible values use compact previews
Configuration-value selectors SHALL display long possible values as bounded, single-line previews while keeping each full value available through a tooltip. The preview SHALL NOT replace or alter the underlying possible value.

#### Scenario: Display a long value in a single-value selector
- **WHEN** a long possible value appears in an editable or non-editable single-value selector
- **THEN** its option label and selected-value display use a bounded, single-line preview
- **AND** the full possible value is available through a tooltip
- **AND** selecting the option preserves the full possible value

#### Scenario: Display long values in a predefined multivalue selector
- **WHEN** long possible values appear in a predefined multivalue selector
- **THEN** their option labels and selected-value chips use bounded, single-line previews
- **AND** each full possible value is available through a tooltip
- **AND** selecting the options preserves the full possible values

### Requirement: Configuration selector options remain aligned for long values
Configuration-value selectors SHALL keep their option rows and selection highlights within a consistent menu width regardless of possible-value length. Long labels SHALL NOT cause horizontal overflow or expand the menu beyond the available configuration control width.

#### Scenario: Keep single-value selector options aligned
- **WHEN** a long possible value is shown or selected in an editable or non-editable single-value selector
- **THEN** the option rows share a consistent width within the menu
- **AND** the selection highlight fills its row without horizontal overflow

#### Scenario: Keep multivalue selector options aligned
- **WHEN** a long possible value is shown or selected in a predefined multivalue selector
- **THEN** the option rows share a consistent width within the menu
- **AND** the selection highlight fills its row without horizontal overflow
