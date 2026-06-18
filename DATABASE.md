# Computer Store — Database Reference

## Overview

A Warehouse Management System (WMS) for a computer hardware and accessories retailer.
The schema models the full business lifecycle: from supplier purchasing, through warehouse
inventory management, to customer sales, fulfillment, and financial reporting.

- **Database:** `computer_store` (PostgreSQL)
- **Tables:** 61
- **Total rows:** ~59 million
- **Timeline:** 2 years of transactional data (Jan 2024 – Dec 2025)

---

## Domain Map

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│   REFERENCE     │     │ PRODUCT CATALOG  │     │   SUPPLIERS     │
│  countries      │◄────│ brands           │     │ suppliers       │
│  cities         │     │ product_categories│     │ supplier_contacts│
│  currencies     │     │ products         │     │ supplier_products│
│  units_of_measure│    │ product_variants  │     │ purchase_orders │
│  tax_rates      │     │ product_attributes│     │ purchase_order_ │
└─────────────────┘     │ product_attribute_│     │   items         │
                        │   values          │     │ purchase_receipts│
                        │ product_images    │     │ purchase_receipt_│
                        │ product_reviews   │     │   items         │
                        └──────────────────┘     └─────────────────┘
                                 │                        │
                                 ▼                        ▼
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│   CUSTOMERS     │     │    WAREHOUSE &   │     │    FINANCE      │
│ customer_segments│    │    INVENTORY     │     │ payment_methods │
│ customers       │     │ warehouses       │     │ payments        │
│ customer_addresses│   │ warehouse_zones  │     │ invoices        │
│ price_lists     │     │ warehouse_locs   │     │ invoice_items   │
│ price_list_items│     │ inventory        │     │ credit_notes    │
│ discounts       │     │ inventory_moves  │     │ accounts        │
│ sales_channels  │     │ inv_adjustments  │     │ financial_tx    │
└─────────────────┘     │ inv_counts       │     └─────────────────┘
         │              │ inv_count_items  │
         ▼              └──────────────────┘
┌─────────────────┐              │              ┌─────────────────┐
│     SALES       │              │              │   LOGISTICS     │
│ sales_orders    │◄─────────────┘              │ carriers        │
│ sales_order_items│                            │ shipping_methods│
│ sales_returns   │────────────────────────────►│ shipments       │
│ sales_return_   │                             │ shipment_items  │
│   items         │                             │ shipment_tracking│
└─────────────────┘                             └─────────────────┘
         │
         ▼
