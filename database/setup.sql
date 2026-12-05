-- Runs all database steps in order:
--   psql -U postgres -f setup.sql
\set ON_ERROR_STOP on
\ir 01_create_database.sql
\c e11_health
\ir 02_schema_and_data.sql
\ir 03_verify.sql
