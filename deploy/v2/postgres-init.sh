#!/bin/sh
# Runs only during initialization of the empty, dedicated V2 PostgreSQL volume.
set -eu
[ "$POSTGRES_USER" = og_v2_bootstrap ] && [ "$POSTGRES_DB" = postgres ]
for db in schedule gateway journal backoffice homework documents pen billing notifications; do
    APP_DB=$db
    APP_USER=$db
    APP_PASSWORD=$(printenv "OGV2_PG_$db")
    [ "${#APP_PASSWORD}" = 48 ]
    export APP_DB APP_USER APP_PASSWORD
    psql --no-psqlrc --quiet --set=ON_ERROR_STOP=on --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<'SQL'
\getenv app_db APP_DB
\getenv app_user APP_USER
\getenv app_password APP_PASSWORD
SELECT format('CREATE ROLE %I WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION PASSWORD %L', :'app_user', :'app_password') \gexec
SELECT format('CREATE DATABASE %I OWNER %I', :'app_db', :'app_user') \gexec
SELECT format('REVOKE ALL ON DATABASE %I FROM PUBLIC', :'app_db') \gexec
SQL
done
unset APP_PASSWORD
psql --no-psqlrc --quiet --set=ON_ERROR_STOP=on --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<'SQL'
REVOKE CONNECT ON DATABASE postgres FROM PUBLIC;
REVOKE CONNECT ON DATABASE template1 FROM PUBLIC;
SQL
printf '%s\n' 'nine scoped databases provisioned' > "$PGDATA/.og-v2-initialized"