┌─────────────────┐     ┌──────────────────┐
│   HR / STAFF    │     │    SNAPSHOTS     │
│ departments     │     │ daily_sales_     │
│ positions       │     │   summaries      │
│ employees       │     │ monthly_inv_     │
│ employee_shifts │     │   snapshots      │
│ audit_logs      │     │ customer_ltv_log │
│ notifications   │     └──────────────────┘
│ system_events   │
└─────────────────┘
```

---

## Domain 1 — Reference / Lookup

These are static master tables that all other domains reference.

### `countries`
| Column | Type | Notes |
|---|---|---|
| id | SERIAL PK | |
| code | CHAR(2) UNIQUE | ISO 3166 e.g. `US`, `DE` |
| name | VARCHAR(100) | |
| phone_code | VARCHAR(10) | e.g. `+1` |
| is_active | BOOLEAN | |

**Relationships:** Referenced by `cities`, `brands`, `suppliers`, `customer_addresses`, `tax_rates`

---

### `cities`
| Column | Type | Notes |
|---|---|---|
| id | SERIAL PK | |
| country_id | INT FK → countries | |
| name | VARCHAR(100) | |
| state | VARCHAR(100) | |
| postal_code | VARCHAR(20) | |
| latitude / longitude | NUMERIC | |

**Relationships:** Referenced by `warehouses`, `suppliers`, `customer_addresses`

---

### `currencies`
| Column | Type | Notes |
|---|---|---|
| id | SERIAL PK | |
| code | CHAR(3) UNIQUE | ISO 4217 e.g. `USD`, `EUR` |
| name | VARCHAR(50) | |
| symbol | VARCHAR(5) | |
| exchange_rate | NUMERIC(12,6) | Relative to USD |

**Relationships:** Referenced by `suppliers`, `purchase_orders`, `sales_orders`, `payments`, `invoices`, `price_lists`, `financial_transactions`

---

### `units_of_measure`
| Column | Type | Notes |
|---|---|---|
| id | SERIAL PK | |
| code | VARCHAR(20) UNIQUE | e.g. `PCS`, `KG`, `BOX` |
| name | VARCHAR(50) | |
| unit_type | VARCHAR(30) | `count`, `weight`, `volume`, `length` |

**Relationships:** Referenced by `products`

---

### `tax_rates`
| Column | Type | Notes |
|---|---|---|
| id | SERIAL PK | |
| country_id | INT FK → countries | |
| name | VARCHAR(100) | e.g. `UK VAT Standard` |
| rate | NUMERIC(6,4) | e.g. `0.2000` = 20% |
| tax_type | VARCHAR(30) | `VAT`, `GST`, `SALES_TAX` |
| effective_from / effective_to | DATE | Date range validity |

---

## Domain 2 — Product Catalog

The product model uses a **3-level hierarchy**: Brand → Product → Variant (SKU).
A product is the generic item; a variant is the specific sellable unit (color + storage + RAM combo).

```
brands
  └── products  (many products per brand)
        └── product_variants  (many SKUs per product)
              ├── product_images
              ├── product_attribute_values ──► product_attributes
              └── [referenced by inventory, order items, etc.]

product_categories  (self-referencing tree, parent_id)
  └── products  (each product belongs to one leaf category)
```

### `brands`
| Column | Type | Notes |
|---|---|---|
| id | SERIAL PK | |
| name | VARCHAR(100) UNIQUE | e.g. `Dell`, `Samsung` |
| slug | VARCHAR(100) UNIQUE | URL-safe name |
| country_id | INT FK → countries | Country of origin |
| website | VARCHAR(255) | |

**Seeded:** 76 brands

---

### `product_categories`
| Column | Type | Notes |
|---|---|---|
| id | SERIAL PK | |
| parent_id | INT FK → product_categories | Self-reference — enables tree |
| name / slug | VARCHAR | |
| level | SMALLINT | 0 = root, 1 = leaf |
| sort_order | INT | Display ordering |

**Key pattern:** Self-referencing FK. Root categories (Laptops, Monitors, etc.) have `parent_id = NULL`. Children have `level = 1`.

**Seeded:** 76 categories (12 roots, 64 children)

---

### `products`
| Column | Type | Notes |
|---|---|---|
| id | SERIAL PK | |
| brand_id | INT FK → brands | |
| category_id | INT FK → product_categories | |
| uom_id | INT FK → units_of_measure | |
| name / slug | VARCHAR | slug is UNIQUE |
| base_price | NUMERIC(12,2) | Base before variant modifiers |
| cost_price | NUMERIC(12,2) | Internal cost |
| model_number | VARCHAR(100) | Manufacturer model |
| ean_code | VARCHAR(20) | Barcode |
| is_discontinued | BOOLEAN | Soft delete |

**Seeded:** 10,000 products

---

### `product_variants`
| Column | Type | Notes |
|---|---|---|
| id | SERIAL PK | |
| product_id | INT FK → products | |
| sku | VARCHAR(100) UNIQUE | Stock Keeping Unit |
| color | VARCHAR(50) | |
| storage_gb / ram_gb | INT | Hardware specs |
| price_modifier | NUMERIC(10,2) | Added to product base_price |

**Key pattern:** Price = `products.base_price + product_variants.price_modifier`

**Seeded:** ~30,000 variants (avg 3 per product)

---

### `product_attributes` + `product_attribute_values`
Flexible key-value attribute system. Instead of adding columns for every spec (CPU, GPU, RAM, screen size, etc.), attributes are stored as rows.

```
product_attributes: name="RAM (GB)", code="ram_gb", data_type="number"
product_attribute_values: variant_id=42, attribute_id=4, value_number=16
```

**Relationships:**
- `product_attribute_values.variant_id` → `product_variants.id`
- `product_attribute_values.attribute_id` → `product_attributes.id`
- UNIQUE constraint on `(variant_id, attribute_id)` — one value per attribute per variant

**Seeded:** 30 attributes, ~240k values

---

### `product_images`
| Column | Type | Notes |
|---|---|---|
| variant_id | INT FK → product_variants | Images belong to variants |
| url | VARCHAR(500) | CDN URL |
| sort_order | SMALLINT | Display order |
| is_primary | BOOLEAN | Main display image |

**Seeded:** ~119k images (2–6 per variant)

---

### `product_reviews`
| Column | Type | Notes |
|---|---|---|
| product_id | INT FK → products | |
| customer_id | INT FK → customers | Nullable (guest review) |
| rating | SMALLINT | 1–5, CHECK constraint |
| is_verified | BOOLEAN | Purchased before reviewing |
| helpful_count | INT | Upvotes |

**Seeded:** ~843k reviews over 2 years

---

## Domain 3 — Warehouse & Inventory

Physical location hierarchy: Warehouse → Zone → Location (bin/shelf).
Stock is tracked at the location level, not just warehouse level.

```
warehouses
  └── warehouse_zones  (RECEIVING, STORAGE, PICKING, SHIPPING, RETURNS)
        └── warehouse_locations  (individual bin e.g. A-01-03-02)
              └── inventory  (qty per variant per location)
                    └── inventory_movements  (every stock change, ever)
