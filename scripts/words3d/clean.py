import glob,os,re; from PIL import Image; import numpy as np
H={}
for f in sorted(glob.glob('/tmp/bl/on-*.png')):
    k=os.path.basename(f)[3:-4]; a=np.asarray(Image.open(f).convert('RGBA')).astype(np.float32)/255; al=a[...,3]; h,w=al.shape
    e=np.concatenate([al[:4].ravel(),al[-4:].ravel(),al[:,:4].ravel(),al[:,-4:].ravel()]); fl=np.percentile(e,90)
    so=np.clip((al-.93)/.06,0,1); sh=np.clip(al-fl-.015,0,1)/(1-fl)*.6; yy,xx=np.mgrid[:h,:w]; sh*=np.clip(np.minimum.reduce([xx/60,yy/40,(w-1-xx)/60,(h-1-yy)/55]),0,1)
    rgb=np.clip(a[...,:3],0,1)**1.3; l=rgb.mean(-1,keepdims=True); rgb=np.clip(l+(rgb-l)*1.04,0,1)*so[...,None]+np.array([.10,.13,.2])*(1-so[...,None])
    im=Image.fromarray((np.dstack([rgb,so+(1-so)*sh])*255).astype('uint8')); ys=np.where(so.max(1)>.5)[0]; im=im.crop((0,max(0,ys[0]-22),w,min(h,ys[-1]+50)))
    os.makedirs('/home/claude/radar4life/public/words',exist_ok=True); im.save(f'/home/claude/radar4life/public/words/{k}.webp',quality=84,method=6); H[k]=im.height
p='/home/claude/radar4life/src/PromoHead.tsx'; s=open(p).read()
for k,h in H.items(): s=re.sub(r'(\b'+k+r': \{ ground: [^}]*?h: )\d+',lambda m:m[1]+str(h),s)
open(p,'w').write(s); print(H)
