import sys; sys.path.insert(0,'/tmp/bl'); from softclean import clean
from PIL import Image; import numpy as np
im=clean('/tmp/bl','lh','g'); a=np.asarray(im)[...,3]; ys,xs=np.where(a>250); x0,x1,y0,y1=xs.min(),xs.max(),ys.min(),ys.max(); print(x0,x1,y0,y1)
H=330; k=H/(y1-y0); im=im.resize((int(im.width*k),int(im.height*k)),Image.LANCZOS); c=Image.new('RGBA',(1180,1000)); c.paste(im,(int(415-x1*k),int(390-y0*k))); c.save('/home/claude/radar4life/public/leap/g.webp',quality=86,method=6); print(int((x1-x0)*k))
for n in('what','inside','why','how'):
    i=clean('/tmp/bl','lh',n); i.save(f'/home/claude/radar4life/public/leap/w-{n}.webp',quality=84,method=6); print(n,i.height)
