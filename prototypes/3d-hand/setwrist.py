"""The forearm only turns the arm, never the fingers, so give each chord a natural wrist: nearly straight, elbow side bend under 30 degrees"""
from handlib import *
W={'G':(7,0,25),'C':(14,0,20),'D':(4,0,29)}; h=Hand(); d=h.J['forearm']-h.J['wrist']; d/=np.linalg.norm(d)
for c in W:
    for u in ('','up'):
        f=H+f'poses/{c}{u}.npy'; x=np.load(f); a=h.fk(x); x[29:32]=np.radians(W[c]); np.save(f,x); b=h.fk(x)
        print(c+u,'forearm',(b[0]['forearm']@d).round(2),'biggest fingertip move mm',round(10*max(np.linalg.norm(a[1][k]-b[1][k]) for k in a[1]),4))
