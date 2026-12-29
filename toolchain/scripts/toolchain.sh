#!/bin/bash
##################################
#### Toolchain Launch Script
##################################

### Entrypoint of the toolchain docker image launched using docker compose.
### This script sets up everything needed by the toolchain to work and generate content.
### Check Env Vars, Launch ArangoDB docker images, Launch arangoproxy and site containers, generate content

### SETUP
#### Check/set env vars, install requirements

: > /home/toolchain.log

TRAP=0

cd /home/toolchain/scripts

## Errors and warnings for the build report (report_error etc.)
source ./report-lib.sh

### A line of the details of the build report (Markdown)
function report_detail() {
  echo "$1" >> /home/summary.md
}

### Assemble the final build report (report.md) from the errors, warnings, and details.
### report.py exits with 1 if errors were reported, which is not a failure here.
### Absolute path, as the working directory changes (run_arangoproxy_and_site).
function finalize_report() {
  local output
  output=$("$PYTHON_EXECUTABLE" /home/toolchain/scripts/report.py 2>&1)
  if [ $? -gt 1 ] || [ -n "$output" ]; then
    log "[finalize_report] Failed to assemble the report: $output"
  elif report_has_errors; then
    log "[finalize_report] Report assembled, it contains errors (see report.md)"
  fi
}


PYTHON_EXECUTABLE="python"
DOCKER_COMPOSE_ARGS=""
LOG_TARGET=""


### Check whether python or python3 is installed
if ! command -v "$PYTHON_EXECUTABLE" &> /dev/null
  then
  PYTHON_EXECUTABLE="python3"
fi


echo "[INIT] Toolchain setup"

### SETTINGS
## The settings come from environment variables that docker compose passes to the
## container: from the shell, or else from the .env file next to the compose file
## (shell variables take precedence, set a variable to an empty string to clear it).
## Local runs write the effective settings back to that .env file
## ($TOOLCHAIN_ENV_FILE), so they only need to be specified once. OVERRIDE,
## TOOLCHAIN_IMAGE_TAG, HUGO_URL, HUGO_ENV, and ENV are only used for the
## current run and not saved (e.g. OVERRIDE=".*" would save the output of all examples in every run).
##
## - GENERATORS: space-separated list, all generators if empty
## - ARANGODB_BRANCH_<VERSION>: image or arangodb/arangodb branch to use for a docs
##   version (e.g. ARANGODB_BRANCH_4_X for 4.x), no server for this version if empty
## - ARANGODB_SRC_<VERSION>: arangodb/arangodb working copy (host path) for the
##   metrics, error-codes, and exit-codes generators (mounted by docker compose)
## - ARANGODB_STARTER: Starter executable (host path) for the cluster of local
##   builds instead of the version of the source tree (see LOCAL BUILDS)
## - TOOLCHAIN_IMAGE_TAG: use the toolchain images with this tag instead of the
##   default ones, to evaluate new images (see CIRCLECI.md)
## - EXAMPLES_SCOPE: "changed" to only run the examples of pages with changed
##   examples (others use the saved output), "all" to run all examples. Defaults
##   to "changed" locally and "all" in CI. OVERRIDE implies "all".

ALL_GENERATORS="examples metrics error-codes exit-codes options optimizer oasisctl"
if [ -z "$GENERATORS" ]; then
  GENERATORS="$ALL_GENERATORS"
fi

if [ -z "$EXAMPLES_SCOPE" ]; then
  EXAMPLES_SCOPE=all
  [ "$ENV" == "local" ] && EXAMPLES_SCOPE=changed
fi
## The examples to override need to run
effective_examples_scope="$EXAMPLES_SCOPE"
[ -n "$OVERRIDE" ] && effective_examples_scope=all

## Docs versions from versions.yaml, the variable names use uppercase with
## underscores (e.g. "4.x" -> ARANGODB_BRANCH_4_X)
mapfile -t DOCS_VERSIONS < <(yq -r '.["/arangodb/"][].name' ../../site/data/versions.yaml | sort -V)

function version_var_suffix() {
  echo "$1" | tr '.' '_' | tr '[:lower:]' '[:upper:]'
}

echo "[TOOLCHAIN] Settings:"
echo "  GENERATORS=$GENERATORS"
echo "  ARANGODB_STARTER=$ARANGODB_STARTER"
echo "  EXAMPLES_SCOPE=$EXAMPLES_SCOPE (effective: $effective_examples_scope)"
echo "  OVERRIDE=$OVERRIDE (not saved)"
echo "  TOOLCHAIN_IMAGE_TAG=$TOOLCHAIN_IMAGE_TAG (not saved)"
for version in "${DOCS_VERSIONS[@]}"; do
  suffix=$(version_var_suffix "$version")
  branch_var=ARANGODB_BRANCH_$suffix
  src_var=ARANGODB_SRC_$suffix
  echo "  $branch_var=${!branch_var}"
  echo "  $src_var=${!src_var}"
done

function persist_settings() {
  if [ "$ENV" != "local" ] || [ -z "$TOOLCHAIN_ENV_FILE" ]; then
    return
  fi
  {
    echo "# Written by the toolchain (toolchain.sh) with the settings of the last run."
    echo "# Environment variables of the shell take precedence over these values."
    echo "# Set a variable to an empty string to clear it, or edit this file."
    echo "# OVERRIDE, TOOLCHAIN_IMAGE_TAG, HUGO_URL, HUGO_ENV, and ENV aren't saved, set them in the shell for a run."
    echo "GENERATORS=\"$GENERATORS\""
    echo "ARANGODB_STARTER=\"$ARANGODB_STARTER\""
    echo "EXAMPLES_SCOPE=\"$EXAMPLES_SCOPE\""
    for version in "${DOCS_VERSIONS[@]}"; do
      suffix=$(version_var_suffix "$version")
      for var in ARANGODB_BRANCH_$suffix ARANGODB_SRC_$suffix; do
        echo "$var=\"${!var}\""
      done
    done
  } > "$TOOLCHAIN_ENV_FILE"
  ## The toolchain runs as root, keep the file editable for the owner of the folder
  chown "$(stat -c '%u:%g' "$(dirname "$TOOLCHAIN_ENV_FILE")")" "$TOOLCHAIN_ENV_FILE"
  echo "[TOOLCHAIN] Settings saved to $TOOLCHAIN_ENV_FILE"
}
persist_settings

## The arangoproxy config with the servers of this run (the committed local.yaml
## without servers is used by plain builds)
ARANGOPROXY_CONFIG=../arangoproxy/cmd/configs/generated.yaml
echo "[TOOLCHAIN] Create arangoproxy config file"
yq '.repositories = []' ../arangoproxy/cmd/configs/local.yaml > "$ARANGOPROXY_CONFIG"



echo "[INIT] Setup Finished"