```

### `warehouses`
| Column | Type | Notes |
|---|---|---|
| id | SERIAL PK | |
| code | VARCHAR(20) UNIQUE | e.g. `WH-001` |
| city_id | INT FK → cities | |
| manager_name | VARCHAR(100) | |

**Seeded:** 20 warehouses

---

### `warehouse_zones`
| Column | Type | Notes |
|---|---|---|
| warehouse_id | INT FK → warehouses | |
| code | VARCHAR(20) | Unique within warehouse |
| zone_type | VARCHAR(30) | `RECEIVING`, `STORAGE`, `PICKING`, `SHIPPING`, `RETURNS` |

**Seeded:** 100 zones (5 per warehouse)

---

### `warehouse_locations`
| Column | Type | Notes |
|---|---|---|
| zone_id | INT FK → warehouse_zones | |
| code | VARCHAR(30) | e.g. `A-01-02` |
| aisle / row_num / col_num / level_num | Various | Physical coordinates |
| max_weight | NUMERIC(8,2) | kg capacity |

**Seeded:** 8,000 locations

---

### `inventory`
Current stock snapshot. One row per variant-location pair.

| Column | Type | Notes |
|---|---|---|
| variant_id | INT FK → product_variants | |
| location_id | INT FK → warehouse_locations | |
| qty_on_hand | INT | Physical count |
| qty_reserved | INT | Allocated to open orders |
| qty_available | INT GENERATED | `qty_on_hand - qty_reserved` |
| UNIQUE | (variant_id, location_id) | One record per slot |

**Seeded:** ~599k rows

---

### `inventory_movements`
The event log of every stock change. Never updated — only inserted.

| Column | Type | Notes |
|---|---|---|
| id | BIGSERIAL PK | |
| variant_id | INT FK → product_variants | |
| from_location_id | INT FK → warehouse_locations | NULL for RECEIVE |
| to_location_id | INT FK → warehouse_locations | NULL for SHIP |
| movement_type | VARCHAR(30) | `RECEIVE`, `PICK`, `SHIP`, `TRANSFER`, `ADJUST`, `RETURN`, `COUNT` |
| qty | INT | |
| reference_type | VARCHAR(50) | `purchase_order`, `sales_order`, `adjustment` |
| reference_id | BIGINT | ID in the referenced table |
| performed_by | INT FK → employees | |
| performed_at | TIMESTAMPTZ | |

**Key pattern:** Append-only log. To get current stock, SUM movements by variant+location.
The `inventory` table is the pre-computed snapshot of this sum.

**Seeded:** ~11.7 million rows

---

### `inventory_counts` + `inventory_count_items`
Physical stock count sessions. A count records what was physically found vs what the system expected.

```
inventory_counts (session: warehouse, date, status)
  └── inventory_count_items (variant + location: qty_system vs qty_counted)
                              qty_variance = qty_counted - qty_system (GENERATED)
