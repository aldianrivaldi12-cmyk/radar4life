# letter (rendered alone, clean edge) over its own soft shadow, saved small: python3 softclean.py <prefix> <target with {k}>
import glob,os,sys; from PIL import Image; import numpy as np; import cv2
R=lambda f:np.asarray(Image.open(f).convert('RGBA')).astype(np.float32)/255
def clean(d,p,k):
    al=R(f'{d}/{p}-{k}.png')[...,3]; L=R(f'{d}/{p}L-{k}.png'); so=L[...,3]; h,w=al.shape
    fl=np.percentile(np.concatenate([al[:4].ravel(),al[-4:].ravel(),al[:,:4].ravel(),al[:,-4:].ravel()]),90)
    sa=cv2.GaussianBlur(cv2.erode(al,np.ones((7,7),np.uint8)),(0,0),2); sh=np.clip(sa-fl-.015,0,1)/(1-fl)*.5; yy,xx=np.mgrid[:h,:w]; sh*=np.clip(np.minimum.reduce([xx/60,yy/40,(w-1-xx)/60,(h-1-yy)/55]),0,1)
    rgb=L[...,:3]; l=rgb.mean(-1,keepdims=True); rgb=np.clip(l+(rgb-l)*1.06,0,1); ys=np.where(so.max(1)>.5)[0]; t,b=max(0,ys[0]-22),min(h,ys[-1]+50); sh*=np.clip(np.minimum((yy-t)/20,(b-1-yy)/34),0,1); A=so+(1-so)*sh
    rgb=(rgb*so[...,None]+np.array([.10,.13,.2])*((1-so)*sh)[...,None])/np.maximum(A,1e-4)[...,None]
    im=Image.fromarray((np.clip(np.dstack([rgb,A]),0,1)*255).astype('uint8')); return im.crop((0,t,w,b))
if __name__=='__main__':
    H={}
    for f in sorted(glob.glob(f'/tmp/bl/{sys.argv[1]}L-*.png')): k=os.path.basename(f)[len(sys.argv[1])+2:-4]; im=clean('/tmp/bl',sys.argv[1],k); im.save(sys.argv[2].format(k=k),quality=84,method=6); H[k]=im.height
    print(H)
