# Toglie lo sfondo bianco/chiaro (collegato ai bordi) da un'immagine generata e la riduce di dimensione.
import sys, numpy as np
from PIL import Image
from scipy import ndimage
def keywhite(src, dst, maxh=700, thr=32, soft=80, shadow=0):
    im=Image.open(src).convert('RGB')
    if im.height>maxh: im=im.resize((round(im.width*maxh/im.height),maxh),Image.LANCZOS)
    a=np.asarray(im).astype(np.int16)
    d=255-a.min(axis=2)                      # quanto il pixel è lontano dal bianco
    sat=a.max(axis=2)-a.min(axis=2)
    bg=(d<thr)&(sat<30)
    lab,_=ndimage.label(bg)
    border=set(np.unique(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]])))-{0}
    sizes=ndimage.sum(bg,lab,range(lab.max()+1))
    big=set(np.nonzero(sizes>=150)[0])-{0}  # anche le zone bianche grandi chiuse (es. sotto un pontile)
    mask=np.isin(lab,list(border|big))       # sfondo vero: chiaro e collegato ai bordi
    alpha=np.where(mask,0,255).astype(np.float32)
    # bordo morbido: i pixel chiari vicini allo sfondo diventano semitrasparenti
    near=ndimage.binary_dilation(mask,iterations=2)&~mask
    alpha[near]=np.clip(d[near]/soft*255,0,255)
    alpha=ndimage.gaussian_filter(alpha,0.6)
    alpha[mask]=0
    rgb=a.astype(np.float32)
    # ombra grigia lasciata dal generatore: grigio poco saturo collegato allo sfondo -> ombra scura trasparente
    if shadow:
        blu=(a[...,2]-a[...,0])
        sh=(((d<shadow)&(sat<22))|((d<150)&(sat<45)&(blu>8)))&~mask
        lab2,_=ndimage.label(sh|mask)
        keep=set(np.unique(lab2[mask]))-{0}
        sh=sh&np.isin(lab2,list(keep))
        alpha[sh]=np.clip(d[sh]*1.1,0,120); rgb[sh]=[20,25,15]
    rgba=np.dstack([rgb.astype(np.uint8),alpha.astype(np.uint8)])
    out=Image.fromarray(rgba,'RGBA'); out=out.crop(out.getbbox()); out.save(dst); return out.size
if __name__=='__main__': print(keywhite(sys.argv[1],sys.argv[2],shadow=int(sys.argv[3]) if len(sys.argv)>3 else 0))
