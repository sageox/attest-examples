#!/usr/bin/env bash
# Disposable Dokploy instances for the end-to-end suite.
#
#   fixture/dokploy.sh up                start every slot (idempotent), seed `ready`
#   fixture/dokploy.sh down [--keep-cache]   delete everything `up` created
#   fixture/dokploy.sh down <name|slot>  delete just those instances (e.g. ready-2)
#   fixture/dokploy.sh reset [all|fresh|onboarding|ready|<name>]
#                                        replace instances with brand new ones
#   fixture/dokploy.sh status            what runs, on which version and ports
#
# Every instance is a privileged docker:dind container with its own Docker
# daemon, so each gets its own Swarm, dokploy-network, Traefik and Dokploy
# stack, installed the way https://dokploy.com/install.sh does it.
#
# Slots:
#   fresh       never set up; read-only visits only
#   onboarding  never set up; a journey that creates the first admin consumes it
#   ready       first admin (Jordan) and member (Casey) created over the API,
#               plus a "Demo" project with a Postgres and the probe app
#
# Environment (all optional):
#   DOKPLOY_VERSION      release tag to run (default below)
#   DOKPLOY_IMAGE        run this image instead (e.g. dokploy/dokploy:local, built
#                        on the Docker daemon this script uses); it is copied into
#                        every instance
#   DOKPLOY_PROJECT      name suffix for containers and state (default e2e)
#   DOKPLOY_FRESH_INSTANCES / DOKPLOY_ONBOARDING_INSTANCES / DOKPLOY_READY_INSTANCES
#                        how many of each (default 1 / 1 / 2)
#   DOKPLOY_PORT_FRESH / DOKPLOY_PORT_ONBOARDING / DOKPLOY_PORT_READY
#                        first Dokploy UI host port of each slot (3100 / 3101 / 3110);
#                        further instances of a slot take consecutive ports
#   DOKPLOY_HTTP_PORT_OFFSET   Traefik HTTP host port = UI port + this (default 100)
#   DOKPLOY_BIND         host address the ports bind to (default 0.0.0.0; a browser
#                        in a separate VM reaches the host at its LAN address)
#   DOKPLOY_HOST         address shown by `status` (default: this machine's LAN IPv4)
#   DOKPLOY_STATE_DIR    where credentials and records go (default <e2e>/.dokploy)
#   DOKPLOY_DOCKER_CONTEXT   Docker context to use (default colima)
#   DOKPLOY_TRAEFIK_VERSION  Traefik the installer would start (default below)
#
# Exit codes: 0 ok, 1 failure, 2 usage error, 3 state belongs to another version.
set -euo pipefail

# The newest stable release when this was written; bump deliberately.
readonly DEFAULT_DOKPLOY_VERSION='v0.31.4'
# Keep in step with https://dokploy.com/install.sh.
readonly DEFAULT_TRAEFIK_VERSION='3.7.19'
readonly POSTGRES_IMAGE='postgres:16'
readonly DIND_IMAGE='docker:29-dind'
readonly REGISTRY_IMAGE='registry:2'

readonly PREFIX='attest-example-dokploy'
readonly PROJECT="${DOKPLOY_PROJECT:-e2e}"
# A full run owns its mirror and network too. Manual projects share theirs.
cache="${PREFIX}"
mirror_label="${PREFIX}.role=mirror"
network_label="${PREFIX}.role=network"
if [ -n "${ATTEST_EXAMPLE_INVOCATION:-}" ]; then
  cache="${PREFIX}-${PROJECT}"
  mirror_label="${PREFIX}.project=${PROJECT}"
  network_label="${mirror_label}"
fi
readonly MIRROR="${cache}-mirror"
readonly MIRROR_VOLUME="${cache}-mirror-data"
readonly NETWORK="${cache}-net"
readonly LABEL_PROJECT="${PREFIX}.project"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
E2E_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
readonly SCRIPT_DIR E2E_ROOT

readonly DOCKER_CONTEXT_NAME="${DOKPLOY_DOCKER_CONTEXT:-colima}"
readonly BIND="${DOKPLOY_BIND:-0.0.0.0}"
readonly IMAGE_OVERRIDE="${DOKPLOY_IMAGE:-}"
readonly VERSION="${DOKPLOY_VERSION:-${DEFAULT_DOKPLOY_VERSION}}"
readonly TRAEFIK_VERSION="${DOKPLOY_TRAEFIK_VERSION:-${DEFAULT_TRAEFIK_VERSION}}"
readonly STATE_DIR="${DOKPLOY_STATE_DIR:-${E2E_ROOT}/.dokploy}/${PROJECT}"
readonly RECORDS_DIR="${STATE_DIR}/instances"
readonly LOGS_DIR="${STATE_DIR}/logs"

