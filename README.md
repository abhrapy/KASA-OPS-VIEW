
# KASA Operations Management Platform

### Centralized Business Operations, Inventory Intelligence & Workflow Automation

## Project Overview

KASA OPS is an internal business operations management platform designed to centralize and streamline complex B2B operational workflows.

The platform brings together inventory management, procurement, replenishment planning, sales operations, production tracking, warehouse coordination, order processing, and business reporting within a unified application.

The objective is to reduce dependency on fragmented spreadsheets, repetitive manual processes, and disconnected operational systems by providing a structured, centralized digital workspace.

This project is being developed through AI-assisted software engineering, combining practical business knowledge with application development, database architecture, workflow automation, and system integrations.

---

## My Contribution

My involvement in this project spans both business and technical development:

- Business requirements analysis
- Application architecture and workflow design
- Frontend and backend development
- Database structure and business logic
- AI-assisted software development
- Inventory and procurement automation
- Multi-role workflow implementation
- Business process validation
- End-to-end application testing using Playwright
- Debugging and continuous system improvement

The platform is designed around actual operational requirements rather than hypothetical use cases.

---

## Application Modules & Screenshots

### 01. Authentication & User Access

The authentication module serves as the entry point to the platform.

The application is designed around multiple business roles, allowing different stakeholders to interact with relevant operational workflows according to their responsibilities.

**Key objectives:**

- Centralized application access
- Role-based operational workflows
- Controlled access to business information
- User-specific operational responsibilities

<img width="100%" alt="KASA Authentication Portal" src="https://github.com/user-attachments/assets/ea73ff40-e143-4aed-8a45-dd9b6ec96224" />

---

### 02. Centralized Operations Dashboard

The dashboard acts as a central workspace for accessing business modules and monitoring operational activities.

It provides a unified interface for navigating different business functions without switching between multiple disconnected tools.

**Key objectives:**

- Centralized operational visibility
- Unified module navigation
- Business performance monitoring
- Improved cross-functional coordination
- Access to relevant operational workflows

<img width="100%" alt="KASA Common Dashboard" src="https://github.com/user-attachments/assets/ecff6018-6ed1-4233-b67b-9857b8a0f536" />

---

### 03. Product Master Management

The Product Master serves as the central reference point for product and SKU-related information across the platform.

It establishes a structured foundation for inventory management, procurement, order processing, and business reporting.

**Key objectives:**

- Centralized product information
- SKU-level data management
- Product attribute standardization
- Consistent product references across modules
- Reduced dependency on disconnected product spreadsheets

<img width="100%" alt="KASA Product Master" src="https://github.com/user-attachments/assets/d9c8b093-88ad-4d1f-b628-257d8b7ed0fd" />

---

### 04. Live Stock Visibility

The Live Stock module is designed to provide centralized visibility into inventory availability.

It supports operational decision-making by allowing relevant stakeholders to review stock information before initiating procurement, allocation, or order-processing activities.

**Key objectives:**

- SKU-level inventory visibility
- Stock availability monitoring
- Inventory allocation planning
- Identification of stock shortages
- Support for sales and warehouse coordination

<img width="100%" alt="KASA Live Stock Visibility" src="https://github.com/user-attachments/assets/ed4579d3-2215-417c-8cdf-f54bb02c42b9" />

---

### 05. Intelligent Replenishment Planning

The Replenishment Planning module supports data-driven inventory replenishment decisions.

It is designed to help operations teams evaluate stock requirements, identify shortages, and plan procurement activities through a structured workflow.

**Key objectives:**

- SKU-level replenishment planning
- Stock requirement analysis
- Inventory shortage identification
- Procurement decision support
- Reduction of manual planning dependencies
- Improved inventory availability management

<img width="100%" alt="KASA Replenishment Planning" src="https://github.com/user-attachments/assets/71c5c207-80de-478b-8ff4-5a4b83244fe5" />

---

### 06. Purchase Order Management

The Purchase Order module provides a structured interface for managing procurement requirements.

It connects inventory planning with purchasing activities, creating a more organized approach to purchase order preparation and procurement tracking.

**Key objectives:**

- Structured purchase order creation
- Product and quantity management
- Procurement workflow standardization
- Purchase requirement consolidation
- Improved purchasing visibility
- Reduced manual coordination

