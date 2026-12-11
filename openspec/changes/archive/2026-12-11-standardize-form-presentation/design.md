# Design

## Context

See [proposal.md](proposal.md) for motivation and [ui/form-design](specs/ui/form-design/spec.md) for the behavior contract.

`CoreAppFormField` already renders labels vertically, and the settings modal uses stacked fields. Client creation and cloning put several fields in two-column grids, while process-action and product quick-action dialogs use bespoke row layouts. Client creation, cloning, and rename validation currently allow an empty domain; creation and cloning may prefill a domain from the selected depot or source client. The existing client creation end-to-end test already exercises the host ID composed from hostname and domain.

## Goals / Non-Goals

**Goals:**
- Apply one consistent, stacked field presentation to host forms and form controls in process-action and quick-action dialogs.
- Show an optional marker only for optional fields, without weakening required-field validation or accessibility semantics.
- Reject an empty domain in client creation, cloning, and rename flows while preserving existing domain prefills.
- Remove only helper copy that is redundant or states an obvious format.

**Non-Goals:**
- Redesign lists, tables, action result views, or non-form selection controls.
- Change client ID formats, backend validation, or API payload structure.
- Remove helper text that explains a non-obvious choice, prerequisite, or consequence.

## Decisions

### Reuse the shared form-field wrapper

Use `CoreAppFormField` as the common label-and-control structure rather than adding a second form system. Convert side-by-side field grids and horizontal label/control rows to a vertical field sequence, keeping labels above their controls. Preserve existing grouping and modal scrolling.

Alternative: keep the bespoke row layouts and adjust them individually. This would retain inconsistent spacing and label placement across action dialogs.

### Separate visual markers from required validation

Centralize the label convention in the shared form-field presentation: append the translated optional marker to optional fields, and render no required marker for required fields. Keep native or programmatic required validation and accessible required state on the controls; hiding a decorative asterisk must not make an invalid form submit.

Alternative: remove `required` from fields to suppress the asterisk. This would conflate presentation with validation and could allow invalid submissions.

### Require domain in every client-name entry flow

Keep the existing depot/source-derived domain defaults, but treat an empty domain as invalid in creation, cloning, and renaming. Associate the validation message with the domain field and prevent submission through both the visible action and keyboard-triggered paths.

Alternative: change only the label and continue accepting an empty value. That would contradict the requested required-field behavior.

### Keep only useful helper text

Remove explanatory text that repeats a field label or describes a familiar format, such as a standard IP or MAC address example. Keep contextual descriptions where the choice or its effect is not self-evident, including relevant deployment prerequisites and scope guidance in action dialogs.

Alternative: remove all helper text. This would also discard guidance that prevents uncertainty for non-obvious choices.

### Preserve localization

Use the existing translated optional label in English, German, and French. Any new domain validation text or field-level presentation text must also use the existing localization conventions and be translated for all supported locales.

## Risks / Trade-offs

- [Stacked fields consume more vertical space in compact dialogs] -> Keep scrollable content regions and verify the forms at narrow and short viewport sizes.
- [Existing client records or defaults may have no domain] -> Preserve current prefills, show an actionable inline error when the field is empty, and require the user to enter a domain before saving.
- [Suppressing required markers could accidentally suppress validation or accessibility state] -> Keep validation state on the controls and test empty submissions, including keyboard submission.
- [Removing helper text may hide a genuinely useful constraint] -> Remove only obvious format examples or label repetition; retain contextual guidance.

## Migration Plan

No backend or stored-data migration is required. Deploy the frontend validation and layout changes together; existing records are unchanged. If rolled back, restore the previous field layouts and optional-domain behavior without changing stored client IDs or API contracts.