function main() {
  echo "[TOOLCHAIN] Starting toolchain"
  echo "[TOOLCHAIN] Generators: $GENERATORS"
  : > /home/summary.md
  : > "$REPORT_ISSUES"
  report_detail "## Settings"
  report_detail ""
  report_detail "- Generators: $GENERATORS"
  report_detail "- Examples: $effective_examples_scope"
  if [ -n "$OVERRIDE" ]; then
    report_detail "- Override: \`$OVERRIDE\`"
  fi

  clean_docker_environment

  ## Generate content and start server
  for version in "${DOCS_VERSIONS[@]}"; do
    branch_var=ARANGODB_BRANCH_$(version_var_suffix "$version")
    image="${!branch_var}"

    if [ "$image" == "" ]; then
      continue
    fi

    if [ $HUGO_ENV == "release" ]; then
      rm -r ../../site/data/$version/*
      echo "{}" > ../../site/data/$version/cache.json
    fi

    start_server "$image" "$version"
  done

  ## The servers of all versions start at the same time, now wait for each of them
  for version in "${DOCS_VERSIONS[@]}"; do
    branch_var=ARANGODB_BRANCH_$(version_var_suffix "$version")
    image="${!branch_var}"
    if [ "$image" != "" ]; then
      process_server "$image" "$version"
    fi
  done

  ## Independent of ArangoDB versions/servers
  if [[ $GENERATORS == *"oasisctl"* ]]; then
    generate_oasisctl
  fi

  run_arangoproxy_and_site

  ## Start arangoproxy and site containers to build examples and site

    ## redirect logs of arangoproxy and site containers to files
    docker logs --details --follow docs_arangoproxy >> toolchain.log &
    docker logs --details --follow docs_site >> toolchain.log &

    tail -f /home/toolchain.log &
    trap_container_exit
}



## Utility to print with [current arangodb server] attached
function log(){
  echo "[$LOG_TARGET] "$1""
}


### DOCKER FUNCTIONS

### Print the ID of the image for a docs version, pulling it if necessary (locally).
### $1 is an image reference, or locally also an arangodb/arangodb branch name: then
### the prebuilt image of the commits of the working copy (ARANGODB_SRC_*, see
### upstream_image_ref) is used if available.
### The ID of a local image, empty if it doesn't exist. Not `docker images -q`:
### with the classic image store (e.g. CircleCI machine images), its reference
### filter doesn't match fully qualified names like docker.io/arangodb/x:tag
function local_image_id() {
  docker image inspect --format '{{.Id}}' "$1" 2>/dev/null
}

function find_or_pull_image() {
  image="$1"
  version="$2"

  image_id=$(local_image_id "$image")
  if [ -z "$image_id" ] && [ "$ENV" == "local" ]; then
    log "[find_or_pull_image] Pull image $image" >&2
    if docker pull "$image" >&2; then
      image_id=$(local_image_id "$image")
    else
      prebuilt=$(upstream_image_ref "$version")
      if [ -n "$prebuilt" ]; then
        log "[find_or_pull_image] Not an image, try the prebuilt image for branch $image: $prebuilt" >&2
        image_id=$(local_image_id "$prebuilt")
        if [ -z "$image_id" ] && docker pull "$prebuilt" >&2; then
          image_id=$(local_image_id "$prebuilt")
        fi
      fi
    fi
  fi
  echo "$image_id"
}

### The prebuilt image of the commits checked out in the working copy of a docs
### version (ARANGODB_SRC_*, including its enterprise folder), built by the CI of
### arangodb/arangodb or the compile workflow of the docs (image in
### .circleci/upstream.yaml, see prepare-arangodb in .circleci/base_config.yml)
function upstream_image_ref() {
  version="$1"
  main=$(awk 'END{print $2}' /tmp/$version/.git/logs/HEAD 2>/dev/null)
  enterprise=$(awk 'END{print $2}' /tmp/$version/enterprise/.git/logs/HEAD 2>/dev/null)
  image=$(yq -r ".[\"$version\"].image // \"\"" ../../.circleci/upstream.yaml)
  if [ -n "$main" ] && [ -n "$enterprise" ] && [ -n "$image" ]; then
    image="${image//\{main7\}/${main:0:7}}"
    image="${image//\{main9\}/${main:0:9}}"
    image="${image//\{enterprise7\}/${enterprise:0:7}}"
    image="${image//\{enterprise9\}/${enterprise:0:9}}"
    echo "$image"
  fi
}



function clean_docker_environment() {
  container_name="$1"

  ## Create the docs_net docker network if it doesn't exist
  log "[clean_docker_environment] setup docs_net docker network"
  docker network inspect docs_net >/dev/null 2>&1 || docker network create --driver=bridge --subnet=192.168.129.0/24 docs_net

  ## Join docs_net to query the ArangoDB servers directly (see server_get), as
  ## their images may not include wget or curl (e.g. Ubuntu-based 4.0+ images).
  ## The container is still attached if it was started before.
  if ! docker inspect -f '{{json .NetworkSettings.Networks}}' toolchain 2>/dev/null | grep -q '"docs_net"'; then
    docker network connect docs_net toolchain || log "[WARNING] Could not connect the toolchain container to docs_net, the servers are unreachable"
  fi

  ## Stop and remove old containers of this ArangoDB docker image
  log "[clean_docker_environment] Cleanup orphan containers"
  docker ps -a --filter name=docs_* -q | xargs -r docker stop | xargs -r docker rm

}




#### Arangoproxy/Site 


function run_arangoproxy_and_site() {
  set -e


  log "[run_arangoproxy_and_site] Pull arangoproxy and site images"
  arch=$(uname -m)
  if [ "$arch" == "x86_64" ]; then
    arch="amd64"
  fi

  if [ "$arch" == "aarch64" ]; then
    arch="arm64"
  fi

  ## The same images as in the compose files
  image_suffix="${TOOLCHAIN_IMAGE_TAG:+-$TOOLCHAIN_IMAGE_TAG}"

  set +e
  
  cd ../../
  echo "[run_arangoproxy_and_site]  Run arangoproxy and site containers"
  if [ $TRAP == 0 ]; then
    HUGO_NUMWORKERMULTIPLIER=8
    if [ "$HUGO_ENV" = "release" ]; then
      HUGO_NUMWORKERMULTIPLIER=1
    fi
    docker run -d --name docs_site --network=docs_net --ip=192.168.129.130 \
      -e ENV="$ENV" \
      -e HUGO_URL="$HUGO_URL" \
      -e HUGO_ENV="$HUGO_ENV" \
      -e HUGO_NUMWORKERMULTIPLIER="$HUGO_NUMWORKERMULTIPLIER" \
      -e HUGO_PARAMS_EXAMPLESSCOPE="$effective_examples_scope" \
      -p 1313:1313 \
      --volumes-from toolchain \
      --log-opt tag="{{.Name}}" \
      arangodb/docs-hugo:site-"$arch$image_suffix"

    # arangoproxy uses the Docker socket (from --volumes-from toolchain) to run
    # arangosh via "docker exec", so it needs the same super-privileged SELinux
    # domain as the toolchain container (no effect without SELinux)
    docker run -d --name docs_arangoproxy --network=docs_net --ip=192.168.129.129 \
      --security-opt label=type:spc_t \
      -e ENV="$ENV" \
      -e HUGO_URL="$HUGO_URL" \
      -e HUGO_ENV="$HUGO_ENV" \
      -e OVERRIDE="$OVERRIDE" \
      -e ARANGOPROXY_CONFIG=/home/toolchain/arangoproxy/cmd/configs/generated.yaml \
      -v docs_go_cache:/root/.cache/go-build \
      --volumes-from toolchain \
      --log-opt tag="{{.Name}}" \
      arangodb/docs-hugo:arangoproxy-"$arch$image_suffix"
  fi
}

function setup_arangoproxy() {
  version=$1

  container_name=docs_server_"$version"

  setup_arangoproxy_repositories "$version" "$container_name"

  log "[setup_arangoproxy] Done"
}

function container_ip() {
  docker inspect -f '{{range.NetworkSettings.Networks}}{{.IPAddress}}{{end}}' "$1"
}

function setup_arangoproxy_repositories() {
  version="$1"
  container_name="$2"

  ## arangoproxy runs arangosh via "docker exec" in the client container
  ## (container name + extra arangosh args, as a YAML/JSON flow sequence)
  client_args_yaml="["
  for arg in "${client_args[@]}"; do
    [ "$client_args_yaml" != "[" ] && client_args_yaml+=", "
    client_args_yaml+="\"$arg\""
  done
  client_args_yaml+="]"

  log "[setup_arangoproxy_repositories] Retrieve single server ip"
  single_server_ip=$(container_ip "$container_name")
  log "IP: "$single_server_ip""

  printf -v url "http://%s:8529" $single_server_ip

  log "[setup_arangoproxy_repositories] Copy single server configuration in arangoproxy repositories"
  yq e '.repositories += [{"type": "single", "version": "'"$version"'", "url": "'"$url"'", "container": "'"$client_container"'", "arangoshArgs": '"$client_args_yaml"'}]' -i "$ARANGOPROXY_CONFIG"

  log "[setup_arangoproxy_repositories] Retrieve cluster server ip"
  cluster_server_ip=$(container_ip "$container_name"_cluster)
  log "IP: "$cluster_server_ip""

  printf -v url "http://%s:8529" $cluster_server_ip

  log "[setup_arangoproxy_repositories] Copy cluster server configuration in arangoproxy repositories"
  yq e '.repositories += [{"type": "cluster", "version": "'"$version"'", "url": "'"$url"'", "container": "'"$client_container"'", "arangoshArgs": '"$client_args_yaml"'}]' -i "$ARANGOPROXY_CONFIG"
}


##### SERVER FUNCTIONS

function needs_servers() {
  [[ $GENERATORS == *"optimizer"* ]] || [[ $GENERATORS == *"options"* ]] || [[ $GENERATORS == *"examples"* ]]
}

## Hot backup examples create the local backup repository (/tmp/backups) with
## arangosh, but the server uploads to it. Share the directory between the servers
## and the client container (only the same container for images that bundle the
## client tools). A fresh volume per run, created by start_server.
function set_backups_mount() {
  backups_volume=docs_backups_$(version_var_suffix "$1" | tr '[:upper:]' '[:lower:]')
  backups_mount=(-v "$backups_volume":/tmp/backups)
}

## The client tools arguments of local builds, per version (see process_server)
declare -A LOCAL_CLIENT_ARGS

### Start the containers of a version without waiting for them (see process_server)
function start_server() {
  image="$1"
  version="$2"

  LOG_TARGET="$image $version"
  if ! needs_servers; then
    return
  fi
  container_name=docs_server_"$version"

  set_backups_mount "$version"
  docker volume rm -f "$backups_volume" > /dev/null 2>&1
  docker volume create "$backups_volume" > /dev/null

  if is_local_build "$image"; then
    run_local_build_containers "$image" "$version" "$container_name"
    LOCAL_CLIENT_ARGS["$version"]=$(printf '%s\x1f' "${client_args[@]}")
  else
    image_id=$(find_or_pull_image "$image" "$version")
    if [ -z "$image_id" ]; then
      abort_with_error "No image found for $image"
    fi
    run_arangodb_container "$container_name" "$image_id"
  fi
}

### Wait for the containers of a version and generate its content
function process_server() {
  image="$1"
  version="$2"

  report_detail ""
  report_detail "## $version"
  report_detail ""
  report_detail "- Server: \`$image\`"

  LOG_TARGET="$image $version"

  echo "[process_server] Processing Server $LOG_TARGET" 

  generators_from_source

  ## Generators stat do need arangodb instances running
  if needs_servers; then
    container_name=docs_server_"$version"
    set_backups_mount "$version"

    if [ $TRAP == 0 ]; then
      wait_for_arangodb_ready "$container_name"
      wait_for_arangodb_ready "$container_name"_cluster
    fi

    if is_local_build "$image"; then
      ## The client tools are in the same build, they run in the server container
      client_container="$container_name"
      IFS=$'\x1f' read -r -a client_args <<< "${LOCAL_CLIENT_ARGS[$version]}"
    else
      check_image_version "$image" "$version" "$container_name"
      setup_client_container "$image" "$version" "$container_name"
    fi

    warn_developer_build "$container_name"

    if [[ $GENERATORS == *"options"* ]] ; then
      generate_startup_options "$container_name" "$version"
    fi

    if [[ $GENERATORS == *"optimizer"* ]] ; then
      generate_optimizer_rules "$container_name" "$version"
    fi

    if [[ $GENERATORS == *"examples"* ]] ; then
      setup_arangoproxy "$version"
    fi
  fi
}

### Split images: the server image (repository "core", "core-preview", or
### "core-<suffix>", e.g. arangodb/core-preview:TAG) has no client tools, which are
### in a separate image of the same registry ("client-tools...", same tag).
### Prints the client tools image for a split server image, nothing otherwise (also
### for digests, which differ per image).
function client_image_for() {
  if [[ "$1" =~ ^(.*/)?core((-[^/:@]*)?)(:.*)$ ]]; then
    echo "${BASH_REMATCH[1]}client-tools${BASH_REMATCH[2]}${BASH_REMATCH[4]}"
  fi
}