# What instance.json and the container labels call the running release.
if [ -n "${IMAGE_OVERRIDE}" ]; then
  readonly VERSION_LABEL="${IMAGE_OVERRIDE}"
  readonly DOKPLOY_RUN_IMAGE="${IMAGE_OVERRIDE}"
else
  readonly VERSION_LABEL="${VERSION}"
  readonly DOKPLOY_RUN_IMAGE="dokploy/dokploy:${VERSION}"
fi

log() { printf 'dokploy: %s\n' "$*" >&2; }
die() { log "error: $*"; exit 1; }
usage_error() { log "error: $*"; exit 2; }

dk() { docker --context "${DOCKER_CONTEXT_NAME}" "$@"; }

validate_settings() {
  [[ "${PROJECT}" =~ ^[a-z0-9][a-z0-9-]*$ ]] || usage_error "DOKPLOY_PROJECT must be lowercase letters, digits and dashes: ${PROJECT}"
  [[ "${VERSION_LABEL}" =~ ^[A-Za-z0-9._:/-]+$ ]] || usage_error "unsafe version or image: ${VERSION_LABEL}"
  [[ "${BIND}" =~ ^[0-9a-fA-F.:]+$ ]] || usage_error "unsafe DOKPLOY_BIND: ${BIND}"
  command -v docker >/dev/null || die 'docker CLI not found'
  command -v node >/dev/null || die 'node not found (>= 22 is required)'
  command -v curl >/dev/null || die 'curl not found'
  dk info >/dev/null 2>&1 || die "Docker context '${DOCKER_CONTEXT_NAME}' is not reachable (is Colima running?)"
}

number_setting() {
  local value="$1" name="$2"
  [[ "${value}" =~ ^[0-9]+$ ]] || usage_error "${name} must be a number: ${value}"
  printf '%s' "${value}"
}

# One line per instance: name kind ui-port traefik-http-port
plan() {
  local offset kind count base i port
  offset="$(number_setting "${DOKPLOY_HTTP_PORT_OFFSET:-100}" DOKPLOY_HTTP_PORT_OFFSET)"
  for kind in fresh onboarding ready; do
    case "${kind}" in
      fresh) count="${DOKPLOY_FRESH_INSTANCES:-1}"; base="${DOKPLOY_PORT_FRESH:-3100}" ;;
      onboarding) count="${DOKPLOY_ONBOARDING_INSTANCES:-1}"; base="${DOKPLOY_PORT_ONBOARDING:-3101}" ;;
      ready) count="${DOKPLOY_READY_INSTANCES:-2}"; base="${DOKPLOY_PORT_READY:-3110}" ;;
    esac
    count="$(number_setting "${count}" "${kind} instance count")"
    base="$(number_setting "${base}" "${kind} port")"
    for ((i = 1; i <= count; i++)); do
      port=$((base + i - 1))
      printf '%s-%s %s %s %s\n' "${kind}" "${i}" "${kind}" "${port}" "$((port + offset))"
    done
  done
}

check_plan_ports() {
  local duplicated
  duplicated="$(plan | awk '{print $3; print $4}' | sort | uniq -d | tr '\n' ' ')"
  [ -z "${duplicated}" ] || usage_error "host ports used twice: ${duplicated}(adjust DOKPLOY_PORT_* or DOKPLOY_*_INSTANCES)"
}

container_name() { printf '%s-%s-%s' "${PREFIX}" "${PROJECT}" "$1"; }

# ready-1 keeps its credentials at the top of the state dir, so a single-instance
# consumer reads .dokploy/<project>/owner.json; the others get a directory.
instance_state_subdir() {
  case "$1" in
    ready-1 | fresh-* | onboarding-*) printf '' ;;
    *) printf '%s' "$1" ;;
  esac
}

instance_state_dir() {
  local sub
  sub="$(instance_state_subdir "$1")"
  if [ -z "${sub}" ]; then printf '%s' "${STATE_DIR}"; else printf '%s/%s' "${STATE_DIR}" "${sub}"; fi
}

