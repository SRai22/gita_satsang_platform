#!/usr/bin/env bash
set -euo pipefail

backend_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
if [[ -z ${PG_BIN:-} ]] && command -v pg_config >/dev/null; then
    PG_BIN=$(pg_config --bindir)
fi
for tool in postgres initdb pg_ctl psql; do
    if ! command -v "${PG_BIN:+$PG_BIN/}$tool" >/dev/null; then
        echo "PostgreSQL server and client binaries are required. Set PG_BIN to their directory." >&2
        exit 1
    fi
done

workdir=$(mktemp -d /tmp/satsang-pg.XXXXXXXX)
cleanup() {
    local result=$?
    if [[ $result -ne 0 ]]; then
        for log in "$workdir"/{init,server,main,first,second}.log; do
            if [[ -f $log ]]; then
                tail -n 25 -- "$log" >&2
            fi
        done
    fi
    if [[ -s $workdir/data/postmaster.pid ]] &&
        ! "${PG_BIN:+$PG_BIN/}pg_ctl" -D "$workdir/data" -m fast -w -t 10 stop >/dev/null; then
        echo "Could not stop the temporary database in $workdir" >&2
        exit 1
    fi
    rm -rf -- "$workdir"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

"${PG_BIN:+$PG_BIN/}initdb" -D "$workdir/data" -U postgres --no-locale \
    --encoding=UTF8 --auth-local=trust --auth-host=reject >"$workdir/init.log" 2>&1
"${PG_BIN:+$PG_BIN/}pg_ctl" -D "$workdir/data" -l "$workdir/server.log" -w -t 10 \
    -o "-k $workdir -p 5432 -c listen_addresses='' -c statement_timeout=10000" start >/dev/null

psql_local=("${PG_BIN:+$PG_BIN/}psql" -X -w -q -v ON_ERROR_STOP=1 -h "$workdir" -p 5432 -U postgres -d postgres)
migrations=()
for migration in "$backend_dir"/migrations/*.sql; do
    migrations+=(-f "$migration")
done
"${psql_local[@]}" \
    -f "$backend_dir/tests/bootstrap.sql" \
    "${migrations[@]}" \
    -f "$backend_dir/tests/private_groups.sql" \
    -f "$backend_dir/tests/private_invites.sql" >"$workdir/main.log" 2>&1
echo "PASS: membership, tenant isolation, revocation, and private invitations"

"${psql_local[@]}" -v ready_file="$workdir/ready" \
    -f "$backend_dir/tests/revoke_first_admin.sql" >"$workdir/first.log" 2>&1 &
first_session=$!
for attempt in {1..100}; do
    if [[ -s $workdir/ready ]]; then
        break
    fi
    if ! kill -0 "$first_session" 2>/dev/null; then
        break
    fi
    sleep 0.05
done
if [[ ! -s $workdir/ready ]]; then
    echo "The first revocation did not reach the concurrent test." >&2
    exit 1
fi
PGAPPNAME=community-revoke-second "${psql_local[@]}" \
    -f "$backend_dir/tests/revoke_second_admin.sql" >"$workdir/second.log" 2>&1
wait "$first_session"
echo "PASS: concurrent admin revocation"