```

---

### `inventory_adjustments`
Manual corrections outside of normal movement types (damage, theft, expiry).

| Column | Type | Notes |
|---|---|---|
| reason | VARCHAR(100) | `DAMAGE`, `THEFT`, `COUNT_CORRECTION`, `EXPIRY` |
| qty_before / qty_after | INT | |
| qty_delta | INT GENERATED | `qty_after - qty_before` |
| approved_by | INT FK → employees | Requires approval |

---

## Domain 4 — Suppliers & Purchasing

```
suppliers
  ├── supplier_contacts  (multiple contacts per supplier)
  ├── supplier_products  (which SKUs each supplier sells, at what cost)
  └── purchase_orders
        ├── purchase_order_items  (line items)
        └── purchase_receipts
              └── purchase_receipt_items  (what was actually received, where)
```

### `suppliers`
| Column | Type | Notes |
|---|---|---|
| code | VARCHAR(20) UNIQUE | e.g. `SUP-00001` |
| country_id / city_id | INT FK | Location |
| payment_terms | SMALLINT | Days e.g. 30, 60, 90 |
| currency_id | INT FK → currencies | Billing currency |
| rating | SMALLINT | 1–5 quality score |

**Seeded:** 500 suppliers

---

### `supplier_products`
The catalog of what each supplier sells. Many-to-many between suppliers and variants.

| Column | Type | Notes |
|---|---|---|
| supplier_id | INT FK → suppliers | |
| variant_id | INT FK → product_variants | |
| unit_cost | NUMERIC(12,2) | Supplier's price to us |
| lead_time_days | SMALLINT | Delivery lead time |
| is_preferred | BOOLEAN | Preferred source for this SKU |
| UNIQUE | (supplier_id, variant_id) | |

**Seeded:** ~100k rows

---

### `purchase_orders`
| Column | Type | Notes |
|---|---|---|
| po_number | VARCHAR(30) UNIQUE | e.g. `PO-00000001` |
| supplier_id | INT FK → suppliers | |
| warehouse_id | INT FK → warehouses | Destination |
| status | VARCHAR(20) | `DRAFT` → `SENT` → `CONFIRMED` → `RECEIVED` |
| total_amount / tax_amount | NUMERIC | |
| expected_date | DATE | |

**Seeded:** ~3,500 POs over 2 years

---

### `purchase_receipts` + `purchase_receipt_items`
When goods arrive, a receipt is created against the PO.
Receipt items record where in the warehouse each item was put away (`location_id`).

---

## Domain 5 — Customers & Sales

The core transactional domain. The two biggest tables in the database live here.

```
customer_segments
  └── customers
        └── customer_addresses

sales_channels
price_lists ──► price_list_items ──► product_variants
discounts

sales_orders  ◄── customers, channel, price_list, discount, warehouse, addresses
  └── sales_order_items  ◄── product_variants
        └── sales_return_items  ◄── sales_returns  ◄── sales_orders