# The host's address on the network the browser's microVM can route to.
# Prints nothing when none is found: loopback would point the VM at itself.
lan_host() {
  if [ -n "${DOKPLOY_HOST:-}" ]; then printf '%s' "${DOKPLOY_HOST}"; return; fi
  local iface address
  if command -v ipconfig >/dev/null 2>&1; then
    for iface in en0 en1; do
      address="$(ipconfig getifaddr "${iface}" 2>/dev/null || true)"
      if [ -n "${address}" ]; then printf '%s' "${address}"; return; fi
    done
  fi
  if command -v ip >/dev/null 2>&1; then
    address="$(ip -4 route get 1.1.1.1 2>/dev/null | awk '{ for (i = 1; i < NF; i++) if ($i == "src") { print $(i + 1); exit } }')"
    if [ -n "${address}" ]; then printf '%s' "${address}"; return; fi
  fi
}

# lan_host, or a stop with the fix: seeding needs an address the VM can reach.
reachable_host() {
  local host
  host="$(lan_host)"
  [ -n "${host}" ] || die 'no network address found for this host; set DOKPLOY_HOST to one the browser VM can reach'
  printf '%s' "${host}"
}

recorded_version() {
  [ -f "${STATE_DIR}/instance.json" ] || return 0
  sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' "${STATE_DIR}/instance.json" | head -n 1
}

assert_same_version() {
  local recorded
  recorded="$(recorded_version)"
  if [ -n "${recorded}" ] && [ "${recorded}" != "${VERSION_LABEL}" ]; then
    log "error: instances here run ${recorded}, not ${VERSION_LABEL}"
    log "run '$0 reset all' to replace them, or '$0 down' first"
    exit 3
  fi
}

ensure_mirror() {
  # Every instance has its own image store, so without this each one would pull
  # Dokploy, Postgres, Traefik and the probe image from Docker Hub again.
  dk network inspect "${NETWORK}" >/dev/null 2>&1 || dk network create --label "${network_label}" "${NETWORK}" >/dev/null
  if ! dk inspect "${MIRROR}" >/dev/null 2>&1; then
    dk volume create --label "${mirror_label}" "${MIRROR_VOLUME}" >/dev/null
    dk run -d --name "${MIRROR}" --network "${NETWORK}" --label "${mirror_label}" \
      -e REGISTRY_PROXY_REMOTEURL=https://registry-1.docker.io \
      -v "${MIRROR_VOLUME}:/var/lib/registry" "${REGISTRY_IMAGE}" >/dev/null
  elif [ "$(dk inspect -f '{{.State.Running}}' "${MIRROR}")" != true ]; then
    dk start "${MIRROR}" >/dev/null
  fi
  wait_until 30 'pull-through cache' dk exec "${MIRROR}" wget -qO /dev/null http://127.0.0.1:5000/v2/
}

wait_until() {
  local seconds="$1" what="$2"
  shift 2
  local deadline=$((SECONDS + seconds))
  until "$@" >/dev/null 2>&1; do
    [ "${SECONDS}" -lt "${deadline}" ] || { log "timed out after ${seconds}s waiting for ${what}"; return 1; }
    sleep 2
  done
}

remove_instance() {
  local name="$1" container
  container="$(container_name "${name}")"
  dk rm -f -v "${container}" >/dev/null 2>&1 || true
  dk volume rm -f "${container}-docker" >/dev/null 2>&1 || true
  rm -f "${RECORDS_DIR}/${name}.json"
  case "${name}" in ready-1 | fresh-* | onboarding-*) ;; *) rm -rf "${STATE_DIR:?}/${name}" ;; esac
}

