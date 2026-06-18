-- ============================================================
-- DOMAIN 8: HR / STAFF & AUDIT
-- ============================================================

CREATE TABLE IF NOT EXISTS departments (
  id           SERIAL PRIMARY KEY,
  name         VARCHAR(100) NOT NULL UNIQUE,
  code         VARCHAR(20)  NOT NULL UNIQUE,
  parent_id    INT          REFERENCES departments(id)
);

CREATE TABLE IF NOT EXISTS positions (
  id            SERIAL PRIMARY KEY,
  department_id INT          NOT NULL REFERENCES departments(id),
  title         VARCHAR(100) NOT NULL,
  level         SMALLINT     NOT NULL DEFAULT 1,
  is_active     BOOLEAN      NOT NULL DEFAULT TRUE
);
CREATE INDEX idx_positions_dept ON positions(department_id);

CREATE TABLE IF NOT EXISTS employees (
  id             SERIAL PRIMARY KEY,
  position_id    INT          NOT NULL REFERENCES positions(id),
  warehouse_id   INT          REFERENCES warehouses(id),
  employee_code  VARCHAR(20)  NOT NULL UNIQUE,
  first_name     VARCHAR(100) NOT NULL,
  last_name      VARCHAR(100) NOT NULL,
  email          VARCHAR(150) NOT NULL UNIQUE,
  phone          VARCHAR(30),
  hire_date      DATE         NOT NULL,
  termination_date DATE,
  salary         NUMERIC(12,2),
  is_active      BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_employees_position  ON employees(position_id);
CREATE INDEX idx_employees_warehouse ON employees(warehouse_id);

CREATE TABLE IF NOT EXISTS employee_shifts (
  id            BIGSERIAL    PRIMARY KEY,
  employee_id   INT          NOT NULL REFERENCES employees(id),
  warehouse_id  INT          REFERENCES warehouses(id),
  shift_date    DATE         NOT NULL,
  shift_type    VARCHAR(20)  NOT NULL DEFAULT 'REGULAR', -- 'REGULAR','OVERTIME','HOLIDAY'
  start_time    TIME         NOT NULL,
  end_time      TIME         NOT NULL,
  hours_worked  NUMERIC(5,2) GENERATED ALWAYS AS (
    ROUND(CAST(EXTRACT(EPOCH FROM (end_time - start_time)) / 3600.0 AS NUMERIC), 2)
  ) STORED,
  UNIQUE (employee_id, shift_date, start_time)
);
CREATE INDEX idx_shifts_employee ON employee_shifts(employee_id);
CREATE INDEX idx_shifts_date     ON employee_shifts(shift_date);
CREATE INDEX idx_shifts_warehouse ON employee_shifts(warehouse_id);

-- Back-fill performed_by on inventory_movements
ALTER TABLE inventory_movements
  ADD CONSTRAINT fk_movements_employee
  FOREIGN KEY (performed_by) REFERENCES employees(id);

ALTER TABLE inventory_adjustments
  ADD CONSTRAINT fk_adjustments_employee
  FOREIGN KEY (approved_by) REFERENCES employees(id);

ALTER TABLE inventory_counts
  ADD CONSTRAINT fk_counts_employee
  FOREIGN KEY (created_by) REFERENCES employees(id);

CREATE TABLE IF NOT EXISTS audit_logs (
  id             BIGSERIAL    PRIMARY KEY,
  table_name     VARCHAR(100) NOT NULL,
  record_id      BIGINT       NOT NULL,
  action         CHAR(1)      NOT NULL CHECK (action IN ('I','U','D')), -- Insert/Update/Delete
  old_data       JSONB,
  new_data       JSONB,
  changed_fields TEXT[],
  performed_by   INT          REFERENCES employees(id),
  performed_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  ip_address     INET,
  session_id     VARCHAR(100)
);
CREATE INDEX idx_audit_table    ON audit_logs(table_name, record_id);
CREATE INDEX idx_audit_date     ON audit_logs(performed_at);
CREATE INDEX idx_audit_employee ON audit_logs(performed_by);
CREATE INDEX idx_audit_action   ON audit_logs(action);

CREATE TABLE IF NOT EXISTS notifications (
  id              BIGSERIAL    PRIMARY KEY,
  customer_id     INT          REFERENCES customers(id),
  employee_id     INT          REFERENCES employees(id),
  type            VARCHAR(50)  NOT NULL, -- 'ORDER_STATUS','LOW_STOCK','PAYMENT_DUE','SHIPMENT_UPDATE'
  title           VARCHAR(200) NOT NULL,
  body            TEXT,
  is_read         BOOLEAN      NOT NULL DEFAULT FALSE,
  reference_type  VARCHAR(50),
  reference_id    BIGINT,
  sent_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_notifications_customer  ON notifications(customer_id) WHERE customer_id IS NOT NULL;
CREATE INDEX idx_notifications_employee  ON notifications(employee_id) WHERE employee_id IS NOT NULL;
CREATE INDEX idx_notifications_unread    ON notifications(is_read) WHERE is_read = FALSE;
CREATE INDEX idx_notifications_date      ON notifications(sent_at);

CREATE TABLE IF NOT EXISTS system_events (
  id            BIGSERIAL    PRIMARY KEY,
  event_type    VARCHAR(100) NOT NULL,
  status        VARCHAR(20)  NOT NULL DEFAULT 'SUCCESS', -- 'SUCCESS','FAILURE','WARNING'
  payload       JSONB,
  duration_ms   INT,
  error_message TEXT,
  triggered_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_sys_events_type   ON system_events(event_type);
CREATE INDEX idx_sys_events_status ON system_events(status);
CREATE INDEX idx_sys_events_date   ON system_events(triggered_at);
