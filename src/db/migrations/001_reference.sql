-- ============================================================
-- DOMAIN 1: REFERENCE / LOOKUP TABLES
-- ============================================================

CREATE TABLE IF NOT EXISTS countries (
  id          SERIAL PRIMARY KEY,
  code        CHAR(2)      NOT NULL UNIQUE,
  name        VARCHAR(100) NOT NULL,
  phone_code  VARCHAR(10),
  is_active   BOOLEAN      NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS cities (
  id          SERIAL PRIMARY KEY,
  country_id  INT          NOT NULL REFERENCES countries(id),
  name        VARCHAR(100) NOT NULL,
  state       VARCHAR(100),
  postal_code VARCHAR(20),
  latitude    NUMERIC(9,6),
  longitude   NUMERIC(9,6)
);
CREATE INDEX idx_cities_country ON cities(country_id);

CREATE TABLE IF NOT EXISTS currencies (
  id            SERIAL PRIMARY KEY,
  code          CHAR(3)      NOT NULL UNIQUE,
  name          VARCHAR(50)  NOT NULL,
  symbol        VARCHAR(5)   NOT NULL,
  exchange_rate NUMERIC(12,6) NOT NULL DEFAULT 1.0,
  is_active     BOOLEAN      NOT NULL DEFAULT TRUE,
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS units_of_measure (
  id           SERIAL PRIMARY KEY,
  code         VARCHAR(20)  NOT NULL UNIQUE,
  name         VARCHAR(50)  NOT NULL,
  unit_type    VARCHAR(30)  NOT NULL -- 'weight','volume','length','count'
);

CREATE TABLE IF NOT EXISTS tax_rates (
  id           SERIAL PRIMARY KEY,
  country_id   INT          REFERENCES countries(id),
  name         VARCHAR(100) NOT NULL,
  rate         NUMERIC(6,4) NOT NULL,  -- e.g. 0.2000 = 20%
  tax_type     VARCHAR(30)  NOT NULL,  -- 'VAT','GST','SALES_TAX'
  is_active    BOOLEAN      NOT NULL DEFAULT TRUE,
  effective_from DATE        NOT NULL,
  effective_to   DATE
);
CREATE INDEX idx_tax_rates_country ON tax_rates(country_id);
