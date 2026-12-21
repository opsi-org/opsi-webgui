# Spec Delta

## Purpose

Global configuration management presents possible values consistently in editable controls while preserving access to the full configured values.

## ADDED Requirements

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
