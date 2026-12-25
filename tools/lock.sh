#!/bin/bash
# Run a command holding one of HP_SLOTS (default 3) machine-wide slots, so parallel renders do not swamp the CPU.
dir=/tmp/hp-locks; mkdir -p $dir; n=${HP_SLOTS:-3}
while :; do for i in $(seq 1 $n); do exec 9>"$dir/slot$i"; if flock -n 9; then "$@"; exit $?; fi; done; sleep 0.4; done
