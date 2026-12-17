#!/bin/sh
# Builds the sound engine for this computer and tests its timing.
set -e
here=$(cd "$(dirname "$0")" && pwd)
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
c++ -std=c++17 -O2 -Wall -Wextra "$here/engine_test.cpp" "$here/../../main/cpp/engine.cpp" -o "$out/test"
"$out/test"
