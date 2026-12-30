# System Diagrams — Digital Canteen Management System

This document contains the **Entity-Relationship (ER) Diagram**, **Use Case Diagram**, and **Data Flow Diagrams (Level 0 & Level 1)** in Mermaid format. They render automatically on GitHub, VS Code (with Mermaid preview), and Markdown viewers.

---

## 1. Entity-Relationship (ER) Diagram

```mermaid
erDiagram
    USERS ||--o{ ORDERS : places
    USERS ||--o{ ORDER_STATUS_HISTORY : updates
    CATEGORIES ||--o{ MENU_ITEMS : contains
    ORDERS ||--|{ ORDER_ITEMS : includes
    MENU_ITEMS ||--o{ ORDER_ITEMS : ordered_as
    ORDERS ||--|| PAYMENTS : paid_via
    ORDERS ||--|{ ORDER_STATUS_HISTORY : tracks

    USERS {
        int id PK
        varchar name
        varchar email UK
        varchar password_hash
        enum role "STUDENT | KITCHEN | ADMIN"
        varchar phone
        varchar roll_no UK
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    CATEGORIES {
        int id PK
        varchar name UK
        varchar slug UK
        int sort_order
        boolean is_active
        timestamp created_at
    }

    MENU_ITEMS {
        int id PK
        int category_id FK
        varchar name
        varchar description
        decimal price
        int stock_qty
        int low_stock_threshold
        boolean is_available
        boolean is_veg
        varchar image_url
        tinyint prep_time_mins
        timestamp created_at
        timestamp updated_at
    }

    DAILY_TOKEN_COUNTERS {
        date token_date PK
        int last_seq
    }

    ORDERS {
        int id PK
        int user_id FK
        varchar token_number
        date order_date
        enum status "PLACED | PREPARING | READY | COLLECTED"
        decimal subtotal
        decimal tax_amount
        decimal total_amount
        varchar notes
        timestamp created_at
        timestamp updated_at
    }

    ORDER_ITEMS {
        int id PK
        int order_id FK
        int menu_item_id FK
        varchar item_name_snapshot
        decimal unit_price_snapshot
        int quantity
        decimal line_total
    }

    PAYMENTS {
        int id PK
        int order_id FK,UK
        enum method "UPI | CARD | CASH"
        decimal amount
        enum status "PAID | PENDING"
        varchar reference_code UK
        varchar payer_hint
        timestamp paid_at
        timestamp created_at
    }

    ORDER_STATUS_HISTORY {
        int id PK
        int order_id FK
        enum status "PLACED | PREPARING | READY | COLLECTED"
        int changed_by FK
        timestamp changed_at
    }
```

> Note: `DAILY_TOKEN_COUNTERS` is a standalone transactional counter table keyed by `token_date` used inside the order creation transaction to generate collision-free sequential tokens (`T-001`, `T-002`, ...) each day.

---

## 2. Use Case Diagram

```mermaid
flowchart LR
    Student(["Student"])
    Kitchen(["Kitchen Staff"])
    Admin(["Admin"])

    subgraph System["Digital Canteen Management System"]
        UC1["Register Account"]
        UC2["Login / Logout"]
        UC3["Browse Menu & Search"]
        UC4["Manage Cart"]
        UC5["Place Order & Simulated Payment"]
        UC6["Receive Token & Track Status"]
        UC7["View Order History"]

        UC8["View Live Order Queue"]
        UC9["Update Order Status"]

        UC10["Manage Menu, Prices & Stock"]
        UC11["Manage Staff Accounts"]
        UC12["View Sales Dashboard & Alerts"]
    end

    Student --> UC1
    Student --> UC2
    Student --> UC3
    Student --> UC4
    Student --> UC5
    Student --> UC6
    Student --> UC7

    Kitchen --> UC2
    Kitchen --> UC8
    Kitchen --> UC9

    Admin --> UC2
    Admin --> UC8
    Admin --> UC9
    Admin --> UC10
    Admin --> UC11
    Admin --> UC12
```

