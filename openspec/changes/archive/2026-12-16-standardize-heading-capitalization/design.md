# Design

## Context

See the proposal for motivation and the delta specification for the behavior contract. The frontend currently applies uppercase in `main.css` to `h1`-`h6`, `.font-heading`, and table headers, including descendants. A selector also combines table headers with form labels. Shared and individual components additionally use explicit `uppercase` classes.

## Goals / Non-Goals

**Goals:**

- Address both shared styles and component-level overrides, including headings that are not HTML heading elements.
- Preserve the translated text's intended casing and existing heading hierarchy.

**Non-Goals:**

- Redesign font families, weights, spacing, general form labels, or other UI copy.
- Change popover triggers or other interactions.

## Decisions

### Remove presentational uppercase at its sources

Adjust the global heading and table-header rules and the relevant explicit component classes. Separate shared selectors where necessary so general form labels retain their current presentation. Inspect descendants of table headers and semantic headings represented by non-heading elements, not just `h1`-`h6`.

Adding overriding rules to selected components was rejected: the global and component-specific rules would continue to affect other headings and make future behavior unpredictable.

### Preserve localization rather than recasing text at runtime

Render the intended localized text without uppercase or lowercase transformation. Correct localized heading or column-header copy only where it was authored in all capitals purely for styling, retaining legitimate abbreviations and names. Review English, German, and French; German nouns retain their grammatical capitalization.

Automatically converting strings to lowercase or sentence case was rejected because it can damage names, abbreviations, and language-specific capitalization.

### Verify representative rendering

Use focused existing UI tests for the changed capitalization of a shared heading and table header. Visually review representative pages in supported languages, meaningful uppercase terms, the existing hierarchy, and general form-label presentation. Avoid additional tests solely for unchanged behavior or for every heading.

## Risks / Trade-offs

- **Shared selectors affect form labels** -> Split selectors as needed and verify representative form labels retain their prior presentation.
- **Local uppercase classes or translations remain** -> Review both component styles and affected localized text, not just global CSS.
- **Existing bold hierarchy changes accidentally** -> Preserve unrelated font properties and check computed weights in representative surfaces.

## Migration Plan

Ship the presentation and any necessary translation changes together. No stored-data migration is needed. Roll back the change as a unit if presentation regressions occur.
