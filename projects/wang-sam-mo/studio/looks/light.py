import numpy as np, json, sys
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from concurrent.futures import ThreadPoolExecutor
exec(open('bake.py').read().split("B='https")[0].split('Image.MAX')[1].split('\n',1)[1])
VEX=6
def shift(a,dy,dx): 
    r=np.pad(a,((max(-dy,0),max(dy,0)),(max(-dx,0),max(dx,0))),mode='edge')
    return r[max(dy,0):max(dy,0)+a.shape[0],max(dx,0):max(dx,0)+a.shape[1]]
def bake(nm,box):
    H=np.load(f'dem_{nm}.npy'); km=(box['e']-box['w'])*106.5/H.shape[1]; z=(H*VEX/1000).astype(np.float32)
    dist=np.unique(np.round(np.geomspace(1,9/km,22)).astype(int))
    def horizon(az):
        dx,dy=np.sin(az),-np.cos(az); m=np.zeros_like(z)
        for k in dist:
            iy,ix=int(round(dy*k)),int(round(dx*k)); L=np.hypot(iy,ix)*km
            np.maximum(m,(shift(z,iy,ix)-z)/L,out=m)
        return np.arctan(m)
    with ThreadPoolExecutor(4) as ex: hs=list(ex.map(horizon,np.linspace(0,2*np.pi,16,endpoint=False)))
    ao=np.mean([1-np.sin(h) for h in hs],0)
    sun=[]
    for az in np.radians([300,306,312,318,324]): sun.append(az)
    with ThreadPoolExecutor(4) as ex: ss=list(ex.map(horizon,sun))
    el=np.radians(26); sh=np.mean([np.clip((el-h)/np.radians(5)+.5,0,1) for h in ss],0)
    sh=nd.gaussian_filter(sh,1); print(nm,'ao',ao.min(),ao.mean(),'sh',sh.mean())
    scl=np.load(f'scl_{nm}.npy'); wat=nd.gaussian_filter((scl==6).astype(np.float32),.8)
    nir=np.load(f'nir_{nm}.npy'); red=np.load(f'tci_{nm}.npy')[0].astype(np.float32)
    sz=(H.shape[1],H.shape[0]); rs=lambda a:np.asarray(Image.fromarray(a.astype(np.float32)).resize(sz,Image.BILINEAR))
    red=rs(red); nir=rs(nir); nd_=(nir/20-red)/(nir/20+red+1); print('ndvi pct',np.percentile(nd_,[5,50,95]))
    veg=np.clip((nd_-np.percentile(nd_,20))/(np.percentile(nd_,97)-np.percentile(nd_,20)),0,1)
    Image.fromarray((np.dstack([ao,sh,rs(wat),veg]).clip(0,1)*255).astype(np.uint8)[...,:3]).save(f'web/lit_{nm}.png')
    Image.fromarray((nd.gaussian_filter(veg,1.2)*255).astype(np.uint8)).save(f'web/veg_{nm}.png')
    H.astype('<f4').tofile(f'web/dem_{nm}.bin')
    Image.fromarray(np.moveaxis(np.load(f'tci_{nm}.npy'),0,-1)).save(f'web/sat_{nm}.jpg',quality=92)
    return H.shape
meta=dict(OUT=OUT,IN=IN); meta['outShape']=bake('out',OUT); sh=meta['inShape']=bake('in',IN)
s=open(R+'wsm-community/scripts/source/wsm-geo.js').read(); g=json.loads(s[s.index('{'):].rstrip().rstrip(';'))
d=json.load(open(R+'projects/wang-sam-mo/web/data/map.json'))
ring=max(d['district'],key=len); SS=2; w,h=sh[1]*SS,sh[0]*SS
px=lambda r:[((x-IN['w'])/(IN['e']-IN['w'])*w,(IN['n']-y)/(IN['n']-IN['s'])*h) for x,y in r]
kmp=(IN['e']-IN['w'])*106.5/w
im=Image.new('L',(w,h));ImageDraw.Draw(im).polygon(px(ring),fill=255); m=np.asarray(im)>0; m=nd.gaussian_filter(m.astype(np.float32),2.2)>.5
sd=(nd.distance_transform_edt(~m)-nd.distance_transform_edt(m))*kmp
sd=nd.gaussian_filter(sd,1.5)[::SS,::SS]; sd.astype('<f4').tofile('web/sd.bin')
im=Image.new('L',(w,h),255);D=ImageDraw.Draw(im)
for t in g['tambons']: D.line(px(t['c']+t['c'][:1]),fill=0,width=2)
td=nd.gaussian_filter(nd.distance_transform_edt(np.asarray(im)>0)*kmp,1.5)[::SS,::SS]; td.astype('<f4').tofile('web/td.bin')
# smooth ring from the mask for the block's side wall
import rasterio.features as rf
sh2=max((s for s,v in rf.shapes((sd<0).astype(np.uint8)) if v),key=lambda s:len(s['coordinates'][0]))['coordinates'][0]
r=np.array(sh2[:-1]); n=len(r); q=np.array([nd.gaussian_filter1d(r[:,k],2.0,mode='wrap') for k in(0,1)]).T
meta['ring']=[[round(IN['w']+x/sh[1]*(IN['e']-IN['w']),6),round(IN['n']-y/sh[0]*(IN['n']-IN['s']),6)] for x,y in q]
json.dump(meta,open('web/meta.json','w')); print(len(ring),n)
