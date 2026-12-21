# Design

## Context

See proposal.md for motivation and specs/ui/button-actions/spec.md for the required behavior. Interactive surfaces currently use several hover-enabled wrappers and call-site flags. The shared tooltip is a separate component and already supports hover and keyboard-visible focus. In the collapsed sidebar, the Admin icon is currently a link to the first submenu destination while pointer hover or focus opens the flyout; the click-opened flyout has no outside-click dismissal. Quick Panel remove buttons and parameter copy/info controls are hidden until row hover or focus.

## Goals / Non-Goals

**Goals:**
- Make activation behavior consistent across menus and popovers for pointer, touch, and keyboard users.
- Keep informational tooltips and visual hover feedback intact.
- Keep the Admin flyout explicitly operable in the collapsed sidebar.
- Keep single row actions visible without hover.

**Non-Goals:**
- Redesign action colors, hover styling, table layouts, or tooltip content.
- Change what any action does, its permissions, or its translations.
- Introduce a new dependency or change backend behavior.

## Decisions

### Separate informational hover from interactive activation

Interactive popovers, select menus, and action menus use normal explicit trigger activation. Remove opt-in hover-opening behavior from shared interactive wrappers and update their call sites, rather than adding another per-control policy. Keep the shared tooltip's hover and keyboard-focus behavior; migrate any informational-only use of the hover-popover wrapper to the tooltip pattern.

**Alternative considered:** Keep hover opening on desktop and add click support. This retains accidental openings and leaves behavior inconsistent between pointer and touch, so it does not meet the interaction contract.

### Treat the collapsed Admin flyout as a disclosure

Use an explicit trigger to open and close the Admin flyout. Its submenu links remain separate navigation actions. The sidebar's own collapse/expand control remains click/tap activated and is not part of this behavior change.

**Alternative considered:** Preserve hover as a desktop shortcut. The flyout contains interactive navigation links rather than supplementary information, and explicit activation gives the same intent model across input types.

### Keep row actions persistently discoverable

Keep single actions such as parameter-value copy and Quick Panel removal directly visible. If a row has multiple commands, retain a visible menu trigger instead of hiding its actions until hover. Keep an informational icon visible when it is the only access to useful explanatory content; the tooltip itself remains hover/focus-triggered. Hover may still highlight the row.

**Alternative considered:** Show the remove button only on hover and focus. This still makes the action less discoverable on touch and adds no value for a single action.

### Dismiss transient menus on outside interaction

Close open menus and flyouts when the user clicks or taps outside, presses Escape, or selects a menu item. Interaction within the menu must not dismiss it prematurely. Keep this behavior in the shared menu interaction pattern rather than adding an Admin-only exception.

**Alternative considered:** Close only when a submenu item is selected or the trigger is toggled. This leaves an overlay open after the user's attention has moved elsewhere.

## Risks / Trade-offs

- **Persistent controls add visual density** -> Show a single copy/removal action directly, keep necessary information icons visible, and group only multiple commands behind a stable, visible menu trigger.
- **Changing the collapsed Admin trigger changes its click result** -> Make opening the flyout explicit and keep destination navigation on its submenu links; preserve keyboard focus visibility and dismissal behavior.
- **Shared wrappers are used across many surfaces** -> Migrate each interactive call site and add focused tests for no hover-open, explicit activation, tooltip exceptions, and touch/keyboard access.

## Migration Plan

Update the shared wrappers and affected call sites, then add outside-interaction dismissal for the collapsed Admin flyout. Make parameter copy controls and the associated informational triggers discoverable without hover. Add or adjust component and end-to-end coverage. No persisted data or backend migration is required. Rollback consists of reverting the frontend interaction changes and their tests.
