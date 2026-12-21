# Spec Delta

## MODIFIED Requirements

### Requirement: Inline controls are neutral and accessible
Ordinary inline and row commands SHALL use neutral icons, transparent backgrounds, and subtle hover feedback; destructive commands SHALL use error red. Icon-only controls SHALL have stable dimensions, centered icons, tooltips, accessible names, and visible keyboard focus.

#### Scenario: Name a control from visible content
- **WHEN** a control or clickable card has visible content, including trigger text, selection counts, or selected option labels
- **THEN** its accessible name includes that content, resolving user-facing option labels rather than internal values
- **AND** expandable nodes expose aria-expanded

#### Scenario: Use a shared tooltip
- **WHEN** a shared tooltip, including a table tooltip, receives hover or focus
- **THEN** it defaults to opening on hover and browser-determined keyboard-visible focus, not mouse-driven focus restoration
- **AND** individual tooltips may override this default; programmatic focus is not categorically suppressed, so keyboard-driven dialog focus may open a tooltip
- **AND** accessible names and dialog focus management remain unchanged

#### Scenario: Discover informational help without hovering
- **WHEN** useful explanatory content is available only through an icon tooltip
- **THEN** its tooltip trigger remains visibly discoverable without pointer hover
- **AND** the tooltip content continues to open on hover or focus

#### Scenario: Leave a hover-opened action menu
- **GIVEN** an action menu is open
- **WHEN** a user clicks or moves keyboard focus outside it
- **THEN** the menu closes immediately without blocking result dialogs or notification actions

## ADDED Requirements

### Requirement: Interactive menus and popovers require explicit activation
Interactive menus, select menus, and popovers SHALL open through click, tap, or keyboard activation. Pointer hover alone SHALL NOT open them; informational tooltips and visual hover feedback remain available.

#### Scenario: Move the pointer over a closed interactive trigger
- **GIVEN** an interactive menu or popover is closed
- **WHEN** the pointer enters its trigger without activating it
- **THEN** the menu or popover remains closed

#### Scenario: Activate an interactive trigger
- **WHEN** a user clicks or taps an interactive trigger, or activates it with the keyboard
- **THEN** the associated menu or popover opens and remains operable by pointer, touch, and keyboard

#### Scenario: Dismiss an open interactive menu from outside
- **GIVEN** an interactive menu or flyout is open
- **WHEN** a user clicks or taps outside it or presses Escape
- **THEN** the menu or flyout closes; interactions within its content do not dismiss it

#### Scenario: Complete an item from an open menu
- **GIVEN** an interactive menu or flyout with command or navigation items is open
- **WHEN** a user activates an item
- **THEN** the item's action is performed and the menu or flyout closes

### Requirement: Action controls are discoverable without hover
Action controls SHALL remain visibly discoverable without pointer hover. A single action SHALL be available directly; multiple actions MAY be grouped behind a menu, but its trigger SHALL remain visible.

#### Scenario: Discover inline and row actions without hovering
- **WHEN** a user views an inline value or row with one or multiple actions
- **THEN** a single action is directly visible, or the menu trigger for multiple actions is visible and operable by click, tap, and keyboard
