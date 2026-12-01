# AI-Assisted Development and Engineering Ownership

## 1. Project Overview

This Warehouse Management System (WMS) was developed as a full-stack technical assessment for IIT Bombay.

The application consists of:

- React + TypeScript frontend.
- Django REST Framework backend.
- Relational database for persistent warehouse and account information.
- Role-based access control.
- Warehouse inventory and operations management.
- Browser-based end-to-end testing using Playwright.

AI tools were used throughout the development process to accelerate implementation, assist with debugging, generate tests and improve development efficiency.

However, the architecture, engineering decisions, integration, verification and responsibility for the final submission remained with me.

---

## 2. AI Tools and Their Responsibilities

### 2.1 Google Antigravity

**Primary use: Backend development and automated testing**

Antigravity was used during backend development to assist with:

- Understanding the assessment requirements and translating them into backend functionality.
- Developing Django models and database relationships.
- Implementing REST APIs using Django REST Framework.
- Implementing serializers, views, service logic and validation.
- Implementing JWT authentication and role-based permissions.
- Developing warehouse operations, including pallet loading and unloading.
- Managing pallet identity, inventory state and operation history.
- Writing automated backend tests.
- Debugging API failures and database-related issues.
- Running and reviewing test results.

Antigravity was also used during the testing phase to assist with Playwright test development and execution.

### 2.2 Arena.ai

**Primary use: Frontend development and backend API integration**

Arena.ai was used as an AI-assisted coding agent to develop the React frontend and integrate it with the existing Django backend.

Tasks included:

- Inspecting the existing backend repository and API contracts.
- Developing the React + TypeScript frontend architecture.
- Building reusable UI components and application layouts.
- Implementing role-based navigation and protected frontend routes.
- Building the dashboard, warehouse map, inventory and operations interfaces.
- Integrating frontend API requests with the Django backend.
- Handling authentication, API responses and error states.
- Implementing responsive layouts and interactive user workflows.
- Refining the visual design and frontend user experience.

The existing backend business logic was treated as the source of truth during API integration.

### 2.3 Playwright

**Primary use: End-to-end browser testing**

Playwright was used as the browser automation and end-to-end testing framework.

Tests were developed and executed with assistance from Antigravity to validate the application through actual browser interactions.

The purpose was to verify that the React frontend, Django API and database worked together across important user workflows.

Playwright is a testing framework, not an AI tool.

### 2.4 ChatGPT

**Primary use: Technical planning and engineering decisions**

ChatGPT was used to discuss and refine:

- Interpretation of the assessment requirements.
- Backend and frontend architecture decisions.
- Pallet lifecycle and inventory consistency.
- Role-based access and permissions.
- Warehouse operation workflows.
- Database integrity and transaction handling.
- UI/UX design direction and responsive behaviour.
- Deployment and testing considerations.
- Development instructions and implementation plans.

These discussions supported engineering decisions that were subsequently reviewed against the actual assessment requirements and application implementation.

---

## 3. My Role as the Developer

I took ownership of the end-to-end development of the Warehouse Management System.

My responsibilities covered the following engineering areas.

### 3.1 Requirement Analysis and System Design

- Studied the assessment document and identified mandatory application workflows.
- Translated business requirements into application features and technical decisions.
- Defined responsibilities for Admin, Auditor and Technician roles.
- Identified warehouse constraints, validation rules and inventory lifecycle requirements.
- Evaluated implementation trade-offs and avoided unnecessary infrastructure.

### 3.2 Backend Engineering

- Worked on the Django and Django REST Framework architecture.
- Designed and reviewed database models and relationships.
- Developed and integrated REST API functionality.
- Implemented authentication and role-based access restrictions.
- Addressed inventory consistency, validations and transaction boundaries.
- Ensured warehouse and account data are persisted.
- Reviewed API behaviour and error handling.

### 3.3 Frontend Engineering

- Developed the React + TypeScript application with Arena.ai assistance.
- Established the frontend component structure and reusable UI patterns.
- Integrated frontend workflows with the Django REST APIs.
- Implemented role-specific navigation and action visibility.
- Worked on warehouse map interactions, inventory and operation history.
- Focused on responsive behaviour and clear operational feedback.

### 3.4 Quality Assurance and Testing

- Developed and reviewed automated test scenarios with Antigravity.
- Used Playwright for end-to-end browser testing.
- Verified frontend-to-backend workflows.
- Investigated API and UI failures.
- Reviewed application behaviour across the different user roles.
- Checked that actual database changes matched the expected business outcomes.

### 3.5 Deployment and Delivery

- Prepared the backend and frontend for separate deployment.
- Worked on environment configuration and API connectivity.
- Considered database persistence and hosted infrastructure requirements.
- Prepared technical documentation and reproducible setup instructions.

---

## 4. Key Engineering Decisions

The following decisions were made to keep the application aligned with the assessment requirements and maintain correct warehouse state.

### 4.1 Warehouse Structure

