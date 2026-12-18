# Spec Delta

## ADDED Requirements

### Requirement: Headings and table column headers use natural capitalization

Headings and table column headers SHALL use natural, locale-appropriate capitalization rather than all-capital styling. Meaningful uppercase in localized text, such as abbreviations and product names, SHALL be preserved.

#### Scenario: View a heading or table column header

- **WHEN** a heading or table column header is displayed
- **THEN** its text uses natural capitalization for the active language rather than being transformed to all capitals for styling

#### Scenario: Display a meaningful uppercase term

- **WHEN** a heading or table column header contains an abbreviation or product name with intentional uppercase letters
- **THEN** those uppercase letters remain intact

## MODIFIED Requirements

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

### Requirement: Quick Panel section headings use utility styling

Quick Panel section headings SHALL be semibold, sentence case, and full-contrast.

#### Scenario: View Quick Panel sections

- **WHEN** the Quick Panel presents section headings
- **THEN** each section heading is semibold, sentence case, and full-contrast

## REMOVED Requirements

### Requirement: Global capitalization conventions remain out of scope

**Reason**: The heading and table-header capitalization convention is now defined explicitly.

**Migration**: Apply the new convention to headings and table column headers while leaving general form-label presentation unchanged.