### LOCAL BUILDS
### ARANGODB_BRANCH_<VERSION> can be the absolute path of a local build directory
### (e.g. /path/to/arangodb/build-presets/nightly-package-x64) instead of an image
### reference or a branch name, which can't start with a slash. The (static) binaries
### of the build and the JavaScript files of the source tree are mounted read-only
### into containers of the toolchain image, which only needs to provide a shell and
### wget (the build has its own ICU and timezone data) and is available offline. The
### source tree is ARANGODB_SRC_<VERSION> if set, otherwise the working copy that
### contains the build directory.
### The cluster uses the Starter version of the source tree (STARTER_REV in VERSIONS,
### as in the official images), downloaded once into a Docker volume. Offline, it
### falls back to another available Starter version. ARANGODB_STARTER can point to a
### Starter executable on the host (e.g. self-compiled) to use instead.
### Auxiliary executables of local builds (Starter, rclone), downloaded once
TOOLS_VOLUME="docs_local_tools"
LOCAL_BUILD_PATH="/arangodb-build/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"

### Print the version of an executable (docker run args, then its path)
function tool_version() {
  docker run --rm --security-opt label=disable "${@:1:$#-1}" --entrypoint "${@: -1}" "$LOCAL_BUILD_IMAGE" --version 2>/dev/null | head -n 1
}

