#!/usr/bin/env bash
# Disposable Home Assistant instances for the BDD suite.
#
#   scripts/ha.sh up        start the fixture slots, the blueprint server and the
#                           sidecars; onboard each "ready" instance, add its household
#                           member and seed its past (idempotent)
#   scripts/ha.sh down      stop and DELETE every slot's state
#   scripts/ha.sh reset     down, then up: clean instances, fresh owner credentials
#   scripts/ha.sh status    what is running, on which version, at which URLs
#   scripts/ha.sh recycle <onboarding service>   replace one used onboarding
#                           instance with a never-set-up one (the BDD run calls this)
#
# Environment (all optional):
#   HA_VERSION       image tag to run (default below); replay a regression by
#                    running `HA_VERSION=<broken> scripts/ha.sh reset`, then the fixed tag
#   HA_PROJECT       compose project name (default attest-example-homeassistant); set a
#                    distinct one per worktree to run several suites side by side
#   HA_PORT_FRESH / HA_PORT_ONBOARDING / HA_PORT_READY   host ports (8123/8124/8125)
#   HA_PORT_ALT      host port forwarded to port 8196 inside `ready`, for the web-server-port
#                    scenario (default 8196; for any other HA_PROJECT, HA_PORT_FRESH + 9)
#   HA_PORT_MOCKS    host port of the mock-hardware page scenarios open (ha/sidecars/mock_control.py;
#                    default HA_PORT_FRESH + 8)
#   HA_PORT_OUTSIDE  host port of the reverse proxy that reaches `ready` "from outside the home"
#                    (ha/sidecars/outside-proxy.conf.template; default HA_PORT_FRESH + 7)
#   HA_ONBOARDING_INSTANCES   never-set-up instances to hand out (default 2)
#   HA_READY_INSTANCES        set-up instances to hand out (default BDD_SESSIONS, else 4:
#                    one per scenario scripts/bdd.mjs runs at once)
#   HA_PORT_POOL     first host port of the extra instances beyond the first of
#                    each kind (default HA_PORT_READY + 1); they take consecutive ports
#   DOCKER_CONTEXT   which Docker daemon to use (colima's is `colima`)
#
# Exit codes: 0 ok, 1 failure, 2 usage error, 3 state belongs to another version.
set -euo pipefail

# Pinned so runs are repeatable. Bump deliberately.
readonly DEFAULT_HA_VERSION='2026.11.0'

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
readonly SCRIPT_DIR REPO_ROOT
readonly COMPOSE_FILE="${REPO_ROOT}/ha/compose.yaml"
readonly PROJECT="${HA_PROJECT:-attest-example-homeassistant}"
# Host-side runtime state (owner credentials, the instance record), one dir per
# compose project so side-by-side projects never share credentials. Gitignored;
# tests/bdd/attest.server.ts reads it from the same path.
readonly STATE_DIR="${REPO_ROOT}/.ha/${PROJECT}"
readonly INSTANCE_FILE="${STATE_DIR}/instance.json"
# The extra instances' services, generated per `up` (their count is a setting).
readonly POOL_FILE="${STATE_DIR}/compose.pool.yaml"

log() { printf 'ha: %s\n' "$*" >&2; }
die() { log "error: $*"; exit 1; }

# The local AI and speech services (profile "ai") are the heaviest part of a
# project: a 7 GB model per project. HA_SKIP_AI=1 leaves them out of `up` for
# work that never touches voice or AI; every other command still sees them, so
# `down` removes whatever an earlier `up` started.
compose() {
  local files=(--file "${COMPOSE_FILE}")
  [ -f "${POOL_FILE}" ] && files+=(--file "${POOL_FILE}")
  local profile=(--profile ai)
  if [ "${1:-}" = up ] && [ -n "${HA_SKIP_AI:-}" ]; then profile=(); fi
  # ${a[@]+...}: bash 3.2 (macOS /bin/bash) treats an empty array as unset under set -u.
  docker compose --project-name "${PROJECT}" "${files[@]}" ${profile[@]+"${profile[@]}"} "$@"
}

