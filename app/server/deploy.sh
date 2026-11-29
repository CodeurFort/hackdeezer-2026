#!/bin/sh
# Builds the server and agent images on the VPS and rolls them out on its k3s. Run from anywhere: app/server/deploy.sh
# Needs `ssh ionos` and app/mobile/.env.local with GRADIUM_API_KEY and EXPO_PUBLIC_API_TOKEN.
set -eu
cd "$(dirname "$0")"
. ../mobile/.env.local
: "${GRADIUM_API_KEY:?missing in app/mobile/.env.local}" "${EXPO_PUBLIC_API_TOKEN:?missing in app/mobile/.env.local}"

ssh ionos 'mkdir -p /opt/keymotion/server'
scp -q -r server.mjs recap-facts.mjs Dockerfile k8s.yaml agent ionos:/opt/keymotion/server/
# The secret travels over ssh's stdin, so it never appears in a command line or a file on the VPS.
printf 'GRADIUM_API_KEY=%s\nAPI_TOKEN=%s\n' "$GRADIUM_API_KEY" "$EXPO_PUBLIC_API_TOKEN" | ssh ionos '
  set -eu
  cd /opt/keymotion/server
  docker build -q -t keymotion-server:latest . >/dev/null
  docker build -q -t keymotion-agent:latest agent >/dev/null
  docker save keymotion-server:latest keymotion-agent:latest | k3s ctr images import - >/dev/null
  kubectl apply -f k8s.yaml >/dev/null
  # The agent reuses the Claude token Happy Agent already has on this machine. It is read here and goes straight into a secret.
  sed -n "/\[providers.claude\]/,/^\[/p" /var/lib/happy-agent/happy/config/happy.toml \
    | sed -n "s/^oauth_token *= *\"\(.*\)\"/CLAUDE_CODE_OAUTH_TOKEN=\1/p" \
    | kubectl -n keymotion create secret generic claude --from-env-file=/dev/stdin --dry-run=client -o yaml | kubectl apply -f - >/dev/null
  kubectl -n keymotion create secret generic keymotion --from-env-file=/dev/stdin --dry-run=client -o yaml | kubectl apply -f - >/dev/null
  kubectl -n keymotion rollout restart deployment/server >/dev/null
  kubectl -n keymotion rollout status deployment/server --timeout=120s
'
