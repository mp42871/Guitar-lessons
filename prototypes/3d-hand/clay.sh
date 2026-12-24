#!/bin/bash
cd /tmp/claude-0/s/939347365559/scratchpad/hand2; PYTHONPATH=$PWD venv/bin/python "$@" 2>&1 | grep -v "^Fra:\|Saved:\|^Time\|^$\|denois\|Read blend" || true