# The remaining steps are install.sh's, run against the instance's own daemon.
install_dokploy() {
  local name="$1" ui_port="$2" container address release_tag_env=()
  container="$(container_name "${name}")"
  # -i: the secrets arrive on stdin.
  inner() { dk exec -i "${container}" "$@"; }

  wait_until 90 "${name} Docker daemon" inner docker info || return 1

  if [ -n "${IMAGE_OVERRIDE}" ]; then
    dk image inspect "${IMAGE_OVERRIDE}" >/dev/null 2>&1 || { log "image ${IMAGE_OVERRIDE} not found on context ${DOCKER_CONTEXT_NAME}"; return 1; }
    dk save "${IMAGE_OVERRIDE}" | inner docker load >/dev/null
  fi

  address="$(inner hostname -i | awk '{print $1}')"
  inner docker swarm init --advertise-addr "${address}" >/dev/null
  inner docker network create --driver overlay --attachable dokploy-network >/dev/null

  openssl rand -hex 24 | inner docker secret create dokploy_postgres_password - >/dev/null
  openssl rand -hex 32 | inner docker secret create dokploy_auth_secret - >/dev/null
  inner mkdir -p /etc/dokploy
  inner chmod 755 /etc/dokploy

  inner docker service create --name dokploy-postgres \
    --constraint 'node.role==manager' --network dokploy-network \
    --env POSTGRES_USER=dokploy --env POSTGRES_DB=dokploy \
    --secret source=dokploy_postgres_password,target=/run/secrets/postgres_password \
    --env POSTGRES_PASSWORD_FILE=/run/secrets/postgres_password \
    --mount type=volume,source=dokploy-postgres,target=/var/lib/postgresql/data \
    "${POSTGRES_IMAGE}" >/dev/null

  # install.sh pins RELEASE_TAG=latest for a release tag, so Dokploy does not
  # treat itself as a canary build; a locally built image is not a release.
  case "${VERSION_LABEL}" in
    v[0-9]*.[0-9]*.[0-9]* | "${IMAGE_OVERRIDE:-.}") release_tag_env=(-e RELEASE_TAG=latest) ;;
    *) release_tag_env=(-e "RELEASE_TAG=${VERSION_LABEL}") ;;
  esac
  inner docker service create --name dokploy --replicas 1 --network dokploy-network \
    --mount type=bind,source=/var/run/docker.sock,target=/var/run/docker.sock \
    --mount type=bind,source=/etc/dokploy,target=/etc/dokploy \
    --mount type=volume,source=dokploy,target=/root/.docker \
    --secret source=dokploy_postgres_password,target=/run/secrets/postgres_password \
    --secret source=dokploy_auth_secret,target=/run/secrets/dokploy_auth_secret \
    --publish published=3000,target=3000,mode=host \
    --update-parallelism 1 --update-order stop-first \
    --constraint 'node.role == manager' \
    "${release_tag_env[@]}" \
    -e POSTGRES_PASSWORD_FILE=/run/secrets/postgres_password \
    -e BETTER_AUTH_SECRET_FILE=/run/secrets/dokploy_auth_secret \
    "${DOKPLOY_RUN_IMAGE}" >/dev/null

  # Dokploy writes Traefik's config on boot; starting Traefik first would make
  # Docker create the bind-mount source as a directory.
  wait_until 240 "${name} Traefik config" inner test -f /etc/dokploy/traefik/traefik.yml || return 1
  inner docker run -d --name dokploy-traefik --restart always --network dokploy-network \
    -v /etc/dokploy/traefik/traefik.yml:/etc/traefik/traefik.yml \
    -v /etc/dokploy/traefik/dynamic:/etc/dokploy/traefik/dynamic \
    -v /var/run/docker.sock:/var/run/docker.sock:ro \
    -p 80:80/tcp -p 443:443/tcp -p 443:443/udp \
    "traefik:v${TRAEFIK_VERSION}" >/dev/null

  wait_until 240 "${name} /api/health" curl -fsS "http://127.0.0.1:${ui_port}/api/health" || return 1
}

write_record() {
  local name="$1" kind="$2" ui_port="$3" http_port="$4" seed_json="$5"
  mkdir -p "${RECORDS_DIR}"
  printf '{"name":"%s","kind":"%s","port":%s,"traefikPort":%s,"state":"%s","seed":%s}\n' \
    "${name}" "${kind}" "${ui_port}" "${http_port}" "$(instance_state_subdir "${name}")" "${seed_json}" \
    >"${RECORDS_DIR}/${name}.json"
}