### Provide an auxiliary executable in the tools volume and print its path (or
### nothing): the version that the source tree specifies, downloaded once (and
### verified if a checksum is given), or offline, another version downloaded
### before, or the one of a locally available official image.
### Args: tool name, version, URL, SHA-256 checksum (optional), path in images
function provide_tool() {
  tool="$1"
  rev="$2"
  url="$3"
  sha256="$4"
  image_path="$5"
  dest="/tools/$tool/$rev/$(basename "$image_path")"

  check=""
  if [ -n "$sha256" ]; then
    check="&& echo '$sha256  $dest.tmp' | sha256sum -c -s -"
  fi
  source=$(docker run --rm -v "$TOOLS_VOLUME":/tools --entrypoint sh "$LOCAL_BUILD_IMAGE" -c "
      if [ -x $dest ]; then
        echo cached
      else
        mkdir -p \$(dirname $dest) &&
        wget -q -T 30 -O $dest.tmp '$url' $check &&
        chmod +x $dest.tmp && mv $dest.tmp $dest && echo downloaded
      fi" 2>/dev/null)
  if [ -n "$source" ]; then
    log "[provide_tool] $tool $rev ($source, $url)" >&2
    echo "$dest"
    return
  fi
  log "[provide_tool] Failed to download $tool $rev from $url (offline?), looking for another version" >&2

  ## Offline fallback 1: another version downloaded before
  other=$(docker run --rm -v "$TOOLS_VOLUME":/tools --entrypoint sh "$LOCAL_BUILD_IMAGE" -c "rm -f /tools/$tool/*/*.tmp; ls -d /tools/$tool/*/$(basename "$image_path") 2>/dev/null | sort -V | tail -n 1")
  ## Offline fallback 2: the executable of a locally available official image
  if [ -z "$other" ]; then
    mapfile -t candidates < <(docker images --format '{{.Repository}}:{{.Tag}}' | grep -E '^arangodb/(core|enterprise)(-preview)?:')
    for candidate in "${candidates[@]}"; do
      copy="/tools/$tool/image-$(echo "$candidate" | tr '/:' '__')/$(basename "$image_path")"
      if docker run --rm -v "$TOOLS_VOLUME":/tools --entrypoint sh "$candidate" -c "[ -x $image_path ] && mkdir -p \$(dirname $copy) && cp $image_path $copy" 2>/dev/null; then
        other="$copy"
        break
      fi
    done
  fi
  echo "$other"
}

### Provide the Starter for the cluster, sets starter_mount (docker run args) and starter_bin
function setup_local_starter() {
  build_dir="$1"
  src_dir="$2"

  starter_rev=$(local_build_exec "$build_dir" "$src_dir" 'sed -n "s/^STARTER_REV *\"\(.*\)\"/\1/p" /arangodb-src/VERSIONS')
  wanted="${starter_rev#v}"

  ## Explicitly specified Starter executable
  if [ -n "$ARANGODB_STARTER" ]; then
    starter_mount=(-v "$ARANGODB_STARTER":/starter-custom/arangodb:ro)
    starter_bin=/starter-custom/arangodb
    found=$(tool_version "${starter_mount[@]}" "$starter_bin" | sed -n 's/^Version \([^,]*\).*/\1/p')
    if [ -z "$found" ]; then
      abort_with_error "The Starter $ARANGODB_STARTER (ARANGODB_STARTER) doesn't exist or doesn't run"
    fi
    log "[setup_local_starter] Starter $found from ARANGODB_STARTER ($ARANGODB_STARTER)"
    warn_tool_version Starter "$found" "$wanted"
    return
  fi

  if [ -z "$starter_rev" ]; then
    abort_with_error "No STARTER_REV found in $src_dir/VERSIONS, set ARANGODB_STARTER to a Starter executable"
  fi
  starter_mount=()
  starter_bin=$(provide_tool starter "$starter_rev" \
    "https://github.com/arangodb-helper/arangodb/releases/download/$starter_rev/arangodb-linux-$(tool_arch)" \
    "" /usr/bin/arangodb)
  if [ -z "$starter_bin" ]; then
    abort_with_error "No Starter available offline (download of $starter_rev failed), set ARANGODB_STARTER to a Starter executable"
  fi
  found=$(tool_version -v "$TOOLS_VOLUME":/tools:ro "$starter_bin" | sed -n 's/^Version \([^,]*\).*/\1/p')
  log "[setup_local_starter] Starter $found ($starter_bin)"
  warn_tool_version Starter "$found" "$wanted"
}

### Provide rclone-arangodb for hot backup uploads and downloads (official images
### ship it, builds don't), sets rclone_dir (the directory for the PATH)
function setup_local_rclone() {
  build_dir="$1"
  src_dir="$2"

  rclone_dir=""
  mapfile -t rclone_info < <(local_build_exec "$build_dir" "$src_dir" '
    for v in RCLONE_GO RCLONE_VERSION RCLONE_SHA256_'$(tool_arch | tr '[:lower:]' '[:upper:]')'; do
      echo "$(sed -n "s/^$v *\"\(.*\)\"/\1/p" /arangodb-src/VERSIONS)"
    done
    echo "$(sed -E "s/^([0-9]+\.[0-9]+).*/\1/" /arangodb-src/ARANGO-VERSION)"')
  rclone_go="${rclone_info[0]}"
  rclone_version="${rclone_info[1]}"
  if [ -z "$rclone_go" ] || [ -z "$rclone_version" ]; then
    log "[setup_local_rclone] No RCLONE_GO/RCLONE_VERSION in $src_dir/VERSIONS, hot backup uploads and downloads won't work"
    return
  fi
  rclone_bin=$(provide_tool rclone "$rclone_version-$rclone_go" \
    "https://github.com/arangodb/rclone-arangodb/releases/download/golang-$rclone_go/golang-${rclone_go}_${rclone_info[3]}_v${rclone_version}_rclone-arangodb-linux-$(tool_arch)" \
    "${rclone_info[2]}" /usr/sbin/rclone-arangodb)
  if [ -z "$rclone_bin" ]; then
    log "[WARNING] No rclone-arangodb available offline, the hot backup examples with uploads and downloads will fail"
    report_warning "Local build" "$version" "No rclone-arangodb" "" "No rclone-arangodb available offline, hot backup uploads and downloads fail"
    return
  fi
  rclone_dir=$(dirname "$rclone_bin")
  found=$(tool_version -v "$TOOLS_VOLUME":/tools:ro "$rclone_bin" | sed -n 's/^rclone v//p')
  log "[setup_local_rclone] rclone-arangodb $found ($rclone_bin)"
  warn_tool_version rclone-arangodb "$found" "$rclone_version"
}

function tool_arch() {
  case "$(uname -m)" in
    x86_64) echo amd64 ;;
    aarch64) echo arm64 ;;
    *) uname -m ;;
  esac
}

function warn_tool_version() {
  if [ -n "$3" ] && [ "$2" != "$3" ]; then
    log "[WARNING] Using $1 $2 instead of $3 (VERSIONS of the source tree)"
    report_warning "Local build" "$version" "$1 version" "" "Using $1 $2 instead of $3 (VERSIONS of the source tree)"
  fi
}

