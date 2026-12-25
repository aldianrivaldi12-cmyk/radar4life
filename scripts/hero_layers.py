"""Cuts the scenes of the header of Home (src/scenes.ts) in two layers: light only, and the hero in front. Needs rembg, pymatting, scipy, opencv; put each picture as <id>.png beside a first mask <id>-a.png in the folder named below."""
import cv2,numpy as np,os
from PIL import Image
from rembg import remove,new_session
from pymatting import estimate_foreground_ml
from scipy import ndimage as nd
S=new_session('isnet-general-use'); O='/home/claude/radar4life/public/hero'; os.makedirs(O,exist_ok=True)
C=dict(vault=[(40,570,300,770),(200,505,430,775),(330,490,480,700),(410,500,610,770),(480,500,690,760),(620,570,800,730),(60,260,340,640)],corgi=[(180,220,660,770),(180,480,420,640)],elephant=[(200,590,660,810),(130,240,690,700)],bill=[(90,230,760,843),(100,330,420,640),(430,330,750,640)],cat=[(90,240,800,690),(500,230,800,460),(100,320,340,460)],goat=[(230,240,680,790)],penguin=[(60,280,700,810)],rhino=[(260,220,620,770)],boat=[(100,230,660,700)],crew=[(40,250,260,720)],bike=[(130,230,730,760)],octopus=[(40,90,820,700)])
prev=[]; tot=0; G=['1546d8','5a24c4','b3125f','006b4a','c43a08']
for n,(k,B) in enumerate(C.items()):
    im=cv2.imread(f'/tmp/ask/hz/{k}.png'); H,W=im.shape[:2]; a=cv2.imread(f'/tmp/ask/hz/{k}-a.png',0).astype(np.float32)/255
    for x0,y0,x1,y1 in B:
        c=np.array(remove(Image.fromarray(im[y0:min(y1,H),x0:x1,::-1]),session=S,only_mask=True)).astype(np.float32)/255
        h,w=c.shape; yy,xx=np.mgrid[0:h,0:w]; e=np.clip(np.minimum.reduce([xx,yy,w-1-xx,h-1-yy if y1<H else np.full((h,w),99)])/9,0,1); a[y0:y0+h,x0:x0+w]=np.maximum(a[y0:y0+h,x0:x0+w],c*e)
    a=np.clip((a-.42)/.42,0,1); lb,q=nd.label(a>.5); z=nd.sum(np.ones_like(a),lb,range(1,q+1)); a=a*nd.binary_dilation(np.isin(lb,[j+1 for j,t in enumerate(z) if t>(500 if k in('octopus','vault') else 1500)]),iterations=2)
    f=im.astype(np.float32)/255; lum=f.mean(2,keepdims=True)
    # light only: the night goes to pure black, so that "screen" lays rings, sparks and smoke over any colour
    b=np.clip((f-np.array([.17,.115,.075])*1.0)/.86,0,1); yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
    e=np.clip(np.minimum.reduce([xx/(W*.1),(W-1-xx)/(W*.1),yy/(H*.12),(H-1-yy)/(H*.16)]),0,1); e=e*e*(3-2*e); b=b*e[...,None]*(1-cv2.GaussianBlur(cv2.dilate(a,np.ones((13,13))),(0,0),5)[...,None])
    cv2.imwrite(f'{O}/{k}-b.webp',(b*255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,68])
    fg=np.clip(estimate_foreground_ml(f.astype(np.float64),a.astype(np.float64))*1.07,0,1); ea=np.clip((H-1-yy)/(H*.12),0,1) if k=='bill' else 1
    al=a*ea; al=cv2.GaussianBlur(al.astype(np.float32),(0,0),.6); cv2.imwrite(f'{O}/{k}-f.webp',(np.dstack([fg,al])*255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,78])
    s=sum(os.path.getsize(f'{O}/{k}{x}.webp')//1024 for x in('-b','-f')); tot+=s; print(k,s,end=' ')
    t=np.array([int(G[n%5][i:i+2],16) for i in(4,2,0)],np.float32)/255; o=1-(1-b)*(1-t); o=o*(1-al[...,None])+fg*al[...,None]; prev.append(cv2.resize((o*255).astype(np.uint8),(420,420)))
print(tot); cv2.imwrite('/tmp/ask/hg.jpg',np.vstack([np.hstack(prev[i:i+4]) for i in(0,4,8)]))
