#!/bin/sh
set -eu
stage=$1
target=/opt/keymotion/full
state=/var/lib/private/keymotion-full
previous_state=/var/lib/private/keymotion-engine
proxy=/etc/caddy/Caddyfile
service=keymotion-full.service

case "$stage" in /tmp/keymotion-full.*) ;; *) exit 1 ;; esac
exec 9>/run/lock/keymotion-full-deploy.lock
flock -n 9
test -f "$stage/keymotion/serveur.py"
test -x /opt/keymotion/engine/.venv/bin/python
# This host has Caddy 2.6, which cannot omit only the OAuth callback from access logs.
if grep -Eq '^[[:space:]]*log([[:space:]]|$)' "$proxy"; then
  printf 'Refusing to proxy the OAuth callback with access logging enabled.\n' >&2
  exit 1
fi
install -d -m 755 "$target/releases"
release=$(mktemp -d "$target/releases/release.XXXXXXXX")
chmod 755 "$release"
cp -R "$stage/keymotion" "$release/"
chown -R root:root "$release"
chmod -R go-w "$release"

if [ ! -e "$state/keymotion.sqlite" ]; then
  install -d -m 700 "$state"
  sqlite3 -readonly "$previous_state/keymotion.sqlite" ".backup '$state/keymotion.sqlite'"
  chmod 600 "$state/keymotion.sqlite"
  if [ -d "$previous_state/models" ]; then
    cp -R "$previous_state/models" "$state/"
  fi
fi

if [ ! -e /etc/keymotion-full.env ]; then
  install -m 600 /dev/null /etc/keymotion-full.env
fi
if ! grep -q '^GRADIUM_API_KEY=' /etc/keymotion-full.env; then
  gradium=$(kubectl -n keymotion get secret keymotion -o jsonpath='{.data.GRADIUM_API_KEY}' | base64 -d)
  test -n "$gradium"
  printf 'GRADIUM_API_KEY=%s\n' "$gradium" >>/etc/keymotion-full.env
  unset gradium
fi

install -m 644 "$stage/deploy/$service" "/etc/systemd/system/$service"
old_release=$(readlink "$target/current" || true)
ln -sfn "$release" "$target/current"
rollback_engine() {
  if [ -n "$old_release" ]; then
    ln -sfn "$old_release" "$target/current"
    systemctl restart "$service"
  else
    systemctl stop "$service"
  fi
}
systemctl daemon-reload
if ! systemctl restart "$service"; then
  rollback_engine
  exit 1
fi
attempt=0
until curl -fsS --max-time 2 http://127.0.0.1:8788/health; do
  attempt=$((attempt + 1))
  if [ "$attempt" -ge 25 ]; then
    journalctl -u "$service" -n 14 --no-pager
    rollback_engine
    exit 1
  fi
  sleep 1
done
printf '\n'

install -m 644 "$stage/deploy/engine.caddy" "$release/engine.caddy"
install -m 644 "$stage/deploy/deezer-account.caddy" "$release/deezer-account.caddy"
# Replace only our managed imports; keep the existing /playlist and media routes unchanged.
candidate=$(mktemp /etc/caddy/keymotion.XXXXXXXX)
trap 'rm -f -- "$candidate"' EXIT
awk -v release="$release" '
  $1 == "import" && $2 ~ /^\/opt\/keymotion\/full\/releases\/release\.[^/]+\/(engine|deezer-account)\.caddy$/ { next }
  $1 == "import" && $2 == "/opt/keymotion/engine/playlist.caddy" {
    print "\timport " release "/engine.caddy"
    print "\timport " release "/deezer-account.caddy"
    found = 1
  }
  { print }
  END { if (!found) exit 1 }
' "$proxy" >"$candidate" || { rollback_engine; exit 1; }
if ! caddy validate --adapter caddyfile --config "$candidate"; then
  rollback_engine
  exit 1
fi
cp "$proxy" "$release/Caddyfile.previous"
install -m 644 "$candidate" "$proxy"
if ! systemctl reload caddy; then
  install -m 644 "$release/Caddyfile.previous" "$proxy"
  systemctl reload caddy
  rollback_engine
  exit 1
fi
systemctl enable "$service"
printf 'Engine release active: %s\n' "$release"