```

### `customer_segments`
Grouping for pricing and marketing. e.g. `Retail`, `VIP`, `B2B Enterprise`, `Education`.

---

### `customers`
| Column | Type | Notes |
|---|---|---|
| segment_id | INT FK → customer_segments | |
| email | VARCHAR(200) UNIQUE | Login key |
| is_business | BOOLEAN | B2B vs retail |
| total_orders / total_spent | INT / NUMERIC | Denormalized for fast lookup |
| created_at | TIMESTAMPTZ | Signup date |

**Seeded:** ~208k customers (growth curve Jan 2024 → Dec 2025)

---

### `customer_addresses`
Multiple addresses per customer (Home, Work, Other).

| Column | Type | Notes |
|---|---|---|
| customer_id | INT FK → customers | |
| city_id | INT FK → cities | |
| country_id | INT FK → countries | |
| is_default | BOOLEAN | Primary address |

**Seeded:** ~415k addresses

---

### `price_lists` + `price_list_items`
Named price lists with per-variant prices. Different lists for Retail, Wholesale, B2B, Education.

```
price_lists: "Retail USD", "Wholesale USD", "B2B Partner USD"
price_list_items: price_list_id + variant_id + price + min_qty
```

`sales_orders.price_list_id` → which price list was applied at order time.

**Seeded:** 5 price lists, ~150k price items

---

### `discounts`
Promotional codes and campaigns.

| Column | Type | Notes |
|---|---|---|
| code | VARCHAR(50) | Promo code (nullable for automatic discounts) |
| discount_type | VARCHAR(20) | `PERCENT`, `FIXED`, `FREE_SHIPPING` |
| value | NUMERIC | % or $ amount |
| min_order_amount | NUMERIC | Minimum cart value |
| starts_at / ends_at | TIMESTAMPTZ | Campaign window |

**Seeded:** 4,000 discounts

---

### `sales_orders`
The central table of the entire schema. Almost every domain has a relationship here.

| Column | Type | Notes |
|---|---|---|
| order_number | VARCHAR(30) UNIQUE | e.g. `ORD-0000000001` |
| customer_id | INT FK → customers | |
| channel_id | INT FK → sales_channels | Web, App, Store, B2B... |
| price_list_id | INT FK → price_lists | |
| discount_id | INT FK → discounts | Applied coupon |
| billing_address_id | INT FK → customer_addresses | |
| shipping_address_id | INT FK → customer_addresses | |
| warehouse_id | INT FK → warehouses | Fulfillment source |
| currency_id | INT FK → currencies | |
| status | VARCHAR(20) | `PENDING`→`CONFIRMED`→`SHIPPED`→`DELIVERED` |
| subtotal / discount_amount / tax_amount / shipping_amount / total_amount | NUMERIC | |
| ordered_at | TIMESTAMPTZ | Includes seasonal patterns (Black Friday peaks) |

**Seeded:** ~1.79 million orders

---

### `sales_order_items`
| Column | Type | Notes |
|---|---|---|
| order_id | BIGINT FK → sales_orders | |
| variant_id | INT FK → product_variants | |
| qty | INT | |
| unit_price | NUMERIC(12,2) | Snapshot at time of order |
| discount_amount / tax_amount | NUMERIC | Per-line |
| line_total | NUMERIC GENERATED | `qty * unit_price - discount + tax` |

**Seeded:** ~6.27 million rows

---

### `sales_returns` + `sales_return_items`
```
sales_returns: return_number, order_id, customer_id, reason, status, total_refund
  └── sales_return_items: return_id, order_item_id, variant_id, qty_returned, condition, refund_amount
```

`condition` values: `GOOD`, `DAMAGED`, `UNSELLABLE` — determines whether item goes back to inventory.

---

## Domain 6 — Payments & Finance

```
payment_methods
  └── payments  ──► sales_orders

invoices  ──► sales_orders, customers
  ├── invoice_items  ──► sales_order_items
  └── credit_notes   ──► sales_returns

accounts  (chart of accounts, self-referencing tree)
  └── financial_transactions  (double-entry ledger)
```

### `payments`
One payment per order (usually). Status tracks the payment gateway lifecycle.

| Column | Type | Notes |
|---|---|---|
| order_id | BIGINT FK → sales_orders | |
| payment_method_id | INT FK → payment_methods | |
| status | VARCHAR(20) | `PENDING`→`AUTHORIZED`→`CAPTURED`→`REFUNDED` |
| transaction_ref | VARCHAR(200) | Gateway reference |
| paid_at | TIMESTAMPTZ | Null until captured |

**Seeded:** ~1.79 million payments

---

### `invoices` + `invoice_items`
Legal financial document issued per order.

| Column | Type | Notes |
|---|---|---|
| invoice_number | VARCHAR(30) UNIQUE | e.g. `INV-0000000001` |
| status | VARCHAR(20) | `DRAFT`→`ISSUED`→`PAID`→`VOID`→`OVERDUE` |
| due_date | DATE | Payment deadline |

**Seeded:** ~1.79 million invoices

---

### `accounts` (Chart of Accounts)
Self-referencing hierarchy. Standard accounting structure.

```
1000 Cash and Bank (ASSET)
  └── 1100 Accounts Receivable
  └── 1200 Inventory