<img width="100%" alt="KASA Purchase Order Creation" src="https://github.com/user-attachments/assets/a5b564f8-638d-416c-830d-797b8ec207f6" />

---

### 07. Production Tracking & Monitoring

The Under Production module is designed to provide visibility into products and quantities undergoing production.

It helps bridge the information gap between procurement, production, inventory planning, and expected stock availability.

**Key objectives:**

- Production status visibility
- Tracking of pending production quantities
- Upcoming inventory availability planning
- Procurement and production coordination
- Improved operational follow-ups

<img width="100%" alt="KASA Production Monitoring" src="https://github.com/user-attachments/assets/d6d85255-2c80-45b5-93a6-8c3ff05f86ee" />

---

### 08. Integrated KASA Assistant

The KASA Assistant represents the integration of AI-oriented capabilities within the operational workspace.

The objective is to move beyond conventional business management interfaces by introducing an assistant layer that can support users in interacting with the platform and accessing relevant operational information.

**Development objectives:**

- AI-assisted business interactions
- Operational information accessibility
- Context-aware user assistance
- Business workflow support
- Reduced dependency on manual information retrieval
- Future integration of intelligent automation capabilities

<img width="100%" alt="KASA Integrated Assistant" src="https://github.com/user-attachments/assets/0601e1e1-69fe-4e53-8098-f628c5d51e88" />

---

## Broader Platform Scope

Beyond the modules showcased above, the platform's broader development scope includes:

| Business Function | Functional Scope |
|---|---|
| Sales Operations | Enquiries and special pricing workflows |
| Order Management | Order creation and lifecycle tracking |
| Inventory Management | Stock visibility, allocation and blocking |
| Procurement | Replenishment planning and purchase orders |
| Production | Production monitoring and expected stock |
| Warehouse Operations | Order processing and warehouse coordination |
| Accounts | Billing and financial workflow coordination |
| Logistics | Dispatch tracking and fulfillment coordination |
| Reporting | Management dashboards and operational analytics |
| AI & Automation | Intelligent assistance and workflow automation |

The platform continues to evolve based on business requirements.

---

## Business Workflow

```mermaid
flowchart TD
    A[Product Master] --> B[Live Stock Visibility]
    B --> C[Replenishment Planning]
    C --> D[Purchase Order Creation]
    D --> E[Production Tracking]
    E --> F[Inventory Availability]

    F --> G[Sales Enquiries]
    G --> H[Pricing Approval]
    H --> I[Order Creation]
    I --> J[Stock Allocation]
    J --> K[Warehouse Processing]
    K --> L[Billing]
    L --> M[Dispatch]

    N[Centralized Dashboard] -.-> B
    N -.-> C
    N -.-> E
    N -.-> I

    O[KASA Assistant] -.-> N
```

*Illustrative representation of the broader operational workflow.*

---

## Technical Development Approach

The project follows an AI-assisted development approach in which business requirements are translated into structured application features, database logic, and operational workflows.

The development process includes:

1. Business problem identification
2. Requirements analysis
3. Workflow and system design
4. Application development
5. Business-rule implementation
6. Integration and validation
7. Automated and manual testing
8. Continuous improvement

AI coding agents are leveraged to accelerate implementation, code analysis, debugging, documentation, and testing while maintaining human oversight of architectural decisions, business requirements, and operational correctness.

---

## Business Objectives

- Centralize fragmented operational processes.
- Reduce repetitive manual work.
- Improve inventory and procurement visibility.
- Establish structured business workflows.
- Strengthen cross-functional coordination.
- Improve operational accountability.
- Enable data-driven business decisions.
- Establish a foundation for intelligent business automation.

---

## Project Status

**Active Development & Continuous Enhancement**

The platform is being developed and refined around practical business requirements. Additional modules, integrations, workflow improvements, and automation capabilities are part of its ongoing development.

---

## About This Repository

This repository is intended as a professional portfolio showcase demonstrating my approach to business application development, operational transformation, AI-assisted engineering, and workflow automation.

It is not intended to serve as the original production deployment.

---

## Developer

**Abhradeep Roy**

AI & Business Automation | Internal Product Development | Operations Systems

- LinkedIn: https://www.linkedin.com/in/notabhra/
- GitHub: https://github.com/abhrapy
- Email: royabhra10@gmail.com