function is_local_build() {
  [[ "$1" == /* ]]
}

### Record an error for the report and exit
function abort_with_error() {
  message="$1"
  log "[ERROR] $message"
  report_error "Toolchain" "$version" "" "" "$message"
  finalize_report
  exit 1
}

### Run a command in a throwaway container with the build and source directories mounted
function local_build_exec() {
  build_dir="$1"
  src_dir="$2"
  shift 2
  docker run --rm --security-opt label=disable \
    -v "$build_dir":/arangodb-build:ro -v "$src_dir":/arangodb-src:ro \
    --entrypoint sh "$LOCAL_BUILD_IMAGE" -c "$@" 2>/dev/null | tr -d '\r'
}

function run_local_build_containers() {
  build_dir="${1%/}"
  version="$2"
  container_name="$3"

  ## The image of this toolchain container, available offline
  LOCAL_BUILD_IMAGE=$(docker inspect -f '{{.Image}}' toolchain)

  ## Source tree with the JavaScript files
  src_var=ARANGODB_SRC_$(version_var_suffix "$version")
  src_dir="${!src_var%/}"
  if [ -z "$src_dir" ]; then
    for candidate in "$(dirname "$(dirname "$build_dir")")" "$(dirname "$build_dir")"; do
      if [ "$(local_build_exec "$build_dir" "$candidate" 'test -f /arangodb-src/ARANGO-VERSION && test -d /arangodb-src/js && echo yes')" == "yes" ]; then
        src_dir="$candidate"
        break
      fi
    done
  fi
  if [ -z "$src_dir" ]; then
    abort_with_error "No source tree found for the local build $build_dir, set $src_var"
  fi
  ## Paths are mounted from the host as given (no ~ expansion in the container)
  if [[ "$src_dir" != /* ]] || [ "$(local_build_exec "$build_dir" "$src_dir" 'test -f /arangodb-src/ARANGO-VERSION && test -d /arangodb-src/js && echo yes')" != "yes" ]; then
    abort_with_error "$src_var=$src_dir is not an ArangoDB source tree, it needs to be the absolute path of a working copy (without ~)"
  fi

  ## Version information (one line each): build version, maintainer mode, assertions,
  ## source version, directory name (arangodb3, arangodb4, ...), enterprise JS present,
  ## V8 version ("none" without V8)
  mapfile -t info < <(local_build_exec "$build_dir" "$src_dir" '
    if [ ! -x /arangodb-build/bin/arangod ] || [ ! -x /arangodb-build/bin/arangosh ]; then echo; exit; fi
    v=$(/arangodb-build/bin/arangod --version 2>/dev/null)
    echo "$v" | head -n 1
    echo "$v" | sed -n "s/^maintainer-mode: //p"
    echo "$v" | sed -n "s/^assertions: //p"
    cat /arangodb-src/ARANGO-VERSION
    echo "$(sed -n "s/^CMAKE_PROJECT_NAME:STATIC=//p" /arangodb-build/CMakeCache.txt 2>/dev/null)"
    [ -d /arangodb-src/enterprise/js ] && echo yes || echo
    echo "$(echo "$v" | sed -n "s/^v8-version: //p")"')
  build_version="${info[0]}"
  if [ -z "$build_version" ]; then
    abort_with_error "No arangod and arangosh executables found in $build_dir/bin (or they don't run, only static builds are supported)"
  fi
  src_version="${info[3]}"
  arango_name="${info[4]:-arangodb3}"
  log "[run_local_build_containers] Local build $build_dir ($build_version), source tree $src_dir ($src_version)"

  ## The docs version has to match (e.g. 3.12 for 3.12.11, 4.x for 4.0.0)
  docs_prefix="${version%.x}"
  if [[ "$build_version" != "$docs_prefix".* ]]; then
    abort_with_error "The local build $build_dir is version $build_version, which doesn't match the docs version $version"
  fi
  ## Up to 3.x, the examples need server-side JavaScript (V8). 3.12 has presets
  ## without V8 (*-no-v8), 4.0+ is V8-free
  if [ "${build_version%%.*}" -lt 4 ] && [ "${info[6]}" == "none" ]; then
    abort_with_error "The local build $build_dir ($build_version) is without V8, which version $version requires for server-side JavaScript. Build with a preset that includes V8 (not *-no-v8), e.g. nightly-package-x64"
  fi
  if [ "${build_version%.*}" != "${src_version%.*}" ]; then
    abort_with_error "The local build $build_dir ($build_version) doesn't match the source tree $src_dir ($src_version), set $src_var to a matching working copy"
  fi
  ## The JavaScript code of another patch version can be incompatible with the
  ## executables (e.g. arangosh fails with JavaScript exceptions on startup)
  if [ "${build_version%% *}" != "$src_version" ]; then
    log "[WARNING] The local build $build_dir ($build_version) and the source tree $src_dir ($src_version) differ in version. If arangosh or the servers fail with JavaScript errors, set $src_var to the working copy the build is from."
    report_warning "Server" "$version" "Version mismatch" "" "Local build $build_version, source tree $src_version (JavaScript files)"
  fi

  js_args=(--javascript.startup-directory /arangodb-src/js)
  if [ "${info[5]}" == "yes" ]; then
    js_args+=(--javascript.module-directory /arangodb-src/enterprise/js)
  fi
  ## The JavaScript options for the servers, only up to 3.x (4.0+ is V8-free, only
  ## arangosh needs them)
  server_js_args=()
  starter_js_args=()
  if [ "${build_version%%.*}" -lt 4 ]; then
    server_js_args=("${js_args[@]}" --javascript.app-path /var/lib/$arango_name-apps)
    starter_js_args=(--server.js-dir=/arangodb-src/js)
    if [ "${info[5]}" == "yes" ]; then
      starter_js_args+=(--args.all.javascript.module-directory=/arangodb-src/enterprise/js)
    fi
  fi
  setup_local_starter "$build_dir" "$src_dir"
  setup_local_rclone "$build_dir" "$src_dir"

  ## The executables in the PATH also for arangod, which looks up rclone-arangodb
  ## there (passing --rclone.executable would fail for builds without the feature)
  local_path="$LOCAL_BUILD_PATH"
  if [ -n "$rclone_dir" ]; then
    local_path="$rclone_dir:$local_path"
  fi
  ## No working directory in the source tree: the programs look for
  ## ./etc/relative/<name>.conf first, with developer settings. They use the
  ## configuration of the build instead (build/etc/arangodbN/, like the packages),
  ## e.g. for the startup option data. All paths passed to them are absolute.
  mounts=(--security-opt label=disable -v "$build_dir":/arangodb-build:ro -v "$src_dir":/arangodb-src:ro
    -v "$TOOLS_VOLUME":/tools:ro -e PATH="$local_path" "${backups_mount[@]}")

  if [ $TRAP == 0 ]; then
    log "[run_local_build_containers] Run cluster server"
    docker run -d --net=docs_net --name="$container_name"_cluster "${mounts[@]}" \
      "${starter_mount[@]}" --entrypoint "$starter_bin" "$LOCAL_BUILD_IMAGE" \
      --starter.local --starter.data-dir=$STARTER_DATA_DIR \
      --server.arangod=/arangodb-build/bin/arangod "${starter_js_args[@]}"
    follow_container_logs "$container_name"_cluster

    ## No config file (the image's would be for its own version), see
    ## run_arangodb_container for why the paths are passed explicitly
    log "[run_local_build_containers] Run single server"
    ## Create the directories first, developer builds may crash if they don't exist
    docker run -d --net docs_net --name "$container_name" "${mounts[@]}" \
      --entrypoint sh "$LOCAL_BUILD_IMAGE" \
      -c "mkdir -p /var/lib/$arango_name /var/lib/$arango_name-apps && exec /arangodb-build/bin/arangod \"\$@\"" sh \
      --configuration none --server.endpoint http+tcp://0.0.0.0:8529 --server.authentication false \
      --database.directory /var/lib/$arango_name \
      "${server_js_args[@]}"
    follow_container_logs "$container_name"
  fi

  ## The client tools are in the same build (see process_server). Without a
  ## configuration file, they don't log anything (not even fatal errors): log to
  ## stdout like with the arangosh.conf of the packages.
  client_args=(--configuration none --log.output - "${js_args[@]}")
}

### Set client_container (where arangosh & co. run) and client_args (extra arangosh args)
function setup_client_container() {
  image="$1"
  version="$2"
  server_container="$3"

  client_container="$server_container"
  client_image=$(client_image_for "$image")
  ## The client tools image of a split image pinned by digest can't be derived, as
  ## its digest differs
  if [ -z "$client_image" ] && [[ "$image" =~ ^(.*/)?core(-[^/:@]*)?@ ]]; then
    abort_with_error "$image is a server image without client tools, pinned by digest. The matching client tools image can't be derived from it, use a tag instead (e.g. arangodb/core-preview:devel-nightly)."
  fi

  if [ -n "$client_image" ]; then
    client_container=docs_client_"$version"
    log "[setup_client_container] Split image, using client tools image $client_image"
    if ! docker image inspect "$client_image" > /dev/null 2>&1; then
      docker pull "$client_image"
    fi
    if [ $TRAP == 0 ]; then
      docker run -d --net docs_net --name "$client_container" "${backups_mount[@]}" --entrypoint sh "$client_image" -c 'tail -f /dev/null'
      follow_container_logs "$client_container"
    fi
  fi

  ## Pass the config file and JS directory explicitly in case the compiled-in
  ## defaults of arangosh don't match the image layout (e.g. compiled images).
  ## The directory name follows the major version (arangodb3, arangodb4, ...).
  ## (exactly one line per path, empty if not found)
  mapfile -t client_paths < <(docker exec "$client_container" sh -c '
    echo "$(ls -d /etc/arangodb*/arangosh.conf 2>/dev/null | sort -V | tail -n 1)"
    echo "$(ls -d /usr/share/arangodb*/js 2>/dev/null | sort -V | tail -n 1)"' 2>/dev/null | tr -d '\r')
  client_args=()
  if [ -n "${client_paths[0]}" ]; then
    client_args+=(--config "${client_paths[0]}")
  fi
  if [ -n "${client_paths[1]}" ]; then
    client_args+=(--javascript.startup-directory "${client_paths[1]}")
  fi
  printf -v shown_args '%s ' "${client_args[@]}"
  log "[setup_client_container] Client container: $client_container, arangosh args: $shown_args"
}

