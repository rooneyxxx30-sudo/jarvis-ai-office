#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
[[ $EUID = 0 && $(uname -sm) = 'Linux x86_64' && -d /run/systemd/system ]] || { echo 'Requires root on Linux x86_64 with systemd'; exit 1; }
for tool in curl sha256sum tar xz flock systemctl; do command -v "$tool" >/dev/null; done
unit=jarvis-paper.service
target=/etc/systemd/system/$unit
base=/opt/jarvis-paper
if [[ -e $target || -L $target ]] || systemctl cat "$unit" >/dev/null 2>&1; then
  echo 'Service already installed. Check systemctl status jarvis-paper'; exit 1
fi
[[ ! -e $base/current && ! -L $base/current ]]
install -d -m755 "$base"
dir=$(mktemp -d "$base/build.XXXXXXXX")
trap 'rm -f "$dir/runtime.tar.xz"' EXIT
node=node-v24.24.0-linux-x64
curl --proto '=https' --proto-redir '=https' -fsSL --retry 2 --max-time 120 "https://nodejs.org/dist/v24.24.0/$node.tar.xz" -o "$dir/runtime.tar.xz"
echo "e18f625c59096773a08eabc889e41a9b44a265478ca3ad36441b66f8216dde17  $dir/runtime.tar.xz" | sha256sum -c -
tar -xJOf "$dir/runtime.tar.xz" "$node/bin/node" > "$dir/node"
chmod 755 "$dir/node" "$dir"
install -d -m755 "$dir/public"
install -m644 public/replay.js "$dir/public/"
install -m644 candles.mjs paper.mjs "$dir/"
"$dir/node" --input-type=module -e "import 'file://$dir/paper.mjs'"
ln -sT "$dir" "$base/current"
install -m644 "deploy/$unit" "$target"
systemctl daemon-reload
systemctl enable --now "$unit"
systemctl is-active "$unit"
