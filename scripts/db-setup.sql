-- Portalyx database bootstrap
-- Idempotent. Run with: sudo -n -u postgres psql -f scripts/db-setup.sql
-- Adjust passwords before running in any non-dev environment.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'portalyx') THEN
    CREATE ROLE portalyx WITH LOGIN PASSWORD 'portalyx_dev';
  ELSE
    ALTER ROLE portalyx WITH LOGIN PASSWORD 'portalyx_dev';
  END IF;
END$$;

SELECT 'CREATE DATABASE portalyx OWNER portalyx'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'portalyx')\gexec

GRANT ALL PRIVILEGES ON DATABASE portalyx TO portalyx;
ALTER SCHEMA public OWNER TO portalyx;
GRANT ALL ON SCHEMA public TO portalyx;
