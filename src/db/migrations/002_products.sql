-- ============================================================
-- DOMAIN 2: PRODUCT CATALOG
-- ============================================================

CREATE TABLE IF NOT EXISTS brands (
  id           SERIAL PRIMARY KEY,
  name         VARCHAR(100) NOT NULL UNIQUE,
  slug         VARCHAR(100) NOT NULL UNIQUE,
  country_id   INT          REFERENCES countries(id),
  website      VARCHAR(255),
  logo_url     VARCHAR(500),
  is_active    BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS product_categories (
  id           SERIAL PRIMARY KEY,
  parent_id    INT          REFERENCES product_categories(id),
  name         VARCHAR(150) NOT NULL,
  slug         VARCHAR(150) NOT NULL UNIQUE,
  description  TEXT,
  level        SMALLINT     NOT NULL DEFAULT 0,
  sort_order   INT          NOT NULL DEFAULT 0,
  is_active    BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_categories_parent ON product_categories(parent_id);

CREATE TABLE IF NOT EXISTS products (
  id                   SERIAL PRIMARY KEY,
  brand_id             INT          NOT NULL REFERENCES brands(id),
  category_id          INT          NOT NULL REFERENCES product_categories(id),
  uom_id               INT          NOT NULL REFERENCES units_of_measure(id),
  name                 VARCHAR(300) NOT NULL,
  slug                 VARCHAR(300) NOT NULL UNIQUE,
  description          TEXT,
  short_description    VARCHAR(500),
  model_number         VARCHAR(100),
  ean_code             VARCHAR(20),
  base_price           NUMERIC(12,2) NOT NULL,
  cost_price           NUMERIC(12,2),
  weight_kg            NUMERIC(8,3),
  is_active            BOOLEAN      NOT NULL DEFAULT TRUE,
  is_discontinued      BOOLEAN      NOT NULL DEFAULT FALSE,
  released_at          DATE,
  created_at           TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_products_brand    ON products(brand_id);
CREATE INDEX idx_products_category ON products(category_id);
CREATE INDEX idx_products_slug     ON products(slug);
CREATE INDEX idx_products_active   ON products(is_active) WHERE is_active = TRUE;

CREATE TABLE IF NOT EXISTS product_variants (
  id             SERIAL PRIMARY KEY,
  product_id     INT          NOT NULL REFERENCES products(id),
  sku            VARCHAR(100) NOT NULL UNIQUE,
  name           VARCHAR(300),
  color          VARCHAR(50),
  storage_gb     INT,
  ram_gb         INT,
  extra_label    VARCHAR(100),
  price_modifier NUMERIC(10,2) NOT NULL DEFAULT 0,
  weight_kg      NUMERIC(8,3),
  is_active      BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_variants_product ON product_variants(product_id);
CREATE INDEX idx_variants_sku     ON product_variants(sku);

CREATE TABLE IF NOT EXISTS product_attributes (
  id          SERIAL PRIMARY KEY,
  name        VARCHAR(100) NOT NULL UNIQUE,
  code        VARCHAR(50)  NOT NULL UNIQUE,
  data_type   VARCHAR(20)  NOT NULL DEFAULT 'string', -- string,number,boolean
  unit        VARCHAR(20),
  is_filterable BOOLEAN    NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS product_attribute_values (
  id           SERIAL PRIMARY KEY,
  variant_id   INT          NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
  attribute_id INT          NOT NULL REFERENCES product_attributes(id),
  value_text   VARCHAR(500),
  value_number NUMERIC(14,4),
  value_bool   BOOLEAN,
  UNIQUE (variant_id, attribute_id)
);
CREATE INDEX idx_attr_values_variant   ON product_attribute_values(variant_id);
CREATE INDEX idx_attr_values_attribute ON product_attribute_values(attribute_id);

CREATE TABLE IF NOT EXISTS product_images (
  id           SERIAL PRIMARY KEY,
  variant_id   INT          NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
  url          VARCHAR(500) NOT NULL,
  alt_text     VARCHAR(200),
  sort_order   SMALLINT     NOT NULL DEFAULT 0,
  is_primary   BOOLEAN      NOT NULL DEFAULT FALSE,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_images_variant ON product_images(variant_id);

CREATE TABLE IF NOT EXISTS product_reviews (
  id           SERIAL PRIMARY KEY,
  product_id   INT          NOT NULL REFERENCES products(id),
  customer_id  INT,                        -- FK added after customers table
  rating       SMALLINT     NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title        VARCHAR(200),
  body         TEXT,
  is_verified  BOOLEAN      NOT NULL DEFAULT FALSE,
  is_approved  BOOLEAN      NOT NULL DEFAULT TRUE,
  helpful_count INT         NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_reviews_product    ON product_reviews(product_id);
CREATE INDEX idx_reviews_rating     ON product_reviews(rating);
CREATE INDEX idx_reviews_created    ON product_reviews(created_at);
