# Group Tree Indentation Specification

## Purpose

Defines a consistent horizontal indentation rhythm for nested group hierarchies across the Quick Panel and Groups editor.

## Requirements

### Requirement: Group trees use a uniform 16 px indentation rhythm

The Quick Panel's client and product group trees and the Groups editor SHALL use a 16 px indentation increment per hierarchy level. Quick Panel rows SHALL have a fixed additional 4 px row inset; Groups editor rows SHALL have no additional row inset. Section and root headings SHALL retain their existing positions.

#### Scenario: Align first-level group rows

- **GIVEN** first-level groups are displayed in the Quick Panel's client and product trees and in the Groups editor
- **WHEN** the group rows are rendered
- **THEN** the first-level Quick Panel group row uses 20 px of total indentation (16 px hierarchy indentation plus the 4 px row inset)
- **AND** the first-level Groups editor group row uses 16 px of indentation
- **AND** only Quick Panel rows retain the 4 px additional inset
- **AND** the section and root headings remain in their existing positions

#### Scenario: Display nested groups consistently

- **GIVEN** a parent group and its nested subgroup are displayed in the Quick Panel and Groups editor
- **WHEN** both hierarchies are rendered
- **THEN** the subgroup row is indented 16 px farther than the parent row in each view

#### Scenario: Align client rows with their group-tree level

- **GIVEN** a group and its direct client rows are displayed in the Quick Panel
- **WHEN** the client rows are rendered beneath the group
- **THEN** each client row is indented by another 16 px beyond its parent group
