# Prepara gli sprite PNG del gioco a partire dai pacchetti liberi scaricati in /tmp/oga
# Uso: scarica i pacchetti elencati in CREDITS.md in /tmp/oga, poi: python3 tools/build_sprites.py
import json, os, glob
from PIL import Image
SRC='/tmp/oga/f'; CH='/tmp/oga/ch'
OUT='/home/claude/regno-dei-mari/public/sprites'
os.makedirs(OUT+'/b',exist_ok=True); os.makedirs(OUT+'/u',exist_ok=True)
TW=64; SC=2  # tile del gioco (64x32) e risoluzione degli sprite (x2)

def key_blue(im):
    px=im.load()
    for y in range(im.height):
        for x in range(im.width):
            r,g,b,a=px[x,y]
            if b-max(r,g)>22: px[x,y]=(0,0,0,0)
    return im
def key_grass(im):
    px=im.load()
    for y in range(im.height):
        for x in range(im.width):
            r,g,b,a=px[x,y]
            if a and g>r+4 and g>b+18: px[x,y]=(0,0,0,0)
    return im
def opaque_bbox(im,th=200):
    a=im.split()[3].point(lambda v:255 if v>=th else 0); return a.getbbox()

def prep(src,crop=None,key=None,rot=None):
    im=Image.open(src).convert('RGBA')
    if crop: im=im.crop(crop)
    if key=='blue': im=key_blue(im)
    if key=='grass': im=key_grass(im)
    return im

manifest={'b':{},'u':{}}
def add_building(t,lvs,im,fit=1.0,foot=1,lift=0.0,name=None,dx=0.0):
    """Scala l'immagine in modo che la base dell'edificio copra 'fit' volte la casella.
    Ancora: centro della base = punto in basso della bbox opaca - larghezza/4 (rombo isometrico 2:1)."""
    bb=opaque_bbox(im)
    full=im.getbbox()
    bw=bb[2]-bb[0]
    target=foot*TW*fit            # larghezza della base in pixel del mondo
    s=target/bw*SC                # fattore verso la risoluzione x2
    im=im.crop(full); ox=full[0]; oy=full[1]
    W=max(1,round(im.width*s)); H=max(1,round(im.height*s))
    out=im.resize((W,H),Image.LANCZOS)
    cx=((bb[0]+bb[2])/2-ox)*s/SC + dx*TW/2   # in pixel del mondo
    cy=(bb[3]-oy)*s/SC - target/4 - lift
    name=name or f'{t}_{"-".join(map(str,lvs))}'
    out.save(f'{OUT}/b/{name}.png',optimize=True)
    for lv in lvs:
        manifest['b'].setdefault(t,{}).setdefault(str(lv),[]).append({'f':f'b/{name}.png','w':round(W/SC,2),'h':round(H/SC,2),'ax':round(cx,2),'ay':round(cy,2)})

R2=SRC+'/rd2'; R3=SRC+'/rd3'
rd=lambda p,b,k,pre='': glob.glob(f'{p}/building_{b}/128x64_shaded/*_{k:02d}.png')[0]
# case
add_building('casa',[1],prep(rd(R2,1,0)),fit=1.05,name='casa_1a')
add_building('casa',[1],prep(rd(R2,1,2)),fit=1.05,name='casa_1b')
for i,f in enumerate(['house1_0.png','house1b.png','house1c.png']):
    add_building('casa',[2],prep(f'{SRC}/{f}'),fit=1.12,name=f'casa_2{"abc"[i]}')