# The version the existing state was created with, or nothing.
recorded_version() {
  [ -f "${INSTANCE_FILE}" ] || return 0
  sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' "${INSTANCE_FILE}" | head -n 1
}

# Settings for a command that acts on instances `up` already made (recycle):
# the version, ports and pool sizes come from what `up` recorded, never from
# this shell, so a recycle can never rebind a port or switch the HA release.
load_recorded() {
  [ -f "${INSTANCE_FILE}" ] || die "no instance record in ${INSTANCE_FILE}; run scripts/ha.sh up"
  eval "$(node -e '
    const r = JSON.parse(require("node:fs").readFileSync(process.argv[1], "utf8"));
    const port = (v) => { if (!Number.isInteger(v)) throw new Error(`bad port ${v}`); return v; };
    if (!/^[A-Za-z0-9._-]+$/.test(r.version)) throw new Error("bad version");
    if (!/^[0-9a-f.:]+$/i.test(r.bind ?? "0.0.0.0")) throw new Error("bad bind address");
    const lines = {
      HA_VERSION: r.version, HA_BIND: r.bind ?? "0.0.0.0",
      HA_PORT_FRESH: port(r.ports.fresh), HA_PORT_ONBOARDING: port(r.ports.onboarding),
      HA_PORT_READY: port(r.ports.ready), HA_PORT_ALT: port(r.ports.alt ?? 8196),
      HA_PORT_MOCKS: port(r.ports.mocks ?? r.ports.fresh + 8),
      HA_PORT_OUTSIDE: port(r.ports.outside ?? r.ports.fresh + 7),
    };
    for (const [k, v] of Object.entries(lines)) console.log(`export ${k}=${v}`);
  ' "${INSTANCE_FILE}")"
}

# --- Pools --------------------------------------------------------------------
#
# Scenarios run concurrently (Attest's session cap, 4 by default), and each one
# gets an instance of its own for as long as it runs: tests/bdd/instance-pool.ts
# hands them out. An onboarding instance can be used once (completing
# onboarding is the point); the run recycles it afterwards. A set-up instance
# is shared over time, never at the same time, so two scenarios never change
# the same demo light at once. The first instance of each kind is the classic
# slot (`onboarding`, `ready`) on its classic port.

pool_settings() {
  ONBOARDING_INSTANCES="${HA_ONBOARDING_INSTANCES:-2}"
  # One per scenario the parallel pass runs at once (scripts/bdd.mjs).
  READY_INSTANCES="${HA_READY_INSTANCES:-${BDD_SESSIONS:-4}}"
  POOL_PORT="${HA_PORT_POOL:-$((HA_PORT_READY + 1))}"
  local n
  for n in "${ONBOARDING_INSTANCES}" "${READY_INSTANCES}" "${POOL_PORT}"; do
    [[ "${n}" =~ ^[1-9][0-9]*$ ]] || { log "HA_ONBOARDING_INSTANCES, HA_READY_INSTANCES and HA_PORT_POOL must be positive integers"; exit 2; }
  done
}

# "<service> <port> <state dir>" per instance of a kind, first the classic one.
instances() {
  local kind="$1" count i port
  if [ "${kind}" = onboarding ]; then count="${ONBOARDING_INSTANCES}"; else count="${READY_INSTANCES}"; fi
  for ((i = 1; i <= count; i += 1)); do
    if [ "${i}" -eq 1 ]; then
      if [ "${kind}" = onboarding ]; then port="${HA_PORT_ONBOARDING}"; else port="${HA_PORT_READY}"; fi
      printf '%s %s %s\n' "${kind}" "${port}" "${STATE_DIR}"
    else
      # Extra onboarding instances first, then extra ready ones, from POOL_PORT up.
      if [ "${kind}" = onboarding ]; then port=$((POOL_PORT + i - 2)); else port=$((POOL_PORT + ONBOARDING_INSTANCES - 1 + i - 2)); fi
      printf '%s-%s %s %s/%s-%s\n' "${kind}" "${i}" "${port}" "${STATE_DIR}" "${kind}" "${i}"
    fi
  done
}

