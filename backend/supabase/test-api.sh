#!/usr/bin/env bash
set -euo pipefail
umask 077

backend_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
repo_dir=$(cd -- "$backend_dir/../.." && pwd)
build_dir="$repo_dir/.build/supabase-api"
cli=${SUPABASE_CLI:-supabase}
if ! command -v "$cli" >/dev/null; then
    echo "Install the Supabase CLI or set SUPABASE_CLI to its executable path." >&2
    exit 1
fi

# Keep CLI state separate from any projects already configured on this machine.
export SUPABASE_HOME="$build_dir/cli-home"
export SUPABASE_TELEMETRY_DISABLED=1 SUPABASE_NO_UPDATE_NOTIFIER=1 SUPABASE_EXPERIMENTAL_STACK_ENABLED=true
unset SUPABASE_ACCESS_TOKEN
mkdir -p "$build_dir"
workdir=$(mktemp -d "$build_dir/run.XXXXXXXX")
stack_name="${workdir##*/}"
stack_args=(--workdir "$workdir" --stack "$stack_name")
start_attempted=false
cleanup() {
    if $start_attempted && ! "$cli" stack destroy "${stack_args[@]}" --yes >/dev/null; then
        echo "Could not remove test stack $stack_name. Its work directory is $workdir." >&2
        exit 1
    fi
    rm -rf -- "$workdir"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

mkdir -p "$workdir/supabase/migrations"
cp "$backend_dir"/migrations/*.sql "$workdir/supabase/migrations/"
cat >"$workdir/supabase/config.toml" <<'EOF'
project_id = "satsang-api-test"
[api]
schemas = ["public"]
[db.seed]
enabled = false
[auth.email]
enable_confirmations = true
[experimental]
stack = true
EOF

version=$("$cli" --version)
printf 'Supabase CLI %s (native stack)\n' "$version"
start_attempted=true
"$cli" stack start "${stack_args[@]}" --runtime native \
    --exclude realtime,storage,functions,studio,mail,analytics,pooler \
    --preparation on-demand --eager --output-format json >"$workdir/start.json"
node "$backend_dir/tests/private-groups-api.mjs" <"$workdir/start.json"