### Abort if the server of an image isn't of the docs version (e.g. 3.12 for 3.12.11,
### 4.x for 4.0.0), like for local builds. Image tags that refer to branches don't
### say which version they are, e.g. arangodb/enterprise-preview:devel-nightly is a
### discontinued 3.12 image since devel became 4.0 (arangodb/core-preview:devel-nightly)
function check_image_version() {
  local image="$1"
  local version="$2"
  local server_version=$(server_get "$3" /_api/version | tr -d ' \n' | sed -n 's/.*"version":"\([^"]*\)".*/\1/p')
  if [ -z "$server_version" ]; then
    log "[WARNING] Could not determine the server version of $image"
    return
  fi
  log "[check_image_version] $image is version $server_version"
  if [[ "$server_version" != "${version%.x}".* ]]; then
    abort_with_error "The image $image is version $server_version, which doesn't match the docs version $version"
  fi
}

### Warn if the server is a developer build, whose output can differ from releases
function warn_developer_build() {
  details=$(server_get "$1" '/_api/version?details=true' | tr -d ' \n')
  maintainer=false
  assertions=false
  [[ "$details" == *'"maintainer-mode":"true"'* ]] && maintainer=true
  [[ "$details" == *'"assertions":"true"'* ]] && assertions=true
  if [ "$maintainer" == "true" ] || [ "$assertions" == "true" ]; then
    log "[WARNING] $1 is a developer build (maintainer mode: $maintainer, assertions: $assertions). The output of examples can differ from release builds, don't commit it. For local builds, use e.g. the nightly-package-x64 preset for release-like builds."
    report_warning "Server" "$version" "Developer build" "" "Maintainer mode: $maintainer, assertions: $assertions. The example output can differ from release builds."
  fi
}

### Stream a container's output to the toolchain log with a [name] prefix, without the
### info/debug messages of arangod and the Starter (warnings, errors, and anything
### else like crash output are kept; see `docker logs <name>` for everything, and
### abort_container_start for the last lines on failure).
### Started right after docker run: even if the container exits immediately,
### docker logs --follow replays its full output (containers aren't --rm).
LOG_FILTER_RE='^[0-9TZ:.+-]+ (\[[0-9-]+\] )?(INFO|DEBUG|TRACE) |\|(INFO|DEBUG|TRACE)\|'
function follow_container_logs() {
  name="$1"
  docker logs --follow "$name" 2>&1 | while IFS= read -r line; do
    [[ "$line" =~ $LOG_FILTER_RE ]] || echo "[$name] $line"
  done &
}

### In local runs, keep all containers after an error for inspection (logs, site,
### servers) until the toolchain is stopped (Ctrl+C, docker compose down), which
### removes them (stop_on_signal). Returns immediately in CI.
function keep_containers_for_inspection() {
  if [ "$ENV" != "local" ]; then
    return
  fi
  log "[TERMINATE] Error (exit status $1). The containers are kept for inspection, press Ctrl+C or run docker compose down to remove them."
  while true; do
    sleep 1
  done
}

### The Starter writes the logs of the cluster's servers to files in its data
### directory, not to the console
STARTER_DATA_DIR=/localdata

### Print the output that helps to find out why a container failed: the last console
### lines including info messages (except the Starter's verbose version parsing),
### and for a cluster, the warnings, errors, and last lines of each server's log file
function print_failure_context() {
  name="$1"
  docker logs "$name" 2>&1 | grep -v "|INFO| Checking line" | tail -n 50 | while IFS= read -r line; do
    echo "[$name] (last lines) $line"
  done
  if [[ "$name" != *_cluster ]]; then
    return
  fi
  ## Copy the log files out of the container (also works if it exited)
  logs_dir=/tmp/failure-logs-$name
  rm -rf "$logs_dir"
  docker cp "$name":"$STARTER_DATA_DIR" "$logs_dir" > /dev/null 2>&1 || return
  find "$logs_dir" -name arangod.log | sort | while IFS= read -r file; do
    server=$(basename "$(dirname "$file")")
    {
      grep -E " (WARNING|ERROR|FATAL) " "$file" | tail -n 20
      echo "(last lines)"
      tail -n 10 "$file"
    } | while IFS= read -r line; do echo "[$name $server] $line"; done
  done
  rm -rf "$logs_dir"
}

### Log why a container failed to start, record the error in the summary, and exit
function abort_container_start() {
  name="$1"
  reason="$2"
  state=$(docker inspect -f 'status={{.State.Status}} exit code={{.State.ExitCode}} error={{.State.Error}}' "$name" 2>&1)
  sleep 1 # let follow_container_logs flush the container output
  print_failure_context "$name"
  log "[ERROR] $name $reason ($state). See the [$name] lines above for its output."
  report_error "Server" "$version" "$name" "" "$reason ($state)"
  finalize_report
  keep_containers_for_inspection 1
  exit 1
}

### Request a path of the ArangoDB server in a container (args: container, path,
### extra curl args). From the toolchain container (connected to docs_net in
### clean_docker_environment) instead of with docker exec, as the images may
### not include wget or curl (e.g. Ubuntu-based 4.0+ images)
function server_get() {
  local ip=$(container_ip "$1" 2>/dev/null)
  [ -n "$ip" ] || return 1
  curl -s -m 5 "${@:3}" "http://$ip:8529$2" 2>/dev/null
}

### Check status of ArangoDB instance until it is up and running
function wait_for_arangodb_ready() {
  name="$1"
  for ((attempt = 1; attempt <= 30; attempt++)); do
    if [ "$(docker inspect -f '{{.State.Running}}' "$name" 2>/dev/null)" != "true" ]; then
      abort_container_start "$name" "is not running"
    fi
    res=$(server_get "$name" /_api/version -o /dev/null -w '%{http_code}')
    if [ "$res" = "200" ]; then
      log "Server is ready: $name"
      return 0
    fi
    log "Server not ready: $name  $res"
    sleep 2s
  done
  abort_container_start "$name" "did not become ready in time"
}