# Each extra instance is its kind's classic service with its own port and an
# anonymous volume (`recycle` throws it away with the container).
write_pool_file() {
  local kind service port _dir seed extras=''
  for kind in onboarding ready; do
    if [ "${kind}" = onboarding ]; then seed=fresh; else seed=ready; fi
    while read -r service port _dir; do
      [ "${service}" = "${kind}" ] && continue
      extras+="  ${service}:
    extends: { file: \"${COMPOSE_FILE}\", service: ${kind} }
    ports: !override [\"\${HA_BIND:-0.0.0.0}:${port}:8123\"]
    volumes: !override [\"/config\", \"${REPO_ROOT}/ha/config/${seed}:/seed:ro\"]
"
    done < <(instances "${kind}")
  done
  {
    echo '# Generated by scripts/ha.sh up; do not edit. Extra instances of each fixture kind.'
    # With one instance of each kind there are no extras, and compose rejects
    # a bare `services:` ("services must be a mapping").
    if [ -n "${extras}" ]; then printf 'services:\n%s' "${extras}"; else echo 'services: {}'; fi
  } >"${POOL_FILE}"
}

# JSON list of {service, port, state} for the instance record.
instances_json() {
  local kind="$1" first=1 service port dir rel
  printf '['
  while read -r service port dir; do
    [ "${first}" -eq 1 ] || printf ', '
    first=0
    # The state dir relative to .ha/<project>/ ("" for the classic instance).
    rel="${dir#"${STATE_DIR}"}"
    printf '{ "service": "%s", "port": %s, "state": "%s" }' "${service}" "${port}" "${rel#/}"
  done < <(instances "${kind}")
  printf ']'
}

# Onboard (first time only), add the household, seed the past: one instance.
prepare_ready() {
  local service="$1" port="$2" dir="$3" origin="http://127.0.0.1:$2"
  mkdir -p "${dir}"
  chmod 700 "${dir}"
  if [ -f "${dir}/owner.json" ]; then
    log "ready: slot=${service} already onboarded"
  else
    node "${SCRIPT_DIR}/ha-fixture.mjs" onboard "${origin}" "${dir}/owner.json"
  fi
  # Every run, not only after onboarding: it reconciles, so an instance
  # onboarded before Casey existed gains Casey without a reset.
  node "${SCRIPT_DIR}/ha-fixture.mjs" household "${origin}" "${dir}"
  # Also every run: it rewrites the same rows and extends them to now, so the
  # seeded past stays current on an instance kept up for days.
  node "${SCRIPT_DIR}/ha-fixture.mjs" seed "${origin}" "${dir}"
}

recycle_service() {
  local service="$1" port="$2" lock="${STATE_DIR}/recycle-$1.lock"
  # One recycle per instance at a time: the run may ask again while one from
  # an earlier pass is still booting. A lock whose process died is stale.
  if ! mkdir "${lock}" 2>/dev/null; then
    if kill -0 "$(cat "${lock}/pid" 2>/dev/null || echo 0)" 2>/dev/null; then
      log "recycle: ${service} is already being recycled"
      return 0
    fi
    rm -rf "${lock}"
    mkdir "${lock}"
  fi
  echo "$$" >"${lock}/pid"
  # shellcheck disable=SC2064 # the path is fixed now, on purpose
  trap "rm -rf '${lock}'" RETURN
  log "recycle: ${service} (:${port}) was set up; replacing it with a never-set-up instance"
  # stdin from /dev/null: callers loop over `read`, and docker would eat its input.
  compose rm --stop --force -v "${service}" </dev/null >/dev/null
  # The classic `onboarding` keeps its state in a named volume (compose.yaml).
  docker volume rm --force "${PROJECT}_${service}-config" </dev/null >/dev/null 2>&1 || true
  compose up --detach --wait --wait-timeout 300 "${service}" </dev/null || die "${service} did not become healthy after recycling"
  node "${SCRIPT_DIR}/ha-fixture.mjs" wait-fresh "http://127.0.0.1:${port}" </dev/null
}

# --- Mock peers (ha/sidecars/README.md) -------------------------------------
#
# Stand-ins for hardware and services Home Assistant talks to. Scenarios set
# Home Assistant up against them through its UI; `up` only makes sure each
# one is there and ready.

# The model the AI scenarios choose in Home Assistant's Ollama integration:
# a small tool-calling model, made repeatable (temperature 0, fixed seed) by
# ha/sidecars/ollama/Modelfile. Built from OLLAMA_BASE_MODEL, which is pulled
# once per machine into the shared ha-attest-ollama-models volume.
readonly OLLAMA_BASE_MODEL='qwen3:1.7b'
readonly OLLAMA_SUITE_MODEL='home-helper'

# Comma list of the `ready` instances' host ports. Mocks that keep state a
# scenario changes (a Z-Wave or Zigbee network, a voice device) run one copy
# per instance, named by that port, so concurrent scenarios never share one.
ready_ports_csv() {
  instances ready | awk '{printf "%s%s", (NR > 1 ? "," : ""), $2}'
}

# The outside proxy and the mock-hardware page sit at HA_PORT_FRESH + 7 and
# + 8 by default, inside the project's block of ten ports; the pool must not
# reach them.
check_mock_port() {
  local service port _dir
  while read -r service port _dir; do
    if [ "${port}" -eq "${HA_PORT_MOCKS}" ] || [ "${port}" -eq "${HA_PORT_ALT}" ] || [ "${port}" -eq "${HA_PORT_OUTSIDE}" ]; then
      log "${service} would take port ${port}, which the mock page, the port forward or the outside proxy uses; lower HA_READY_INSTANCES/HA_ONBOARDING_INSTANCES or set HA_PORT_POOL"
      exit 2
    fi
  done < <(instances onboarding; instances ready)
}

prepare_mocks() {
  if [ -n "${HA_SKIP_AI:-}" ]; then
    log 'mocks: HA_SKIP_AI set; local AI and speech services not started'
    return 0
  fi
  # Pull is a no-op once the shared volume has the model; create rebuilds the
  # tiny derived model (parameters only) so a Modelfile change takes effect.
  log "mocks: ollama model=${OLLAMA_SUITE_MODEL} (from ${OLLAMA_BASE_MODEL})"
  compose exec -T ollama ollama pull "${OLLAMA_BASE_MODEL}" </dev/null >/dev/null 2>&1 || die "ollama could not pull ${OLLAMA_BASE_MODEL}"
  compose exec -T ollama ollama create "${OLLAMA_SUITE_MODEL}" -f /modelfiles/Modelfile </dev/null >/dev/null 2>&1 || die "ollama could not create ${OLLAMA_SUITE_MODEL}"
  # Load it now: the first scenario would otherwise wait for the load.
  compose exec -T ollama ollama run "${OLLAMA_SUITE_MODEL}" --think=false 'Reply with OK.' </dev/null >/dev/null 2>&1 || die "ollama could not run ${OLLAMA_SUITE_MODEL}"
  # Compose waits for healthchecks. These three Wyoming services have none,
  # and may still be downloading models when their containers start.
  if [ -n "${ATTEST_EXAMPLE_INVOCATION:-}" ]; then
    compose exec -T ready python3 - <<'PYTHON' || die 'local speech services did not become ready'
import socket, time
deadline = time.monotonic() + 300
for host, port in [('piper', 10200), ('whisper', 10300), ('openwakeword', 10400)]:
    while True:
        try:
            with socket.create_connection((host, port), timeout=3):
                break
        except OSError:
            if time.monotonic() >= deadline:
                raise
            time.sleep(2)
PYTHON
  fi
}

cmd_up() {
  command -v docker >/dev/null || die 'docker not found (start colima: colima start)'
  docker info >/dev/null 2>&1 || die 'docker daemon unreachable (is colima running? check DOCKER_CONTEXT)'

  export HA_VERSION="${HA_VERSION:-${DEFAULT_HA_VERSION}}"
  export HA_PORT_FRESH="${HA_PORT_FRESH:-8123}"
  export HA_PORT_ONBOARDING="${HA_PORT_ONBOARDING:-8124}"
  export HA_PORT_READY="${HA_PORT_READY:-8125}"
  # 8196 is the port the scenario names. A side-by-side project takes the last
  # port of its block instead, so two projects never fight over it (the
  # driver asks ha-ui for the forwarded address; see home.ts originAtPort).
  if [ "${PROJECT}" = attest-example-homeassistant ]; then
    export HA_PORT_ALT="${HA_PORT_ALT:-8196}"
  else
    export HA_PORT_ALT="${HA_PORT_ALT:-$((HA_PORT_FRESH + 9))}"
  fi
  export HA_PORT_MOCKS="${HA_PORT_MOCKS:-$((HA_PORT_FRESH + 8))}"
  export HA_PORT_OUTSIDE="${HA_PORT_OUTSIDE:-$((HA_PORT_FRESH + 7))}"
  export HA_BIND="${HA_BIND:-0.0.0.0}"
  pool_settings
  check_mock_port
  MOCK_HOMES="$(ready_ports_csv)"
  export MOCK_HOMES

  local recorded
  recorded="$(recorded_version)"
  if [ -n "${recorded}" ] && [ "${recorded}" != "${HA_VERSION}" ]; then
    # HA migrates its storage forward on boot and cannot run a newer schema
    # backward, so silently reusing state across versions would test neither.
    log "state belongs to ${recorded}, not ${HA_VERSION}; run: HA_VERSION=${HA_VERSION} scripts/ha.sh reset"
    exit 3
  fi

  mkdir -p "${STATE_DIR}"
  chmod 700 "${REPO_ROOT}/.ha" "${STATE_DIR}"
  write_pool_file
  # External, so `down --volumes` keeps the downloaded models.
  local cache
  for cache in ha-attest-ollama-models ha-attest-piper-voices ha-attest-whisper-models; do
    docker volume inspect "${cache}" >/dev/null 2>&1 || docker volume create "${cache}" >/dev/null
  done
  log "starting: version=${HA_VERSION} project=${PROJECT} onboarding_instances=${ONBOARDING_INSTANCES} ready_instances=${READY_INSTANCES}"
  # --remove-orphans drops pool instances a smaller HA_*_INSTANCES no longer asks for.
  compose up --detach --wait --wait-timeout 300 --remove-orphans || die 'containers did not become healthy (scripts/ha.sh status, then docker compose logs)'

  node "${SCRIPT_DIR}/ha-fixture.mjs" wait-fresh "http://127.0.0.1:${HA_PORT_FRESH}"
  local service port dir state
  # An onboarding instance a previous run used is replaced, not reused.
  while read -r service port dir; do
    state="$(node "${SCRIPT_DIR}/ha-fixture.mjs" probe "http://127.0.0.1:${port}" </dev/null)"
    if [ "${state}" = fresh ]; then
      log "ready: slot=${service} origin=http://127.0.0.1:${port} state=fresh"
    else
      recycle_service "${service}" "${port}"
    fi
  done < <(instances onboarding)

  # The set-up instances are independent; prepare them side by side.
  local pids=() failed=0 pid
  while read -r service port dir; do
    prepare_ready "${service}" "${port}" "${dir}" </dev/null &
    pids+=("$!")
  done < <(instances ready)
  prepare_mocks &
  pids+=("$!")
  for pid in "${pids[@]}"; do wait "${pid}" || failed=1; done
  [ "${failed}" -eq 0 ] || die 'a ready instance or a mock could not be prepared (see the lines above)'

  cat >"${INSTANCE_FILE}" <<EOF
{
  "version": "${HA_VERSION}",
  "project": "${PROJECT}",
  "bind": "${HA_BIND}",
  "ports": { "fresh": ${HA_PORT_FRESH}, "onboarding": ${HA_PORT_ONBOARDING}, "ready": ${HA_PORT_READY}, "alt": ${HA_PORT_ALT}, "mocks": ${HA_PORT_MOCKS}, "outside": ${HA_PORT_OUTSIDE} },
  "pool": {
    "onboarding": $(instances_json onboarding),
    "ready": $(instances_json ready)
  }
}
EOF
  log "up: version=${HA_VERSION} fresh=:${HA_PORT_FRESH} onboarding=$(instances onboarding | awk '{printf "%s:%s ", $1, $2}')ready=$(instances ready | awk '{printf "%s:%s ", $1, $2}')"
  # Reachable from the HA containers only (compose network), not the host.
  log "up: blueprints=http://blueprints:8080/<name>.<tag>.yaml[?version=N] (tests/bdd/acceptance/fixtures/blueprints/)"
  log "up: sidecars mqtt=mosquitto:1883 mdns=\"Garden hub\" dhcp=shed-sensor port-forward=:${HA_PORT_ALT}->ready:8196 outside-proxy=:${HA_PORT_OUTSIDE}->ready:8123"
  log "up: mocks ollama=http://ollama:11434 (${OLLAMA_SUITE_MODEL}) zwave=ws://zwave:<ready port> zigbee=socket://zigbee:<ready port> voice=voice-device:<ready port> ir=ir-blaster:<ready port> (${MOCK_HOMES}) wake=openwakeword:10400 stt=whisper:10300 page=:${HA_PORT_MOCKS}"
}

cmd_recycle() {
  local wanted="${1:-}" service port _dir
  [[ "${wanted}" =~ ^onboarding(-[0-9]+)?$ ]] || { log "recycle takes an onboarding instance (onboarding, onboarding-2, ...), not '${wanted}'"; exit 2; }
  load_recorded
  pool_settings
  while read -r service port _dir; do
    if [ "${service}" = "${wanted}" ]; then
      recycle_service "${service}" "${port}"
      return 0
    fi
  done < <(instances onboarding)
  log "no onboarding instance named ${wanted} in this project"
  exit 2
}

cmd_down() {
  # Version and ports only matter to interpolate the compose files.
  export HA_VERSION="${HA_VERSION:-${DEFAULT_HA_VERSION}}"
  # --volumes is the point: the next `up` must boot never-onboarded instances.
  compose down --volumes --remove-orphans
  rm -rf "${STATE_DIR}"
  log "down: project=${PROJECT} state deleted"
}

cmd_status() {
  export HA_VERSION="${HA_VERSION:-$(recorded_version)}"
  export HA_VERSION="${HA_VERSION:-${DEFAULT_HA_VERSION}}"
  compose ps --format 'table {{.Service}}\t{{.Image}}\t{{.Status}}\t{{.Ports}}'
  if [ -f "${INSTANCE_FILE}" ]; then
    cat "${INSTANCE_FILE}"
  else
    log 'no instance record (not up)'
  fi
}

case "${1:-}" in
  up) cmd_up ;;
  down) cmd_down ;;
  reset) cmd_down; cmd_up ;;
  status) cmd_status ;;
  recycle) cmd_recycle "${2:-}" ;;
  *)
    sed -n '2,11p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//' >&2
    exit 2
    ;;
esac