boot_instance() {
  local name="$1" kind="$2" ui_port="$3" http_port="$4" container seed_json=null state
  container="$(container_name "${name}")"
  if [ -z "${ATTEST_EXAMPLE_INVOCATION:-}" ] || [ "${command}" = reset ]; then
    remove_instance "${name}"
  fi

  dk volume create --label "${LABEL_PROJECT}=${PROJECT}" "${container}-docker" >/dev/null
  # A port already taken on the host fails here, before anything else starts.
  dk run -d --name "${container}" --privileged --network "${NETWORK}" \
    --label "${LABEL_PROJECT}=${PROJECT}" --label "${PREFIX}.instance=${name}" \
    --label "${PREFIX}.kind=${kind}" --label "${PREFIX}.version=${VERSION_LABEL}" \
    -p "${BIND}:${ui_port}:3000" -p "${BIND}:${http_port}:80" \
    -v "${container}-docker:/var/lib/docker" \
    -e DOCKER_TLS_CERTDIR= \
    "${DIND_IMAGE}" \
    --registry-mirror="http://${MIRROR}:5000" --insecure-registry="${MIRROR}:5000" >/dev/null

  install_dokploy "${name}" "${ui_port}"

  if [ "${kind}" = ready ]; then
    state="$(instance_state_dir "${name}")"
    seed_json="$(node "${SCRIPT_DIR}/seed.mjs" ready --url "http://127.0.0.1:${ui_port}" \
      --traefik-port "${http_port}" --state-dir "${state}" --public-host "$(reachable_host)")"
  else
    [ "$(node "${SCRIPT_DIR}/seed.mjs" probe --url "http://127.0.0.1:${ui_port}")" = fresh ] \
      || { log "${name} is not a never-set-up Dokploy"; return 1; }
  fi
  write_record "${name}" "${kind}" "${ui_port}" "${http_port}" "${seed_json}"
}

assemble_instance_json() {
  node "${SCRIPT_DIR}/seed.mjs" assemble --state-dir "${STATE_DIR}" --project "${PROJECT}" \
    --version "${VERSION_LABEL}" --image "${DOKPLOY_RUN_IMAGE}" --bind "${BIND}"
}

instance_is_current() {
  local name="$1" container
  container="$(container_name "${name}")"
  [ -f "${RECORDS_DIR}/${name}.json" ] || return 1
  [ "$(dk inspect -f '{{.State.Running}}' "${container}" 2>/dev/null)" = true ] || return 1
  [ "$(dk inspect -f '{{index .Config.Labels "'"${PREFIX}"'.version"}}' "${container}" 2>/dev/null)" = "${VERSION_LABEL}" ]
}