### Setup and run an ArangoDB docker image
function run_arangodb_container() {
  container_name="$1"
  image_id="$2"

  if [ $TRAP == 0 ]; then
    log "[run_arangodb_container] Run cluster server"
    docker run -d --net=docs_net -e ARANGO_NO_AUTH=1 --name="$container_name"_cluster "${backups_mount[@]}" \
      "$image_id" \
      arangodb --starter.local --starter.data-dir=$STARTER_DATA_DIR
    follow_container_logs "$container_name"_cluster

    log "[run_arangodb_container] Run single server"
    # A hot-backup restore restarts arangod via execvp, bypassing the image
    # entrypoint and NOT re-applying the config file (--config is not in effect
    # on the restart). Any config-only setting is then unset on the restarted
    # process, which either FATALs ("no startup-directory supplied") so the
    # container dies, or silently defaults wrong (e.g. the data directory, in
    # which case the server comes back WITHOUT the restored data). Command-line
    # flags DO survive the re-exec, so pass everything the restart needs
    # explicitly instead of relying on the config file.
    #
    # --database.directory applies to all versions and must match where the
    # restore places data (the image's LOCALSTATEDIR, /var/lib/arangodbN).
    # The V8/JS paths (startup-directory + Foxx app-path) apply only when the
    # server has server-side V8: we detect the js dir from the image itself (not
    # hardcoded) so it is correct for any layout and local/CI alike, and use its
    # presence as the V8 test. 4.0+ has no server-side V8/Foxx, so the probe
    # finds nothing and those flags are omitted (except in compiled images, which
    # ship the JS files for arangosh; 4.0+ arangod ignores the obsolete flags).
    # The directory name follows the major version (arangodb3, arangodb4, ...),
    # detected from the config file (or data directory) in the image.
    # Use an array expanded as "${single_args[@]}": this script sets IFS=""
    # elsewhere, so relying on unquoted word-splitting would pass all flags as a
    # single argument. An array keeps each flag a separate word regardless.
    mapfile -t layout < <(docker run --rm --entrypoint sh "$image_id" -c '
      d=$(ls -d /etc/arangodb*/arangod.conf 2>/dev/null | sort -V | tail -n 1)
      if [ -n "$d" ]; then d=$(dirname "$d"); else d=$(ls -d /var/lib/arangodb[0-9]* 2>/dev/null | grep -v -- -apps | sort -V | tail -n 1); fi
      name=$(basename "${d:-arangodb3}")
      echo "$name"
      for j in /usr/share/$name/js /usr/share/arangodb/js; do [ -d "$j" ] && echo "$j" && break; done
      echo' 2>/dev/null | tr -d '\r')
    arango_name="${layout[0]:-arangodb3}"
    js_dir="${layout[1]}"
    log "[run_arangodb_container] Detected directory name: $arango_name"
    single_args=(--server.endpoint http+tcp://0.0.0.0:8529 --database.directory=/var/lib/$arango_name)
    if [ -n "$js_dir" ]; then
      single_args+=("--javascript.startup-directory=$js_dir" --javascript.app-path=/var/lib/$arango_name-apps)
      log "[run_arangodb_container] Single server V8 paths: startup-directory=$js_dir app-path=/var/lib/$arango_name-apps"
    fi
    docker run -d --net docs_net -e ARANGO_NO_AUTH=1 --name "$container_name" "${backups_mount[@]}" \
      "$image_id" \
      "${single_args[@]}"
    follow_container_logs "$container_name"
  fi
}






## ------------------------


### GENERATORS FUNCTIONS

export IFS=""

function generators_from_source() {
  if [[ $GENERATORS == *"error-codes"* ]]; then
    generate_error_codes "$version"
  fi

  if [[ $GENERATORS == *"exit-codes"* ]]; then
    generate_exit_codes "$version"
  fi

  if [[ $GENERATORS == *"metrics"* ]]; then
    generate_metrics "$version"
  fi
}


function generate_startup_options() {
  status="✓"

  container_name="$1"
  version="$2"
  log "[generate_startup_options] Starting options dump for container " "$container_name"
  # arangobench removed in ArangoDB 4.0
  if [[ "$version" =~ ^3\. ]]; then
    declare -a ALLPROGRAMS=("arangobackup" "arangobench" "arangod" "arangodump" "arangoexport" "arangoimport" "arangoinspect" "arangorestore" "arangosh" "arangovpack")
  else
    declare -a ALLPROGRAMS=("arangobackup" "arangod" "arangodump" "arangoexport" "arangoimport" "arangoinspect" "arangorestore" "arangosh" "arangovpack")
  fi

  for HELPPROGRAM in ${ALLPROGRAMS[@]}; do
      log "[generate_startup_options] Dumping program options of ${HELPPROGRAM}"
      ## arangod from the server, the client tools from the client container (same container unless split image)
      program_container="$client_container"
      if [ "$HELPPROGRAM" == "arangod" ]; then
        program_container="$container_name"
      fi
      log "docker exec -it $program_container ${HELPPROGRAM} --dump-options > ../../site/data/$version/$HELPPROGRAM.json"

      res=$((docker exec "$program_container" "${HELPPROGRAM}" --dump-options) 2>&1)
      
      if [ $? -ne 0 ]; then
        log "[generate_startup_options] [ERROR] $res"
        report_error "Startup options" "$version" "$HELPPROGRAM" "" "$res"
        status="❌"
      fi

      echo $res > ../../site/data/$version/"$HELPPROGRAM".json
      log "[generate_startup_options] Done"
  done
  report_detail "- $version startup options: $status"

}

function generate_optimizer_rules() {
  status="✓"

  container_name="$1"
  version="$2"

  log "[generate_optimizer_rules] Generating optimizer rules " "$container_name"
  echo ""
  functions=$(cat generators/generateOptimizerRules.js)
  cluster_server_ip=$(container_ip "$container_name"_cluster)
  ## stderr separately, it has the startup errors but would corrupt the JSON output
  errfile=$(mktemp)
  res=$(docker exec "$client_container" arangosh "${client_args[@]}" --server.endpoint "tcp://$cluster_server_ip:8529" --server.authentication false --javascript.execute-string "$functions" 2>"$errfile")
  exit_code=$?
  err=$(cat "$errfile"); rm -f "$errfile"

  if [ $exit_code -ne 0 ]; then
    log "[generate_optimizer_rules] [ERROR] (exit code $exit_code) $res $err"
    report_error "Optimizer rules" "$version" "" "" "arangosh exit code $exit_code"$'\n'"$res"$'\n'"$err"
    status="❌"
  fi

  echo $res > ../../site/data/$version/optimizer-rules.json
  report_detail "- $version optimizer rules: $status"

  log "[generate_optimizer_rules] Done"
}


function generate_error_codes() {
  status="✓"

  version=$1

  if [ $version == "" ]; then
    log "[generate_error_codes] ArangoDB Source code not found. Aborting"
    exit 1
  fi
  touch ../../site/data/$version/errors.yaml

  log "[generate_error_codes] Launching generate error-codes script"
  log "[generate_error_codes] $PYTHON_EXECUTABLE generators/generateErrorCodes.py --src /tmp/"$1"/lib/Basics/errors.dat --dst ../../site/data/$version/errors.yaml"
  res=$(("$PYTHON_EXECUTABLE" generators/generateErrorCodes.py --src /tmp/"$1"/lib/Basics/errors.dat --dst ../../site/data/$version/errors.yaml) 2>&1)

  if [ $? -ne 0 ]; then
    log "[generate_error_codes] [ERROR] $res"
    report_error "Error codes" "$version" "" "" "$res"
    status="❌"
  fi

  report_detail "- $version error codes: $status"

  log "[generate_error_codes] Done"
}

function generate_exit_codes() {
  status="✓"

  version=$1

  if [ $version == "" ]; then
    log "[generate_exit_codes] ArangoDB Source code not found. Aborting"
    exit 1
  fi
  touch ../../site/data/$version/exitcodes.yaml

  log "[generate_exit_codes] Launching generate exit-codes script"
  log "[generate_exit_codes] $PYTHON_EXECUTABLE generators/generateExitCodes.py --src /tmp/"$1"/lib/Basics/exitcodes.dat --dst ../../site/data/$version/exitcodes.yaml"
  res=$(("$PYTHON_EXECUTABLE" generators/generateExitCodes.py --src /tmp/"$1"/lib/Basics/exitcodes.dat --dst ../../site/data/$version/exitcodes.yaml) 2>&1)

  if [ $? -ne 0 ]; then
    log "[generate_exit_codes] [ERROR] $res"
    report_error "Exit codes" "$version" "" "" "$res"
    status="❌"
  fi

  report_detail "- $version exit codes: $status"

  log "[generate_exit_codes] Done"
}

function generate_metrics() {
  status="✓"

  version=$1

  if [ $version == "" ]; then
    log "[generate_error_codes] ArangoDB Source code not found. Aborting"
    report_error "Metrics" "$version" "" "" "ArangoDB source code not found"
  fi

  log "[generate_metrics] Generate Metrics requested"
  log "[generate_metrics] $PYTHON_EXECUTABLE generators/generateMetrics.py --main /tmp/"$version" --dst ../../site/data/$version"
  res=$(("$PYTHON_EXECUTABLE" generators/generateMetrics.py --main /tmp/"$version" --dst ../../site/data/$version) 2>&1)

  if [ $? -ne 0 ]; then
    log "[generate_metrics] [ERROR] $res"
    report_error "Metrics" "$version" "" "" "$res"
    status="❌"
  fi

  report_detail "- $version metrics: $status"

  log "[generate_metrics] Done"
  
}

function generate_oasisctl() {
  status="✓"

  log "[generate_oasisctl] Generate OasisCTL docs"

  if [ ! -f /tmp/oasisctl.zip ]; then
    log "[generate_oasisctl] /tmp/oasisctl.zip not found. Invoking download_oasisctl"
    download_oasisctl
  fi

  mkdir -p /tmp/oasisctl
  mkdir -p /tmp/preserve

  cp ../../site/content/amp/oasisctl/_index.md /tmp/preserve/oasisctl.md > /dev/null
  rm -r ../../site/content/amp/oasisctl/* > /dev/null

  log "[generate_oasisctl] oasisctl generate-docs --link-file-ext .html --replace-underscore-with - --output-dir /tmp/oasisctl)"
  res=$(oasisctl generate-docs --link-file-ext .html --replace-underscore-with - --output-dir /tmp/oasisctl)
  if [ $? -ne 0 ]; then
    log "[generate_oasisctl] [ERROR] Error from oasisctl generate-docs: $res"
    report_error "OasisCTL" "" "oasisctl generate-docs" "" "$res"
    status="❌"
  fi

  log "[generate_oasisctl] "$PYTHON_EXECUTABLE" generators/oasisctl.py --src /tmp/oasisctl --dst ../../site/content/amp/oasisctl/"
  res=$(("$PYTHON_EXECUTABLE" generators/oasisctl.py --src /tmp/oasisctl --dst ../../site/content/amp/oasisctl/) 2>&1 )
  if [ $? -ne 0 ]; then
    log "[generate_oasisctl] [ERROR] Error from oasisctl.py: $res"
    report_error "OasisCTL" "" "oasisctl.py" "" "$res"
    status="❌"
  fi

  cp /tmp/preserve/oasisctl.md ../../site/content/amp/oasisctl/_index.md

  report_detail "- OasisCTL: $status"

  log "[generate_oasisctl] Done"
}

function download_oasisctl() {
  oasisctlVersion=$(curl -I https://github.com/arangodb-managed/oasisctl/releases/latest | awk -F '/' '/^location/ {print  substr($NF, 1, length($NF)-1)}')
  log "[download_oasisctl] Downloading oasisctl version $oasisctlVersion"
  cd /tmp
  wget https://github.com/arangodb-managed/oasisctl/releases/download/$oasisctlVersion/oasisctl.zip
  unzip oasisctl.zip
  mv bin/linux/arm/ bin/linux/arm64
  mv bin/linux/amd64/oasisctl /usr/bin/oasisctl && chmod +x /usr/bin/oasisctl
  cd /home/toolchain/scripts
}



### SYSTEM HANDLERS FUNCTIONS

### This function runs in background waiting to intercept an exit signal from arangoproxy/site container
### as soon as the signal arrives, the toolchain is terminated
function trap_container_exit() {
  terminate=false
  while [ "$terminate" = false ] ;
  do
    siteContainerStatus=$(docker ps | grep docs_site)
    if [ "$siteContainerStatus" == "" ] ; then
      log "[TERMINATE] Site exited, shutting down all containers" >> toolchain.log

      terminate=true
    fi
    toolchainContainerStatus=$(docker ps | grep toolchain)
    if [ "$toolchainContainerStatus" == "" ] ; then
      log "[TERMINATE] Toolchain exited, shutting down all containers" >> toolchain.log

      terminate=true
    fi
    arangoproxyContainerStatus=$(docker ps | grep docs_arangoproxy)
    if [ "$arangoproxyContainerStatus" == "" ] ; then
      log "[TERMINATE] Arangoproxy exited, shutting down all containers" >> toolchain.log
      terminate=true
    fi
    if [ "$ENV" == "local" ] && report_has_errors; then
      terminate=true
    fi
    ## Don't busy-loop, and let pending signals (stop_on_signal) be handled
    [ "$terminate" = false ] && sleep 1
  done

  ### arangoproxy writes the example cache in batches. Write the pending entries
  ### before the report is assembled, so that errors while writing are included
  ### (docker stop writes them too, but after the report)
  if [ -n "$(docker ps -q --filter name=^docs_arangoproxy$)" ]; then
    if ! docker exec docs_arangoproxy curl -sf -X POST http://localhost:8080/flush-cache > /dev/null; then
      log "[TERMINATE] Failed to write the pending example cache entries" >> toolchain.log
    fi
  fi

  if report_has_errors; then
    log "[TERMINATE] Errors during content generation:" >> toolchain.log
    grep '^error' "$REPORT_ISSUES" | cut -f2-6 | tr '\t' ' ' >> toolchain.log
  fi

  log "[stop_all_containers] A stop signal has been captured. Stopping all containers" >> toolchain.log
  TRAP=1

  # Inspect before docker stop; the poll loop only observes—stopping there records 137 for siblings still running.
  arangoproxy_exit=0
  site_exit=0
  if docker inspect docs_arangoproxy &>/dev/null; then
    arangoproxy_status=$(docker inspect docs_arangoproxy --format '{{.State.Status}}')
    if [ "$arangoproxy_status" = "exited" ]; then
      arangoproxy_exit=$(docker inspect docs_arangoproxy --format '{{.State.ExitCode}}')
    fi
  fi
  if docker inspect docs_site &>/dev/null; then
    site_status=$(docker inspect docs_site --format '{{.State.Status}}')
    if [ "$site_status" = "exited" ]; then
      site_exit=$(docker inspect docs_site --format '{{.State.ExitCode}}')
    fi
  fi
  arangoproxy_exit=${arangoproxy_exit:-0}
  site_exit=${site_exit:-0}

  exit_status=0
  exit_source=""
  if report_has_errors; then
    exit_status=1
    exit_source="report"
  elif [ "${arangoproxy_exit:-0}" -ne 0 ]; then
    exit_status="$arangoproxy_exit"
    exit_source="docs_arangoproxy"
  elif [ "${site_exit:-0}" -ne 0 ]; then
    exit_status="$site_exit"
    exit_source="docs_site"
  fi

  finalize_report
  if [ "$exit_status" -ne 0 ]; then
    keep_containers_for_inspection "$exit_status"
  fi

  docker stop docs_arangoproxy docs_site

  docker ps -a --filter name=docs_* -q | xargs -r docker stop | xargs -r docker rm
  docker volume ls -q --filter name=docs_backups_ | xargs -r docker volume rm > /dev/null
  log "[stop_all_containers] Done" >> /home/toolchain.log

  if [ -n "$exit_source" ]; then
    log "[stop_all_containers] Toolchain Exit Status ($exit_source) $exit_status" >> /home/toolchain.log
  else
    log "[stop_all_containers] Toolchain Exit Status 0" >> /home/toolchain.log
  fi
  exit "$exit_status"
}



### The docs_* containers are started via the Docker socket, so docker compose doesn't
### know about them. Remove them when the toolchain container is stopped (docker compose
### down, Ctrl+C), as bash as PID 1 ignores SIGTERM/SIGINT without a handler.
### A forced kill (second Ctrl+C) can't be handled, the next run cleans up instead.
### Exits with 0 locally (an intentional stop), 143 (SIGTERM) in CI (cancellation).
function stop_on_signal() {
  TRAP=1
  echo "[TOOLCHAIN] Stop requested, removing the docs_* containers"
  docker ps -a --filter name=docs_* -q | xargs -r docker rm -f > /dev/null
  docker volume ls -q --filter name=docs_backups_ | xargs -r docker volume rm > /dev/null
  if [ "$ENV" == "local" ]; then
    exit 0
  fi
  exit 143
}

trap stop_on_signal SIGTERM SIGINT

## --------------------------

main
