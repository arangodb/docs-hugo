#!/usr/bin/env bash

## Publishes the Docker images of the toolchain (see CIRCLECI.md, "Toolchain images").
##
##   images.sh create <arch> [<tag>]
##     Builds the images from the Dockerfile and pushes them. With a tag, as
##     <image>-<arch>-<tag> for evaluation. Without, as the images that all
##     builds use by default, after backing up the current ones.
##
##   images.sh promote <tag>
##     Makes existing images with a tag the default ones without building them
##     again, after backing up the current ones. Use the tag of a backup to
##     go back. Skips an architecture for which there are no images with the tag.

set -eo pipefail

REPOSITORY="${TOOLCHAIN_IMAGES_REPOSITORY:-arangodb/docs-hugo}"
ARCHITECTURES=(amd64 arm64)
## The Dockerfile stage of every image
declare -A STAGES=([site]=hugo [arangoproxy]=arangoproxy [toolchain]=toolchain)
IMAGES=(site arangoproxy toolchain)

fail() {
  echo "[ERROR] $*" >&2
  exit 1
}

## <image> <arch> [<tag>]
image_ref() {
  echo "$REPOSITORY:$1-$2${3:+-$3}"
}

## Fails if it can't be determined, a network problem doesn't mean there is no image
image_exists() {
  local out
  if out=$(docker buildx imagetools inspect "$1" 2>&1); then
    return 0
  fi
  if [[ "$out" == *"not found"* ]]; then
    return 1
  fi
  fail "Can't check $1: $out"
}

## Adds a tag to an image in the registry, for images of any architecture
copy_image() {
  echo "$1 -> $2"
  docker buildx imagetools create --tag "$2" "$1"
}

## All images before replacing any, with the same tag
backup() {
  local arch=$1 image found=0
  for image in "${IMAGES[@]}"; do
    if image_exists "$(image_ref "$image" "$arch")"; then
      copy_image "$(image_ref "$image" "$arch")" "$(image_ref "$image" "$arch" "$BACKUP_TAG")"
      found=1
    else
      echo "No image $(image_ref "$image" "$arch") to back up"
    fi
  done
  if [ "$found" = 1 ]; then
    echo "To go back to the previous $arch images, promote the tag $BACKUP_TAG"
  fi
}

create() {
  local arch=$1 tag=$2 image
  [[ " ${ARCHITECTURES[*]} " == *" $arch "* ]] || fail "Unknown architecture '$arch', use one of: ${ARCHITECTURES[*]}"
  [[ "$tag" != backup-* ]] || fail "Tags starting with backup- are for backups"

  cd "$(dirname "${BASH_SOURCE[0]}")"
  for image in "${IMAGES[@]}"; do
    docker build -t "$(image_ref "$image" "$arch" "$tag")" --target "${STAGES[$image]}" .
  done
  if [ -z "$tag" ]; then
    backup "$arch"
  fi
  for image in "${IMAGES[@]}"; do
    docker push "$(image_ref "$image" "$arch" "$tag")"
  done
}

promote() {
  local tag=$1 arch image found archs=()
  [ -n "$tag" ] || fail "Specify the tag of the images to promote"

  ## Check everything before changing anything
  for arch in "${ARCHITECTURES[@]}"; do
    found=0
    for image in "${IMAGES[@]}"; do
      if image_exists "$(image_ref "$image" "$arch" "$tag")"; then
        found=$((found + 1))
      fi
    done
    if [ "$found" -eq "${#IMAGES[@]}" ]; then
      archs+=("$arch")
    elif [ "$found" -gt 0 ]; then
      fail "Only $found of ${#IMAGES[@]} $arch images have the tag $tag"
    else
      echo "[WARNING] There are no $arch images with the tag $tag, keeping the current ones"
    fi
  done
  [ "${#archs[@]}" -gt 0 ] || fail "There are no images with the tag $tag"

  for arch in "${archs[@]}"; do
    backup "$arch"
  done
  for arch in "${archs[@]}"; do
    for image in "${IMAGES[@]}"; do
      copy_image "$(image_ref "$image" "$arch" "$tag")" "$(image_ref "$image" "$arch")"
    done
  done
}

BACKUP_TAG="backup-$(date -u +%Y%m%d-%H%M%S)"
TAG_PATTERN='^([A-Za-z0-9][A-Za-z0-9._-]{0,99})?$'
command=$1
case "$command" in
  create) tag=$3 ;;
  promote) tag=$2 ;;
  *) fail "Usage: images.sh create <arch> [<tag>] | images.sh promote <tag>" ;;
esac
[[ "$tag" =~ $TAG_PATTERN ]] || fail "Invalid tag '$tag'"

if [ "$command" = create ]; then
  create "$2" "$tag"
else
  promote "$tag"
fi