2000 Accounts Payable (LIABILITY)
  └── 2100 Sales Tax Payable
4000 Sales Revenue (REVENUE)
  └── 4100 Product Revenue
5000 COGS (EXPENSE)
```

---

### `financial_transactions`
Double-entry bookkeeping. Every financial event creates at least 2 rows — one Debit, one Credit.

| Column | Type | Notes |
|---|---|---|
| account_id | INT FK → accounts | Which account |
| entry_type | CHAR(1) | `D` = Debit, `C` = Credit |
| amount | NUMERIC(14,2) | |
| reference_type | VARCHAR(50) | `invoice`, `payment`, `credit_note` |
| reference_id | BIGINT | ID in the referenced table |
| posted_at | TIMESTAMPTZ | |

**Key pattern:** For each order — Debit AR + Credit Revenue + Credit Tax Payable.
On payment — Debit Cash + Credit AR.

**Seeded:** ~7.2 million rows

---

### `credit_notes`
Issued when a return is approved. Reduces what the customer owes (or triggers a refund).

```
credit_notes.invoice_id → invoices   (which invoice is being credited)
credit_notes.return_id  → sales_returns  (which return caused it)
credit_notes.customer_id → customers
```

---

## Domain 7 — Logistics & Shipping

```
carriers
  └── shipping_methods  (carrier + service level + cost structure)
        └── shipments   ──► sales_orders, warehouses
              ├── shipment_items   ──► sales_order_items
              └── shipment_tracking  (event log: every status change)
```

### `shipments`
| Column | Type | Notes |
|---|---|---|
| shipment_number | VARCHAR(30) UNIQUE | e.g. `SHP-0000000001` |
| order_id | BIGINT FK → sales_orders | |
| carrier_id | INT FK → carriers | |
| shipping_method_id | INT FK → shipping_methods | |
| tracking_number | VARCHAR(100) | Carrier's reference |
| status | VARCHAR(20) | `PREPARING`→`DISPATCHED`→`IN_TRANSIT`→`DELIVERED` |
| actual_delivery | TIMESTAMPTZ | Null until delivered |

**Seeded:** ~1.59 million shipments

---

### `shipment_tracking`
Append-only event log. Each status change from the carrier creates a new row.

| Column | Type | Notes |
|---|---|---|
| shipment_id | BIGINT FK → shipments | |
| status | VARCHAR(30) | Human-readable status |
| location | VARCHAR(200) | City + facility |
| recorded_at | TIMESTAMPTZ | |

**Key pattern:** To get current status, take the latest `recorded_at` per `shipment_id`.
This is a classic `DISTINCT ON` or window function exercise.

**Seeded:** ~7.66 million events (avg 4–6 per shipment)

---

## Domain 8 — HR & Audit

### Staff Hierarchy
```
departments  (self-referencing: Sales → Customer Service)
  └── positions  (job titles within departments)
        └── employees
              └── employee_shifts  (daily schedule log)