---

## 3. Data Flow Diagram — Level 0 (Context Diagram)

```mermaid
flowchart LR
    Student(["Student"])
    Kitchen(["Kitchen Staff"])
    Admin(["Admin"])
    DCMS["Digital Canteen Management System"]

    Student -->|"Registration, login, cart items, payment choice"| DCMS
    DCMS -->|"JWT, menu, token number, live status, history"| Student

    Kitchen -->|"Login, status updates"| DCMS
    DCMS -->|"JWT, live order queue"| Kitchen

    Admin -->|"Menu/stock updates, staff accounts, report filters"| DCMS
    DCMS -->|"JWT, sales KPIs, top items, low-stock alerts"| Admin
```

---

## 4. Data Flow Diagram — Level 1

```mermaid
flowchart TB
    Student(["Student"])
    Kitchen(["Kitchen Staff"])
    Admin(["Admin"])

    P1["1.0 Auth & RBAC"]
    P2["2.0 Menu & Stock Mgmt"]
    P3["3.0 Order Processing & Payment"]
    P4["4.0 Kitchen Queue & Fulfillment"]
    P5["5.0 Analytics & Reporting"]

    D1[("Users DB")]
    D2[("Categories & Menu DB")]
    D3[("Orders & Tokens DB")]
    D4[("Payments DB")]

    Student -->|"Credentials"| P1
    Kitchen -->|"Credentials"| P1
    Admin -->|"Credentials"| P1
    P1 <--> D1
    P1 -->|"Signed JWT + Role"| Student
    P1 -->|"Signed JWT + Role"| Kitchen
    P1 -->|"Signed JWT + Role"| Admin

    Student -->|"Search / category filter"| P2
    Admin -->|"Create/edit item, price, stock"| P2
    P2 <--> D2
    P2 -->|"Menu items & availability"| Student

    Student -->|"Items, qty, payment method"| P3
    P3 <-->|"Lock row, verify & decrement stock"| D2
    P3 -->|"Token + order + status history"| D3
    P3 -->|"Simulated payment record"| D4
    P3 -->|"Token receipt & totals (INR)"| Student

    Kitchen -->|"Status advance (Placed -> Collected)"| P4
    P4 <-->|"Fetch queue / update status"| D3
    P4 -->|"Live queue"| Kitchen
    P4 -->|"Status tracking & history"| Student

    Admin -->|"Date range / report request"| P5
    D2 -->|"Low-stock items"| P5
    D3 -->|"Order items & totals"| P5
    D4 -->|"Payment method breakdown"| P5
    P5 -->|"Daily sales, top items, alerts"| Admin
```

---

## 5. Order Lifecycle Sequence Diagram

```mermaid
sequenceDiagram
    actor Student
    participant Client as React App
    participant API as Express API
    participant DB as MySQL DB
    actor Kitchen

    Student->>Client: Select items & choose UPI/Card/Cash
    Client->>API: POST /api/orders (items, paymentMethod)
    API->>DB: BEGIN TRANSACTION
    API->>DB: SELECT menu_items FOR UPDATE
    alt Out of stock or unavailable
        API->>DB: ROLLBACK
        API-->>Client: 409 Conflict (clear item error)
    else Stock available
        API->>DB: Calculate server totals & decrement stock_qty
        API->>DB: Increment daily_token_counters -> T-XXX
        API->>DB: INSERT orders, order_items, payments, status_history
        API->>DB: COMMIT
        API-->>Client: 201 Created (token T-XXX, totals, payment ref)
    end
    Kitchen->>API: GET /api/orders/queue (polling)
    API-->>Kitchen: New order T-XXX (PLACED)
    Kitchen->>API: PATCH /api/orders/:id/status (PREPARING -> READY -> COLLECTED)
    API->>DB: Update status + INSERT order_status_history
    Client->>API: GET /api/orders/:id (polling)
    API-->>Client: Updated status stepper
```
