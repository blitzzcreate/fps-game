#!/bin/bash
# Run a Blender script with the shared bpy environment. Heavy work is limited to a couple of jobs at a time (see tools/lock.sh).
here="$(cd "$(dirname "$0")" && pwd)"; export PYTHONPATH="$here:$PYTHONPATH"
exec "$here/../lock.sh" nice -n 5 /home/user/.toolchain/bpy/bin/python "$@" 2> >(grep -vE 'gpu.vulkan|^$' >&2) | grep -vE --line-buffered '^Fra:|INFO: |Draco is not available|MeshOptimizer is not available|render +\|'
