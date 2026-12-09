# client-agent-deployment Specification

## Purpose

Defines interaction and result handling for client-agent deployments.

## Requirements

### Requirement: Deployments can be submitted by keyboard
The deployment dialog SHALL apply the same validation when submitted from the password field as when submitted using the deployment button.

#### Scenario: Submit from the password field
- **WHEN** the user presses Enter in the password field
- **THEN** deployment starts only if the same validation used by the deployment button succeeds

### Requirement: Deployment results remain accessible during the current page session
The application SHALL present running deployments and failures without starting another deployment when an existing result is opened.

#### Scenario: Start a deployment
- **WHEN** a deployment starts
- **THEN** its details open and the topbar's **Show results** list includes the running deployment

#### Scenario: A deployment succeeds with details open
- **WHEN** a deployment succeeds while its details are open
- **THEN** its output remains visible until closed, without a toast or a saved topbar entry

#### Scenario: A deployment succeeds with details hidden
- **WHEN** a deployment succeeds while its details are hidden
- **THEN** a success toast is shown for five seconds and the result is not retained in the topbar list

#### Scenario: A deployment fails
- **WHEN** a deployment fails
- **THEN** it remains in the topbar list and a notification offers **Show result**
- **AND** opening an existing result does not start another deployment

#### Scenario: Hide or dismiss results
- **WHEN** the user selects **Move to background** for running or failed details
- **THEN** the details are hidden without cancelling the deployment

#### Scenario: Close results
- **WHEN** the user selects **Close**
- **THEN** the result is dismissed
- **AND** errors can be closed individually or together with **Close errors**, while running entries are retained until they finish

#### Scenario: No running deployments or failures remain
- **WHEN** there are no running deployments or failures
- **THEN** the **Show results** icon is hidden

#### Scenario: End the page session
- **WHEN** the page is fully reloaded or the user logs out
- **THEN** in-memory deployment results are cleared

#### Scenario: Inspect a running deployment
- **WHEN** deployment details are displayed before the request completes
- **THEN** live deployment output is not available