add_building('casa',[3],prep(rd(R3,1,0)),fit=1.1,name='casa_3a')
add_building('casa',[3],prep(rd(R3,1,2)),fit=1.1,name='casa_3b')
# palazzo (2x2)
add_building('palazzo',[1,2],prep(rd(R3,2,2)),fit=1.0,foot=2,name='palazzo_1')
add_building('palazzo',[3,4,5],prep(f'{SRC}/castle_7.png'),fit=1.08,foot=2,name='palazzo_3')
# militari
add_building('caserma',[1,2,3],prep(f'{SRC}/barracks_1.png'),fit=1.3,name='caserma')
add_building('torre',[1],prep(f'{SRC}/watchtower_wooden.png',crop=(98,0,194,214),key='grass'),fit=.6,name='torre_1')
add_building('torre',[2,3],prep(f'{SRC}/watchtower_lvl2-exp.png',crop=(98,0,194,214),key='grass'),fit=.64,name='torre_2')
# città
add_building('taverna',[1,2,3],prep(f'{SRC}/x_medieval-tavern_00000.png'),fit=1.15,name='taverna')
add_building('chiesa',[1,2,3],prep(f'{SRC}/y_church3.png'),fit=1.0,name='chiesa')
stall=lambda c,r: prep(f'{SRC}/medieval_props_2x2_128x64_shaded.png',crop=(c*128,r*128,c*128+128,r*128+128),key='blue')
add_building('mercato',[1],stall(2,1),fit=1.0,name='mercato_1')
# due bancarelle affiancate per i livelli alti
a=stall(2,1); b=stall(4,1); two=Image.new('RGBA',(200,150),(0,0,0,0)); two.alpha_composite(b,(64,2)); two.alpha_composite(a,(8,22))
add_building('mercato',[2,3],two,fit=1.15,name='mercato_2')
add_building('magazzino',[1,2,3],prep(rd(R3,3,2)),fit=1.0,name='magazzino')
add_building('segheria',[1,2,3],prep(rd(R3,3,0)),fit=1.0,name='segheria')
add_building('pescatore',[1,2,3],prep(f'{SRC}/x_hut.png'),fit=1.0,name='pescatore')

