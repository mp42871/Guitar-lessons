import sys; from scene import *; from pose import world as place, h, CH; from PIL import Image, ImageDraw
tags = sys.argv[1].split(','); views = sys.argv[2].split(','); out = sys.argv[3]; w, hh = 640, 480; sheet = Image.new('RGB', (w*len(views), hh*len(tags)))
for r, tg in enumerate(tags):
    v, P, R = place(np.load(f'poses/{tg}.npy'))
    for c, vw in enumerate(views):
        reset(12, (w, hh)); guitar([(a, b) for a, b in CH[tg[0]].values()]); o = mesh('hand', v, h.Q); o.data.materials.append(principled('skin', (.62, .42, .33), .5)); lights()
        a, b = VIEWS[vw]; cam(a, b, up=(0, 1, 0), lens=70 if vw != 'close' else 60); render(f'out/_p{out}.png'); im = Image.open(f'out/_p{out}.png').convert('RGB'); ImageDraw.Draw(im).text((8, 6), f'{tg} {vw}', fill=(255, 255, 255)); sheet.paste(im, (w*c, hh*r))
sheet.save(f'out/{out}.png')