# Boot the named instances (lines of the plan) at the same time. Reports the
# outcome in BOOT_FAILED rather than a return code: a caller that tests the
# return code (`|| die`) turns off `set -e` for everything below it, and the
# install steps rely on it to stop at the first failure.
BOOT_FAILED=0
boot_all() {
  local lines="$1" name kind ui http index=0
  local pids=() names=()
  mkdir -p "${LOGS_DIR}"
  while read -r name kind ui http; do
    [ -n "${name}" ] || continue
    log "booting ${name} (UI :${ui}, Traefik :${http})"
    (boot_instance "${name}" "${kind}" "${ui}" "${http}") >"${LOGS_DIR}/${name}.log" 2>&1 &
    pids+=("$!")
    names+=("${name}")
  done <<<"${lines}"
  for ((index = 0; index < ${#pids[@]}; index++)); do
    if wait "${pids[index]}"; then
      log "${names[index]} ready"
    else
      BOOT_FAILED=1
      log "${names[index]} FAILED; last lines of ${LOGS_DIR}/${names[index]}.log:"
      tail -n 15 "${LOGS_DIR}/${names[index]}.log" >&2
    fi
  done
  assemble_instance_json
}

cmd_up() {
  check_plan_ports
  assert_same_version
  mkdir -p "${STATE_DIR}" "${RECORDS_DIR}"
  chmod 700 "${STATE_DIR}"
  ensure_mirror
  local todo name kind ui http started=${SECONDS}
  todo=''
  while read -r name kind ui http; do
    if instance_is_current "${name}"; then
      log "${name} already up"
    else
      todo+="${name} ${kind} ${ui} ${http}"$'\n'
    fi
  done < <(plan)
  if [ -n "${todo}" ]; then
    boot_all "${todo}"
    [ "${BOOT_FAILED}" -eq 0 ] || die "some instances failed; logs are in ${LOGS_DIR}"
  fi
  log "up in $((SECONDS - started))s"
  cmd_status
}

cmd_down() {
  local keep_cache=${DOKPLOY_KEEP_CACHE:-} name
  if [ "${1:-}" = --keep-cache ]; then
    keep_cache=1
  elif [ -n "${1:-}" ]; then
    # Stop just these instances; the others and the cache stay.
    while read -r name _; do remove_instance "${name}"; log "removed ${name}"; done < <(resolve_targets "$1")
    assemble_instance_json
    return
  fi
  local ids volumes others
  ids="$(dk ps -aq --filter "label=${LABEL_PROJECT}=${PROJECT}")"
  # shellcheck disable=SC2086 # ids is a whitespace-separated list
  [ -z "${ids}" ] || dk rm -f -v ${ids} >/dev/null
  volumes="$(dk volume ls -q --filter "label=${LABEL_PROJECT}=${PROJECT}")"
  # shellcheck disable=SC2086
  [ -z "${volumes}" ] || dk volume rm -f ${volumes} >/dev/null
  rm -rf "${STATE_DIR}"
  rmdir "$(dirname "${STATE_DIR}")" 2>/dev/null || true

  # The cache and network are shared by every project on this machine; leave
  # them while another project still has instances.
  others="$(dk ps -aq --filter "label=${PREFIX}.kind")"
  if [ -z "${others}" ]; then
    if [ -z "${keep_cache}" ]; then
      dk rm -f -v "${MIRROR}" >/dev/null 2>&1 || true
      dk volume rm -f "${MIRROR_VOLUME}" >/dev/null 2>&1 || true
    fi
    dk network rm "${NETWORK}" >/dev/null 2>&1 || true
  fi
  log 'down: instances, volumes and state removed'
}

resolve_targets() {
  local target="${1:-all}" matched
  matched="$(plan | awk -v t="${target}" 't == "all" || $1 == t || $2 == t')"
  [ -n "${matched}" ] || usage_error "no instance matches '${target}' (use all, fresh, onboarding, ready or a name such as ready-2)"
  printf '%s\n' "${matched}"
}

cmd_reset() {
  check_plan_ports
  local target="${1:-all}" lines name started=${SECONDS}
  lines="$(resolve_targets "${target}")"
  if [ "${target}" = all ]; then
    # A different version may be intended: replace everything.
    while read -r name _; do remove_instance "${name}"; done < <(plan)
    rm -f "${STATE_DIR}/instance.json"
  else
    assert_same_version
  fi
  mkdir -p "${STATE_DIR}" "${RECORDS_DIR}"
  chmod 700 "${STATE_DIR}"
  ensure_mirror
  boot_all "${lines}"$'\n'
  [ "${BOOT_FAILED}" -eq 0 ] || die "reset failed; logs are in ${LOGS_DIR}"
  log "reset ${target} in $((SECONDS - started))s"
}

cmd_status() {
  local host name kind ui http container state
  host="$(lan_host)"
  host="${host:-<set DOKPLOY_HOST>}"
  printf 'project %s, version %s, docker context %s\n' "${PROJECT}" "${VERSION_LABEL}" "${DOCKER_CONTEXT_NAME}"
  printf '%-14s %-9s %-14s %-32s %s\n' INSTANCE STATE SETUP DOKPLOY-UI TRAEFIK-HTTP
  while read -r name kind ui http; do
    container="$(container_name "${name}")"
    state="$(dk inspect -f '{{.State.Status}}' "${container}" 2>/dev/null)" || state=absent
    printf '%-14s %-9s %-14s %-32s %s\n' "${name}" "${state}" \
      "$([ "${state}" = running ] && node "${SCRIPT_DIR}/seed.mjs" probe --url "http://127.0.0.1:${ui}" || echo -)" \
      "http://${host}:${ui}" "http://${host}:${http}"
  done < <(plan)
  dk stats --no-stream --format '{{.Name}} {{.MemUsage}} {{.CPUPerc}}' \
    $(dk ps -q --filter "label=${LABEL_PROJECT}=${PROJECT}") 2>/dev/null | sed 's/^/  mem  /' || true
}

main() {
  local command="${1:-}"
  [ "$#" -eq 0 ] || shift
  case "${command}" in
    up | down | reset | status) ;;
    -h | --help | help | '') sed -n '2,/^set -euo/p' "$0" | sed '$d; s/^# \{0,1\}//' ; exit 0 ;;
    *) usage_error "unknown command '${command}' (up, down, reset, status)" ;;
  esac
  if [ -n "${ATTEST_EXAMPLE_INVOCATION:-}" ]; then
    [ "${PROJECT}" = "${ATTEST_EXAMPLE_INVOCATION//-/}" ] || die 'wrong full-run project'
    # Register before touching Docker. Renaming workers to draining in down:all
    # atomically excludes even a detached reset that has not yet started.
    mkdir "${STATE_DIR}/workers/$$" || die 'fixture is closing'
    # Interrupted startup may still have parallel boot jobs.
    trap 'wait; exit 1' INT TERM
    trap 'rmdir "${STATE_DIR}/workers/$$" 2>/dev/null || rmdir "${STATE_DIR}/draining/$$" 2>/dev/null || true' EXIT
  fi
  validate_settings
  "cmd_${command}" "$@"
}

main "$@"
