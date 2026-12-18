# interactive-surface-design Specification

## Purpose

Defines shared content hierarchy, clarity, accessibility, and feedback rules for interactive user-interface surfaces, regardless of the component or page that presents them.

## Requirements

### Requirement: Interactive surface headings follow a shared hierarchy

Interactive surfaces SHALL style their primary title in bold and subordinate titles or subtitles in semibold. Modal dialogs and popovers SHALL present exactly one primary surface title. Applicability SHALL follow the semantic role of the text, not a closed list of pages or component names. Existing color conventions SHALL be preserved unless a requirement below explicitly changes them.

#### Scenario: Read headings on an interactive surface

- **WHEN** an interactive surface presents a primary title and subordinate title or subtitle
- **THEN** the primary title is bold
- **AND** subordinate titles, subtitles, internal section headings, and interactive table column headers are semibold
- **AND** the same hierarchy applies across dialogs, quick actions, settings popovers, and data tables

### Requirement: Shared popover titles use clear utility styling

Titles rendered by the shared hover-popover component SHALL be bold, sentence case, and full-contrast.

#### Scenario: Open a titled popover

- **WHEN** a titled popover is opened
- **THEN** its primary title is bold, sentence case, and full-contrast

### Requirement: Interactive surfaces follow a clear vertical structure

Multi-control settings surfaces, dialogs, and popovers SHALL use a one-column, top-to-bottom flow, grouping related controls and information and omitting unrelated or avoidable options. Controls that enter or change values SHALL have persistent visible labels above them. Search and filter inputs used to narrow a list, table, or selection SHALL have a persistent accessible name but do not require a visible label, regardless of location.

#### Scenario: Use a settings or configuration surface

- **WHEN** an interactive settings, dialog, or popover surface presents controls and supporting information
- **THEN** controls follow a one-column vertical reading direction from top to bottom
- **AND** controls that enter or change values have visible labels positioned above them in sentence case with high contrast
- **AND** search and filter inputs used to narrow a list, table, or selection have a persistent accessible name without requiring a visible label
- **AND** visible field labels use medium weight, sentence case, readable utility typography, and full contrast; general form-label typography is unchanged
- **AND** section headings use semibold weight, while bold is reserved for the primary surface title
- **AND** related controls and information are grouped together

### Requirement: Headings and table column headers use natural capitalization

Headings and table column headers SHALL use natural, locale-appropriate capitalization rather than all-capital styling. Meaningful uppercase in localized text, such as abbreviations and product names, SHALL be preserved.

#### Scenario: View a heading or table column header

- **WHEN** a heading or table column header is displayed
- **THEN** its text uses natural capitalization for the active language rather than being transformed to all capitals for styling

#### Scenario: Display a meaningful uppercase term

- **WHEN** a heading or table column header contains an abbreviation or product name with intentional uppercase letters
- **THEN** those uppercase letters remain intact

### Requirement: Quick Panel section headings use utility styling

Quick Panel section headings SHALL be semibold, sentence case, and full-contrast. When the panel's sections are individually headed, it SHALL NOT display a redundant overall title.

#### Scenario: View Quick Panel sections

- **WHEN** the Quick Panel presents section headings
- **THEN** each section heading is semibold, sentence case, and full-contrast
- **AND** no redundant overall panel title is displayed

### Requirement: Quick Panel toggle and dismissal remain clear

The Quick Panel SHALL use a localized top-bar toggle whose accessible name indicates that the panel can be shown or hidden. The toggle's expanded state SHALL reflect panel visibility. Desktop side-panel mode SHALL NOT require a separate in-panel close control; full-screen mobile mode SHALL provide a visible in-panel close control.

#### Scenario: Toggle the Quick Panel

- **WHEN** the user activates the top-bar toggle
- **THEN** the Quick Panel visibility changes
- **AND** the toggle's accessible name indicates that the panel can be shown or hidden
- **AND** the toggle's expanded state reflects the new visibility

#### Scenario: Close the desktop side panel with the toggle

- **GIVEN** the Quick Panel is open in desktop side-panel mode
- **WHEN** the user activates the top-bar toggle
- **THEN** the panel closes without a separate in-panel close control

#### Scenario: Close the full-screen mobile panel

- **WHEN** the Quick Panel is open in full-screen mobile mode
- **THEN** a visible close control is available inside the panel

### Requirement: Interactive controls remain identifiable

Input controls on interactive surfaces SHALL have clear, persistent, and accessible names. Controls used to enter or change values on multi-control settings surfaces and forms SHALL have persistent visible labels. Search and filter inputs used to narrow a list, table, or selection SHALL have a persistent accessible name and SHALL NOT require a visible label, regardless of their component or location. Interactive surfaces SHALL NOT use placeholder attributes or placeholder text.

#### Scenario: Enter text on an interactive surface

- **WHEN** a user opens or edits an input control on an interactive surface
- **THEN** its accessible name remains available before and after text entry
- **AND** controls that enter or change values on setting surfaces provide persistent visible labels
- **AND** search and filter controls used to narrow a list, table, or selection have a persistent accessible name without requiring a visible label
- **AND** no placeholder attribute or placeholder text is used

### Requirement: Interactive surface copy is concise and actionable

Visible labels, headings, and supporting text SHALL use translated, concise, actionable language and SHALL avoid repeating information already conveyed by a nearby label or control.

#### Scenario: Understand a control and its supporting text

- **WHEN** a user reads a control label or supporting text
- **THEN** the text explains the control or a non-obvious constraint without unnecessary repetition
- **AND** the wording is available through the application's supported translations

### Requirement: Interactive surfaces provide context-appropriate feedback

Interactive surfaces SHALL communicate actionable errors near the affected control and provide clear feedback for completed actions or applied changes when the result is not otherwise apparent.

#### Scenario: Correct an invalid value or apply a setting

- **WHEN** an entered value is invalid or a user applies a change
- **THEN** an error identifies the affected control and explains how to correct it
- **AND** completion or applied-state feedback is visible when needed to understand the result
