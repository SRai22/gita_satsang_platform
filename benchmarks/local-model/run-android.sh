#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 3 || ! -f $1 || ! -f $2 ]]; then
  printf 'Usage: bash %s <Android llama-server> <GGUF model> <new output directory>\n' "$0" >&2
  exit 2
fi

runtime=$(realpath -- "$1")
model=$(realpath -- "$2")
mkdir -p -- "$(dirname -- "$3")"
mkdir -- "$3"
output=$(realpath -- "$3")
root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)
adb=("${ADB_BIN:-adb}" -d)
remote_port=18771
host_port=''
host_pid=''
phone_pid=''

"${adb[@]}" get-state > /dev/null
phone_dir=$("${adb[@]}" shell 'mktemp -d /data/local/tmp/satsang-bench.XXXXXX')
[[ "$phone_dir" =~ ^/data/local/tmp/satsang-bench\.[A-Za-z0-9]+$ ]]

cleanup() {
  local status=$? target='' cleaned=0
  trap - EXIT
  set +e
  if [[ ! "$phone_pid" =~ ^[0-9]+$ ]]; then
    phone_pid=$("${adb[@]}" shell "cat '$phone_dir/server.pid'" 2>/dev/null)
  fi
  if [[ "$phone_pid" =~ ^[0-9]+$ ]]; then
    target=$("${adb[@]}" shell "readlink /proc/$phone_pid/exe" 2>/dev/null)
    if [[ "$target" == "$phone_dir/llama-server" ]]; then
      "${adb[@]}" shell "kill '$phone_pid'"
    fi
  fi
  if [[ "$host_port" =~ ^[0-9]+$ ]]; then
    "${adb[@]}" forward --remove "tcp:$host_port" || cleaned=1
  fi
  if [[ "$host_pid" =~ ^[0-9]+$ ]]; then
    kill "$host_pid" 2>/dev/null
    wait "$host_pid" 2>/dev/null
  fi
  "${adb[@]}" shell "rm -r '$phone_dir' && test ! -e '$phone_dir'" || cleaned=1
  if [[ $cleaned -eq 0 ]]; then
    printf 'Temporary files and benchmark forwarding removed.\n' > "$output/cleanup.txt"
  else
    printf 'Cleanup needs verification for %s and host port %s.\n' "$phone_dir" "$host_port" >&2
    status=1
  fi
  exit "$status"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

sha256sum -- "$runtime" "$model" > "$output/artifacts.sha256"
model_sha=$(sha256sum -- "$model" | cut -d ' ' -f 1)
"${adb[@]}" push "$model" "$phone_dir/model.gguf"
phone_digest=$("${adb[@]}" shell "sha256sum '$phone_dir/model.gguf'")
[[ "$phone_digest" == "$model_sha "* ]]
"${adb[@]}" push "$runtime" "$phone_dir/llama-server"
"${adb[@]}" shell "chmod 700 '$phone_dir/llama-server'"
"${adb[@]}" shell 'getprop ro.product.model; getprop ro.build.version.release; settings get global airplane_mode_on; settings get global wifi_on' > "$output/device.txt"
"${adb[@]}" shell 'dumpsys battery | awk "/level:|temperature:/ {print}"' > "$output/battery-before.txt"

key=$(node -e 'process.stdout.write(require("node:crypto").randomBytes(32).toString("hex"))')
printf '%s\n' "$key" | "${adb[@]}" shell "umask 077; cat > '$phone_dir/api-key'"
host_port=$("${adb[@]}" forward tcp:0 "tcp:$remote_port")
[[ "$host_port" =~ ^[0-9]+$ ]]
start_ms=$(date +%s%3N)
"${adb[@]}" shell "echo \$\$ > '$phone_dir/server.pid'; exec '$phone_dir/llama-server' --host 127.0.0.1 --port '$remote_port' -m '$phone_dir/model.gguf' -ngl 0 -t 4 -c 2048 -b 128 -ub 128 -np 1 --api-key-file '$phone_dir/api-key' --no-agent --no-ui --no-ui-mcp-proxy" > "$output/server.log" 2>&1 &
host_pid=$!

ready=false
for ((attempt = 0; attempt < 60; attempt++)); do
  if curl --fail --silent --noproxy '*' --max-time 1 "http://127.0.0.1:$host_port/health" > "$output/health.json"; then
    ready=true
    break
  fi
  if ! kill -0 "$host_pid" 2>/dev/null; then
    tail -20 "$output/server.log" >&2
    exit 1
  fi
  sleep 1
done
[[ "$ready" == true ]] || { tail -20 "$output/server.log" >&2; exit 1; }
printf '%s\n' "$(( $(date +%s%3N) - start_ms ))" > "$output/load-ms.txt"
phone_pid=$("${adb[@]}" shell "cat '$phone_dir/server.pid'")
[[ "$phone_pid" =~ ^[0-9]+$ ]]

SATSANG_BENCHMARK_API_KEY="$key" node "$root/benchmarks/local-model/benchmark.cjs" local "$host_port" > "$output/results.json"
"${adb[@]}" shell "grep -E '^(VmHWM|VmRSS):' /proc/$phone_pid/status" > "$output/memory.txt"
"${adb[@]}" shell 'dumpsys battery | awk "/level:|temperature:/ {print}"' > "$output/battery-after.txt"