# ---------- abitanti e milizia ----------
def atlas(frames_by_dir, name, height_world, anchor=None):
    """frames_by_dir: 8 liste di immagini (S,SO,O,NO,N,NE,E,SE). Tutte le celle hanno la stessa misura."""
    allf=[f for d in frames_by_dir for f in d]
    # bbox comune (per tagliare il vuoto) e altezza della figura
    bbs=[opaque_bbox(f,120) for f in allf]; 
    x0=min(b[0] for b in bbs); y0=min(b[1] for b in bbs); x1=max(b[2] for b in bbs); y1=max(b[3] for b in bbs)
    fig_h=sorted(b[3]-b[1] for b in bbs)[len(bbs)//2]
    s=height_world/fig_h*SC
    cw=round((x1-x0)*s)+2; chh=round((y1-y0)*s)+2
    cols=max(len(d) for d in frames_by_dir)
    sheet=Image.new('RGBA',(cw*cols,chh*8),(0,0,0,0))
    feet=[]
    for di,d in enumerate(frames_by_dir):
        for fi,f in enumerate(d):
            c=f.crop((x0,y0,x1,y1)).resize((cw-2,chh-2),Image.LANCZOS)
            sheet.alpha_composite(c,(fi*cw+1,di*chh+1))
    # piedi: in basso al centro della figura (centro orizzontale del fotogramma originale)
    fw=allf[0].width
    ax=((fw/2)-x0)*s/SC+.5; ay=(y1-y0)*s/SC+.5
    if anchor: ax,ay=anchor(ax,ay)
    sheet.save(f'{OUT}/u/{name}.png',optimize=True)
    return {'f':f'u/{name}.png','cw':round(cw/SC,2),'ch':round(chh/SC,2),'cwp':cw,'chp':chh,'ax':round(ax,2),'ay':round(ay,2),'n':[len(d) for d in frames_by_dir]}

num=lambda f:int(''.join(c for c in os.path.basename(f) if c.isdigit()))
def seq(pattern):
    return sorted(glob.glob(pattern),key=num)
walk=seq(f'{CH}/Villager_01/Walk/*.png'); idle=seq(f'{CH}/Villager_01/Ilde/*.png')
per=len(walk)//8
vw=[[Image.open(walk[d*per+i]).convert('RGBA') for i in range(per)] for d in range(8)]
vi=[[Image.open(idle[d]).convert('RGBA')] for d in range(8)]
manifest['u']['villager']={'walk':atlas(vw,'villager_walk',27),'idle':atlas(vi,'villager_idle',27)}

def strips(folder,kind):
    dirs=['Down','DownL','Left','UpL','Up','UpR','Right','DownR']; out=[]
    for d in dirs:
        f=[x for x in glob.glob(f'{CH}/bSpearman/{folder}/*_{kind}_{d}_strip*.png')][0]
        n=int(f.split('strip')[1].split('.')[0]); im=Image.open(f).convert('RGBA'); fw=im.width//n
        out.append([im.crop((i*fw,0,i*fw+fw,im.height)) for i in range(n)])
    return out
def norm(frames):
    # tutte le celle alla stessa misura, con il centro del fotogramma allineato
    W=max(f.width for d in frames for f in d); H=max(f.height for d in frames for f in d)
    res=[]
    for d in frames:
        row=[]
        for f in d:
            c=Image.new('RGBA',(W,H),(0,0,0,0)); c.alpha_composite(f,((W-f.width)//2,H-f.height)); row.append(c)
        res.append(row)
    return res
sw=norm(strips('_walk','Walk')); sa=norm(strips('_attack','Attack01'))
manifest['u']['spearman']={'walk':atlas(sw,'spearman_walk',29),'attack':atlas(sa,'spearman_attack',29)}
json.dump(manifest,open(f'{OUT}/manifest.json','w'),indent=1)
tot=sum(os.path.getsize(os.path.join(dp,f)) for dp,_,fs in os.walk(OUT) for f in fs)
print('ok, KB:',tot//1024); print(json.dumps(manifest['u'],indent=0)[:800])

# ---------- alberi (Bleed, CC-BY 3.0) ----------
def add_nature(kind, im, height_world, name):
    a=im.split()[3]
    bb=opaque_bbox(im,200)
    # base del tronco: riga opaca più bassa, x media dei pixel opachi nelle ultime righe
    px=a.load(); yb=bb[3]-1; xs=[]
    for y in range(max(bb[1],yb-6),yb+1):
        xs+=[x for x in range(bb[0],bb[2]) if px[x,y]>200]
    tx=sum(xs)/len(xs)
    full=im.getbbox(); im2=im.crop(full)
    s=height_world/(bb[3]-bb[1])*SC
    W=round(im2.width*s); H=round(im2.height*s)
    out=im2.resize((W,H),Image.LANCZOS); out.save(f'{OUT}/n/{name}.png',optimize=True)
    manifest.setdefault('n',{}).setdefault(kind,[]).append({'f':f'n/{name}.png','w':round(W/SC,2),'h':round(H/SC,2),'ax':round((tx-full[0])*s/SC,2),'ay':round((yb+1-full[1])*s/SC,2)})
os.makedirs(OUT+'/n',exist_ok=True)
TR='/tmp/oga/tr'
picks=[('_01',[1,2,3,4,5]),('_02',[1,2,4,5]),('_05',[1,2,3,4,5]),('_03',[2]),('_04',[4])]
k=0
for folder,ids in picks:
    for i in ids:
        im=Image.open(f'{TR}/{folder}/Sprite_0{i}.png').convert('RGBA')
        add_nature('tree',im,56+(k%3)*4,f'tree_{k:02d}'); k+=1
pine='/tmp/oga/gen/pine.png'
if os.path.exists(pine): add_nature('pine',Image.open(pine).convert('RGBA'),60,'pine_0')
# immagini generate con Kive (sfondo tolto con tools/keywhite.py)
G='/tmp/oga/gen'
add_building('cannone',[1,2,3],Image.open(f'{G}/cannone.png').convert('RGBA'),fit=1.0,name='cannone')
add_building('porto',[1,2],Image.open(f'{G}/porto.png').convert('RGBA'),fit=1.15,name='porto')
add_building('miniera',[1,2,3,4],Image.open(f'{G}/miniera.png').convert('RGBA'),fit=1.1,name='miniera')
json.dump(manifest,open(f'{OUT}/manifest.json','w'),indent=1)
print('alberi:',k)
