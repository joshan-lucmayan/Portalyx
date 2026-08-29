-- Portalyx test database bootstrap. Idempotent.
-- Run with: sudo -n -u postgres psql -f scripts/db-setup-test.sql

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'portalyx_test') THEN
    CREATE ROLE portalyx_test WITH LOGIN PASSWORD 'portalyx_test';
  ELSE
    ALTER ROLE portalyx_test WITH LOGIN PASSWORD 'portalyx_test';
  END IF;
END$$;

SELECT 'CREATE DATABASE portalyx_test OWNER portalyx_test'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'portalyx_test')\gexec

GRANT ALL PRIVILEGES ON DATABASE portalyx_test TO portalyx_test;
ALTER SCHEMA public OWNER TO portalyx_test;
GRANT ALL ON SCHEMA public TO portalyx_test;
