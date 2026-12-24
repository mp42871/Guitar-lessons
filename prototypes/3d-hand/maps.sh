cd /tmp/claude-0/s/939347365559/scratchpad/hand2; ./clay.sh sculpt.py ${1:-2048}; venv/bin/python -c "
from PIL import Image
a=Image.open('out/skin-color.png').resize((1000,1000)); b=Image.open('out/skin-normal.png').resize((1000,1000)); o=Image.new('RGB',(2000,1000)); o.paste(a,(0,0)); o.paste(b,(1000,0)); o.save('out/maps.png')"
