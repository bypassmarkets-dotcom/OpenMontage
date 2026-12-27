import numpy as np, rasterio, json, io, math, urllib.request, sys
from rasterio.warp import reproject, Resampling
from rasterio.transform import from_bounds
from concurrent.futures import ThreadPoolExecutor
from scipy import ndimage as nd
from PIL import Image, ImageDraw
Image.MAX_IMAGE_PIXELS=None
R='/home/claude/OpenMontage/'
OUT=dict(w=103.13,s=16.50,e=103.98,n=17.62); IN=dict(w=103.27,s=16.77,e=103.71,n=17.27)
B='https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/48/Q/%s/2025/1/S2A_48Q%s_20250102_0_L2A/%s.tif'
def warp(box,w,band,n,res=Resampling.cubic):
    h=round(w*(box['n']-box['s'])*110.6/((box['e']-box['w'])*106.5)); T=from_bounds(box['w'],box['s'],box['e'],box['n'],w,h)
    a=np.zeros((n,h,w),np.float32)
    def one(t):
        d=np.full((n,h,w),np.nan,np.float32)
        with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_MULTIRANGE='YES'), rasterio.open(f'{t}_{band}.tif') as r:
            for i in range(n): reproject(rasterio.band(r,i+1),d[i],src_nodata=0,dst_nodata=np.nan,dst_transform=T,dst_crs='EPSG:4326',resampling=res)
        return d
    with ThreadPoolExecutor(2) as ex: ds=list(ex.map(one,['UD','UE']))
    m=np.where(np.isnan(ds[0]),ds[1],ds[0]); return np.nan_to_num(m)
def dem(box,w):
    z=12;n=2**z;x=lambda l:(l+180)/360*n;y=lambda l:(1-math.asinh(math.tan(math.radians(l)))/math.pi)/2*n
    x0,x1,y0,y1=int(x(box['w'])),int(x(box['e'])),int(y(box['n'])),int(y(box['s']))
    M=np.zeros(((y1-y0+1)*256,(x1-x0+1)*256),np.float32)
    def g(q):
        i,j=q
        a=np.asarray(Image.open(io.BytesIO(urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{i}/{j}.png').read())).convert('RGB')).astype(np.float32)
        M[(j-y0)*256:(j-y0+1)*256,(i-x0)*256:(i-x0+1)*256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
    with ThreadPoolExecutor(16) as ex: list(ex.map(g,[(i,j) for i in range(x0,x1+1) for j in range(y0,y1+1)]))
    h=round(w*(box['n']-box['s'])*110.6/((box['e']-box['w'])*106.5))
    lon=np.linspace(box['w'],box['e'],w);lat=np.linspace(box['n'],box['s'],h)
    M=nd.gaussian_filter(M,1.3)
    return nd.map_coordinates(M,np.meshgrid([ (y(l)-y0)*256-.5 for l in lat],(lon+180)/360*n*256-x0*256-.5,indexing='ij'),order=1,mode='nearest')
np.save('dem_out.npy',dem(OUT,1800)); np.save('dem_in.npy',dem(IN,1800))
for nm,b,w in(('out',OUT,3072),('in',IN,4096)):
    np.save(f'tci_{nm}.npy',warp(b,w,'TCI',3).clip(0,255).astype(np.uint8)); np.save(f'nir_{nm}.npy',warp(b,w//2,'B08',1)[0].astype(np.float32)); np.save(f'scl_{nm}.npy',warp(b,w//2,'SCL',1,Resampling.nearest)[0].astype(np.uint8))
    a=np.load(f'tci_{nm}.npy'); print(nm,a.shape,a.mean((1,2)),(a.sum(0)==0).mean())
    Image.fromarray(np.moveaxis(a,0,-1)).resize((900,round(900*a.shape[1]/a.shape[2]))).save(f'pv_{nm}.jpg')
