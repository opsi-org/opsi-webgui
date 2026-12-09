# product-icons Specification

## Purpose

Defines how product icons are displayed in the product view.

## Requirements

### Requirement: Product views display available icons
The product table and configuration panel SHALL display available product icons.

#### Scenario: Load a product icon
- **WHEN** a product icon is requested for the product table or configuration panel
- **THEN** the icon is retrieved through opsiconfd's `productIcon_getObjects` API
- **AND** depot metadata files are not scanned for icons
