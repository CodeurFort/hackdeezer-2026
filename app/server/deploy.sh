#!/bin/sh
# Builds the server image on the VPS and rolls it out on its k3s. Run from anywhere: app/server/deploy.sh
# Needs `ssh ionos` and app/mobile/.env.local with GRADIUM_API_KEY and EXPO_PUBLIC_API_TOKEN.
set -eu
cd "$(dirname "$0")"
. ../mobile/.env.local
: "${GRADIUM_API_KEY:?missing in app/mobile/.env.local}" "${EXPO_PUBLIC_API_TOKEN:?missing in app/mobile/.env.local}"

ssh ionos 'mkdir -p /opt/keymotion/server'
scp -q server.mjs Dockerfile k8s.yaml ionos:/opt/keymotion/server/
# The secret travels over ssh's stdin, so it never appears in a command line or a file on the VPS.
printf 'GRADIUM_API_KEY=%s\nAPI_TOKEN=%s\n' "$GRADIUM_API_KEY" "$EXPO_PUBLIC_API_TOKEN" | ssh ionos '
  set -eu
  cd /opt/keymotion/server
  docker build -q -t keymotion-server:latest . >/dev/null
  docker save keymotion-server:latest | k3s ctr images import - >/dev/null
  kubectl apply -f k8s.yaml >/dev/null
  kubectl -n keymotion create secret generic keymotion --from-env-file=/dev/stdin --dry-run=client -o yaml | kubectl apply -f - >/dev/null
  kubectl -n keymotion rollout restart deployment/server >/dev/null
  kubectl -n keymotion rollout status deployment/server --timeout=120s
'
