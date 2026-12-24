#!/bin/bash
# sheet.sh name scale : live stills of all chords and views on one sheet
cd /tmp/claude-0/s/939347365559/scratchpad/hand2; for c in G C D; do node shot.js out live $c:angle,$c:front,$c:player,$c:close ${2:-1} "$3" & done; wait
venv/bin/python -c "
from PIL import Image
I=[[Image.open(f'out/live-{c}-{v}.png').convert('RGB') for v in ('angle','front','player','close')] for c in 'GCD']; w,h=I[0][0].size; s=${4:-0.75}; w,h=int(w*s),int(h*s); o=Image.new('RGB',(w*4,h*3)); [o.paste(I[r][c].resize((w,h),Image.LANCZOS),(w*c,h*r)) for r in range(3) for c in range(4)]; o.save('out/$1.png')"
