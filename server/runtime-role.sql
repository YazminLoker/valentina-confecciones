-- Ejecutar como propietario después de schema.sql. Asignar contraseña mediante el panel/psql; no guardar secretos aquí.
DO $$ BEGIN IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname='valentina_api') THEN CREATE ROLE valentina_api LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT; END IF; END $$;
GRANT USAGE ON SCHEMA valentina TO valentina_api;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA valentina TO valentina_api;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA valentina TO valentina_api;
DO $$ DECLARE t record; BEGIN FOR t IN SELECT tablename FROM pg_tables WHERE schemaname='valentina' LOOP
EXECUTE format('DROP POLICY IF EXISTS backend_only ON valentina.%I',t.tablename);
EXECUTE format('CREATE POLICY backend_only ON valentina.%I TO valentina_api USING (true) WITH CHECK (true)',t.tablename);
END LOOP; END $$;
ALTER ROLE valentina_api SET search_path TO valentina;
