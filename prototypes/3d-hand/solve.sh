#!/bin/bash
# solve.sh "chord tag json" ... : runs each in parallel, one CPU each
cd /tmp/claude-0/s/939347365559/scratchpad/hand2; export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
i=0; for a in "$@"; do read -r c t j <<<"$a"; venv/bin/python pose.py "$c" "${t:-$c}" "${j:-{\}}" > out/solve-$i.txt 2>&1 & i=$((i+1)); done; wait; for ((k=0;k<i;k++)); do cat out/solve-$k.txt; done
