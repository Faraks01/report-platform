CREATE TABLE IF NOT EXISTS mock_sales_records (
  id bigserial PRIMARY KEY,
  sale_date date NOT NULL,
  product text NOT NULL,
  revenue integer NOT NULL,
  orders integer NOT NULL,
  units integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

TRUNCATE TABLE mock_sales_records;

WITH months AS (
  SELECT generate_series(date '2024-01-01', date '2026-12-01', interval '1 month')::date AS month_start
),
products AS (
  SELECT * FROM (VALUES
    ('Electronics', 5200, 900, 280),
    ('Clothing', 2900, 780, 820),
    ('Books', 1400, 520, 1200),
    ('Food', 1900, 640, 1500)
  ) AS t(product, revenue_base, orders_base, units_base)
)
INSERT INTO mock_sales_records (sale_date, product, revenue, orders, units)
SELECT
  month_start,
  product,
  revenue_base + ((extract(year FROM month_start)::int - 2024) * 700) + (extract(month FROM month_start)::int * 90),
  orders_base + ((extract(year FROM month_start)::int - 2024) * 40) + (extract(month FROM month_start)::int * 8),
  units_base + ((extract(year FROM month_start)::int - 2024) * 60) + (extract(month FROM month_start)::int * 15)
FROM months
CROSS JOIN products;