The warehouse uses a fixed 5 × 5 grid containing 25 positions.

- A1 represents the transfer point.
- The remaining 24 positions are storage locations.
- Each storage location can hold one pallet.
- A1 is not a permanent inventory storage location.

### 4.2 Pallet Identity and Lifecycle

A pallet number represents the identity of a physical pallet and must remain unique.

Unloading must not delete the pallet record.

The intended lifecycle is:

- `IN_STOCK`: Pallet currently occupies a storage location.
- `UNLOADED`: Pallet has left warehouse stock and has no current storage location.

Previously unloaded pallets can be reloaded using the same pallet record rather than creating duplicate records.

Operation history is preserved across loading, unloading and reloading.

### 4.3 Inventory Transfer

A dedicated storage-to-storage `TRANSFER` operation was considered as an additional inventory management capability.

The intended design is to:

- Verify the source contains the pallet.
- Verify the destination is available.
- Preserve the existing pallet record.
- Update the source and destination atomically.
- Record the movement in operation history.

This is an enhancement beyond the explicitly required Load and Unload workflows.

Only include it as completed functionality if it exists in the submitted implementation.

### 4.4 Transactional Integrity

Warehouse operations must not leave partially updated inventory.

Database transactions and appropriate locking or constraints are used to protect critical operations against invalid or concurrent changes.

For example, transferring a pallet should update its source and destination as one logical database operation.

### 4.5 Role-Based Access Control

The application uses three roles:

- **Admin:** Full application access, including user administration.
- **Auditor:** Read-only warehouse inspection, inventory visibility and historical analytics.
- **Technician:** Warehouse stock operations, including loading and unloading.

Frontend restrictions are supported by backend permission enforcement. Hiding a UI action is not treated as sufficient security.

### 4.6 Shuttle Behaviour

The application stores the shuttle identifier, status and battery percentage in the database.

Physical hardware integration, live telemetry, battery simulation and movement animation are not required by the assessment.

The frontend must not represent simulated visual effects as real hardware activity.

### 4.7 Data Refresh

Warehouse changes should become visible to other active sessions within five seconds under normal local/network conditions.

Polling is an acceptable approach and avoids unnecessary real-time infrastructure.

### 4.8 Database and Deployment

The implementation supports SQLite for local evaluation and a persistent relational database for hosted deployment.

Environment-based database configuration keeps local testing and hosted deployment separate.

Elaborate infrastructure was avoided because it is not needed for this assessment.

---

## 5. Verification of AI-Generated Work

AI-generated code and suggestions were treated as implementation assistance rather than automatically verified solutions.

My verification approach included:

- Reviewing generated code changes.
- Comparing implemented features with the original assessment.
- Inspecting model relationships and API contracts.
- Reviewing validation and role permissions.
- Running the backend and frontend locally.
- Exercising workflows through Playwright.
- Inspecting test results and investigating failures.
- Verifying that database state reflects the expected warehouse behaviour.

I remain responsible for understanding and explaining the submitted implementation, including code generated with AI assistance.

---

## 6. Testing and Execution Results

Playwright was used to exercise the running application through browser-based end-to-end tests.

The intended test coverage includes:

- User authentication.
- Role-specific navigation.
- Warehouse map interactions.
- Pallet loading and unloading.
- Pallet identity preservation.
- Pallet reloading.
- Storage-to-storage transfer, if implemented.
- Inventory state and operation history.
- Auditor read-only restrictions.
- Frontend and backend integration.

### Actual execution results

Record the real results from the final test runs below.

| Verification | Command / Method | Result |
|---|---|---|
| Backend automated tests | `python manage.py test` | Record actual result |
| Frontend production build | `npm run build` | Record actual result |
| Playwright end-to-end tests | `npm test` | Record actual result |
| Browser verification | Chromium | Record actual result |

Test failures, skipped scenarios and incomplete functionality must be disclosed rather than reported as successful.

---

## 7. Remaining Limitations and Future Considerations

- Physical shuttle hardware integration is outside the assessment scope.
- Shuttle status and battery values are database-backed, not live physical telemetry.
- Additional inventory transfer functionality is optional and should be documented according to its actual implementation status.
- Any unresolved API integration, deployment issue or failing test must be recorded in the final submission.
- The implementation should remain understandable and reproducible without depending on an AI coding agent at runtime.

---

## 8. Ownership and Accountability

AI tools supported planning, implementation, debugging and test development throughout this project.

I took responsibility for:

- Interpreting the requirements.
- Making and reviewing engineering decisions.
- Understanding the backend and frontend architecture.
- Integrating the application components.
- Reviewing generated code.
- Running and evaluating tests.
- Maintaining the correctness of warehouse operations.
- Preparing the final deployment and documentation.

The submitted system represents an implementation that I am responsible for understanding, maintaining and explaining in subsequent technical discussions.

**AI assistance accelerated the development process; engineering ownership remained with me.**
