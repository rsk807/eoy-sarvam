#!/usr/bin/env sh
# Runs a command with Rust available. On NixOS, where cargo is not installed globally, it comes from shell.nix.
cd "$(dirname "$0")" || exit 1
if command -v cargo >/dev/null 2>&1; then
  exec "$@"
fi
exec nix-shell shell.nix --run "$*"