```

### `employees`
| Column | Type | Notes |
|---|---|---|
| employee_code | VARCHAR(20) UNIQUE | e.g. `EMP-000001` |
| position_id | INT FK → positions | |
| warehouse_id | INT FK → warehouses | Primary location |
| hire_date / termination_date | DATE | Active period |
| salary | NUMERIC(12,2) | |

**Referenced by:** `inventory_movements.performed_by`, `audit_logs.performed_by`, `inventory_adjustments.approved_by`, `notifications.employee_id`

**Seeded:** 2,000 employees

---

### `audit_logs`
Every write operation on every major table is logged here. Never updated — only inserted.

| Column | Type | Notes |
|---|---|---|
| table_name | VARCHAR(100) | Which table was changed |
| record_id | BIGINT | PK of the changed row |
| action | CHAR(1) | `I` Insert, `U` Update, `D` Delete |
| old_data / new_data | JSONB | Before/after state |
| changed_fields | TEXT[] | Array of column names |
| performed_by | INT FK → employees | Who did it |
| performed_at | TIMESTAMPTZ | |
| ip_address | INET | |

**Key pattern:** JSONB columns + array columns = good for full-text and containment queries.

**Seeded:** ~8.4 million rows

---

### `notifications`
| Column | Type | Notes |
|---|---|---|
| customer_id | INT FK → customers | Nullable |
| employee_id | INT FK → employees | Nullable |
| type | VARCHAR(50) | `ORDER_STATUS`, `LOW_STOCK`, `PAYMENT_DUE`... |
| is_read | BOOLEAN | Partial index opportunity |
| reference_type / reference_id | VARCHAR / BIGINT | What triggered it |

Exactly one of `customer_id` or `employee_id` is populated per row.

**Seeded:** ~3.1 million rows

---

## Domain 9 — Time-Series Snapshots

Pre-aggregated tables. These exist to compare against computing the same metrics live from raw data — the core performance learning exercise.

### `daily_sales_summaries`
One row per warehouse × channel × day.

| Column | Notes |
|---|---|
| summary_date | The day |
| warehouse_id + channel_id | Dimensions |
| order_count / item_count | Volume |
| gross_revenue / discount_total / tax_total / net_revenue | Money |
| return_count / return_amount | Returns |
| new_customers | Acquisition |

**Exercise:** Write this live from `sales_orders` + `sales_order_items` and compare to reading this table.

**Seeded:** 146,000 rows (730 days × 20 warehouses × 10 channels)

---

### `monthly_inventory_snapshots`
Stock level per variant × warehouse at month-end. Useful for trend analysis without replaying 11M movements.

**Seeded:** ~1.9 million rows

---

### `customer_lifetime_value_log`
Monthly LTV recalculation per customer. Tracks how customer value evolves over time.

| Column | Notes |
|---|---|
| customer_id + calc_month | Key |
| total_orders / total_revenue / avg_order_value | Metrics |
| return_rate | Churn signal |
| ltv_score | Computed score |
| segment_id | Segment at time of calculation |

**Seeded:** ~840k rows

---

## Key Relationships Summary

| From | Column | To | Cardinality |
|---|---|---|---|
| products | brand_id | brands | Many → One |
| products | category_id | product_categories | Many → One |
| product_variants | product_id | products | Many → One |
| product_attribute_values | variant_id | product_variants | Many → One |
| product_attribute_values | attribute_id | product_attributes | Many → One |
| product_categories | parent_id | product_categories | Self-reference (tree) |
| inventory | variant_id + location_id | product_variants + warehouse_locations | Many → One (both) |
| inventory_movements | variant_id | product_variants | Many → One |
| inventory_movements | performed_by | employees | Many → One |
| purchase_orders | supplier_id | suppliers | Many → One |
| purchase_order_items | po_id | purchase_orders | Many → One |
| purchase_receipt_items | po_item_id | purchase_order_items | Many → One |
| supplier_products | supplier_id + variant_id | suppliers + product_variants | Many → Many junction |
| sales_orders | customer_id | customers | Many → One |
| sales_orders | warehouse_id | warehouses | Many → One |
| sales_orders | billing_address_id | customer_addresses | Many → One |
| sales_orders | discount_id | discounts | Many → One (nullable) |
| sales_order_items | order_id | sales_orders | Many → One |
| sales_order_items | variant_id | product_variants | Many → One |
| sales_returns | order_id | sales_orders | Many → One |
| sales_return_items | order_item_id | sales_order_items | Many → One |
| payments | order_id | sales_orders | Many → One |
| invoices | order_id | sales_orders | Many → One |
| invoice_items | invoice_id | invoices | Many → One |
| credit_notes | invoice_id | invoices | Many → One |
| credit_notes | return_id | sales_returns | Many → One |
| financial_transactions | account_id | accounts | Many → One |
| accounts | parent_id | accounts | Self-reference (tree) |
| shipments | order_id | sales_orders | Many → One |
| shipment_tracking | shipment_id | shipments | Many → One |
| shipping_methods | carrier_id | carriers | Many → One |
| employees | position_id | positions | Many → One |
| positions | department_id | departments | Many → One |
| departments | parent_id | departments | Self-reference (tree) |
| audit_logs | performed_by | employees | Many → One |
| notifications | customer_id | customers | Many → One (nullable) |
| notifications | employee_id | employees | Many → One (nullable) |
| daily_sales_summaries | warehouse_id + channel_id | warehouses + sales_channels | Many → One (both) |
| customer_lifetime_value_log | customer_id | customers | Many → One |

---

## Self-Referencing Tables (Trees)

These tables reference themselves to model hierarchies:

| Table | Column | What it models |
|---|---|---|
| `product_categories` | parent_id | Category tree (Laptops → Gaming Laptops) |
| `accounts` | parent_id | Chart of accounts hierarchy |
| `departments` | parent_id | Org chart (Executive → Sales → Customer Service) |

**Query pattern for full tree:**
```sql
WITH RECURSIVE cat_tree AS (
  SELECT id, name, parent_id, 0 AS depth
  FROM product_categories WHERE parent_id IS NULL
  UNION ALL
  SELECT c.id, c.name, c.parent_id, ct.depth + 1
  FROM product_categories c
  JOIN cat_tree ct ON c.parent_id = ct.id
)
SELECT * FROM cat_tree ORDER BY depth, name;
```

---

## Tables with GENERATED Columns

Computed columns stored on disk — queried like normal columns, never inserted manually.

| Table | Column | Formula |
|---|---|---|
| `inventory` | qty_available | `qty_on_hand - qty_reserved` |
| `inventory_adjustments` | qty_delta | `qty_after - qty_before` |
| `inventory_count_items` | qty_variance | `qty_counted - qty_system` |
| `purchase_order_items` | total_cost | `qty_ordered * unit_cost` |
| `sales_order_items` | line_total | `qty * unit_price - discount + tax` |
| `employee_shifts` | hours_worked | `EXTRACT(EPOCH FROM end_time - start_time) / 3600` |

---

## Indexes — What Exists and Why

Every FK column has an index. Additional indexes were added for common query patterns:

| Table | Index | Purpose |
|---|---|---|
| `products` | `(is_active) WHERE is_active=TRUE` | Partial — filter only live products |
| `customers` | `(is_active) WHERE is_active=TRUE` | Partial — active customers only |
| `sales_orders` | `(ordered_at, status)` | Date range + status filter together |
| `sales_orders` | `(customer_id)` | Customer order history |
| `inventory_movements` | `(reference_type, reference_id)` | Composite — lookup movements by source document |
| `inventory_movements` | `(performed_at)` | Time-range queries |
| `shipments` | `(tracking_number) WHERE NOT NULL` | Partial — only trackable shipments |
| `audit_logs` | `(table_name, record_id)` | Composite — history of a specific record |
| `notifications` | `(is_read) WHERE is_read=FALSE` | Partial — unread inbox query |
| `discounts` | `(is_active, ends_at)` | Active and not-yet-expired coupons |

---

## Row Count Summary

| Domain | Key Tables | Approx Rows |
|---|---|---|
| Reference | 5 tables | ~400 |
| Product Catalog | 8 tables | ~640k |
| Warehouse & Inventory | 8 tables | ~12.3M |
| Suppliers & Purchasing | 6 tables | ~190k |
| Customers & Sales | 10 tables | ~9M |
| Payments & Finance | 6 tables | ~10.8M |
| Logistics | 5 tables | ~10.8M |
| HR & Audit | 7 tables | ~9.6M |
| Snapshots | 3 tables | ~2.9M |
| **Total** | **61 tables** | **~59M** |
