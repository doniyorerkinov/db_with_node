-- ============================================================
-- DOMAIN 6: PAYMENTS & FINANCE
-- ============================================================

CREATE TABLE IF NOT EXISTS payment_methods (
  id           SERIAL PRIMARY KEY,
  code         VARCHAR(20)  NOT NULL UNIQUE,
  name         VARCHAR(100) NOT NULL,
  method_type  VARCHAR(30)  NOT NULL, -- 'CARD','CASH','BANK_TRANSFER','WALLET','CRYPTO','COD'
  is_active    BOOLEAN      NOT NULL DEFAULT TRUE,
  fee_pct      NUMERIC(5,4) NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS payments (
  id               BIGSERIAL    PRIMARY KEY,
  order_id         BIGINT       NOT NULL REFERENCES sales_orders(id),
  payment_method_id INT         NOT NULL REFERENCES payment_methods(id),
  currency_id      INT          NOT NULL REFERENCES currencies(id),
  amount           NUMERIC(14,2) NOT NULL,
  status           VARCHAR(20)  NOT NULL DEFAULT 'PENDING', -- 'PENDING','AUTHORIZED','CAPTURED','FAILED','REFUNDED'
  transaction_ref  VARCHAR(200),
  gateway_response JSONB,
  paid_at          TIMESTAMPTZ,
  created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_payments_order   ON payments(order_id);
CREATE INDEX idx_payments_status  ON payments(status);
CREATE INDEX idx_payments_date    ON payments(created_at);
CREATE INDEX idx_payments_method  ON payments(payment_method_id);

CREATE TABLE IF NOT EXISTS invoices (
  id               BIGSERIAL    PRIMARY KEY,
  invoice_number   VARCHAR(30)  NOT NULL UNIQUE,
  order_id         BIGINT       NOT NULL REFERENCES sales_orders(id),
  customer_id      INT          NOT NULL REFERENCES customers(id),
  currency_id      INT          NOT NULL REFERENCES currencies(id),
  status           VARCHAR(20)  NOT NULL DEFAULT 'DRAFT', -- 'DRAFT','ISSUED','PAID','VOID','OVERDUE'
  subtotal         NUMERIC(14,2) NOT NULL DEFAULT 0,
  tax_amount       NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_amount     NUMERIC(14,2) NOT NULL DEFAULT 0,
  due_date         DATE,
  issued_at        TIMESTAMPTZ,
  paid_at          TIMESTAMPTZ,
  created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_invoices_order    ON invoices(order_id);
CREATE INDEX idx_invoices_customer ON invoices(customer_id);
CREATE INDEX idx_invoices_status   ON invoices(status);
CREATE INDEX idx_invoices_date     ON invoices(created_at);

CREATE TABLE IF NOT EXISTS invoice_items (
  id               BIGSERIAL    PRIMARY KEY,
  invoice_id       BIGINT       NOT NULL REFERENCES invoices(id),
  order_item_id    BIGINT       REFERENCES sales_order_items(id),
  variant_id       INT          REFERENCES product_variants(id),
  description      VARCHAR(300) NOT NULL,
  qty              INT          NOT NULL DEFAULT 1,
  unit_price       NUMERIC(12,2) NOT NULL,
  tax_rate         NUMERIC(6,4)  NOT NULL DEFAULT 0,
  tax_amount       NUMERIC(12,2) NOT NULL DEFAULT 0,
  line_total       NUMERIC(14,2) NOT NULL
);
CREATE INDEX idx_invoice_items_invoice ON invoice_items(invoice_id);

CREATE TABLE IF NOT EXISTS credit_notes (
  id               SERIAL PRIMARY KEY,
  credit_number    VARCHAR(30)  NOT NULL UNIQUE,
  invoice_id       BIGINT       NOT NULL REFERENCES invoices(id),
  return_id        INT          REFERENCES sales_returns(id),
  customer_id      INT          NOT NULL REFERENCES customers(id),
  amount           NUMERIC(14,2) NOT NULL,
  reason           VARCHAR(200) NOT NULL,
  status           VARCHAR(20)  NOT NULL DEFAULT 'ISSUED', -- 'ISSUED','APPLIED','VOID'
  created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_credit_notes_invoice  ON credit_notes(invoice_id);
CREATE INDEX idx_credit_notes_customer ON credit_notes(customer_id);

CREATE TABLE IF NOT EXISTS accounts (
  id           SERIAL PRIMARY KEY,
  code         VARCHAR(20)  NOT NULL UNIQUE,
  name         VARCHAR(200) NOT NULL,
  account_type VARCHAR(30)  NOT NULL, -- 'ASSET','LIABILITY','EQUITY','REVENUE','EXPENSE'
  parent_id    INT          REFERENCES accounts(id),
  is_active    BOOLEAN      NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS financial_transactions (
  id               BIGSERIAL    PRIMARY KEY,
  account_id       INT          NOT NULL REFERENCES accounts(id),
  reference_type   VARCHAR(50)  NOT NULL, -- 'invoice','payment','credit_note','adjustment'
  reference_id     BIGINT       NOT NULL,
  entry_type       CHAR(1)      NOT NULL CHECK (entry_type IN ('D','C')), -- Debit/Credit
  amount           NUMERIC(14,2) NOT NULL,
  currency_id      INT          NOT NULL REFERENCES currencies(id),
  description      VARCHAR(500),
  posted_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_fin_tx_account   ON financial_transactions(account_id);
CREATE INDEX idx_fin_tx_ref       ON financial_transactions(reference_type, reference_id);
CREATE INDEX idx_fin_tx_date      ON financial_transactions(posted_at);
CREATE INDEX idx_fin_tx_type      ON financial_transactions(entry_type);
