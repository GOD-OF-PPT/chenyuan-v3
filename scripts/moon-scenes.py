"""Art direction for title, keyframe and playable surfaces. Run after inkcast-export."""
import numpy as np
from pathlib import Path
from PIL import Image,ImageOps,ImageFilter,ImageEnhance
import sys
root=Path(__file__).resolve().parents[1]
studio=root/'output/remake'
R=Image.Resampling.LANCZOS
def src(key):
 return Image.open(next((studio/'renders').glob(key+'_0*.png'))).convert("RGB")
def plate(key,w,h,center=(.5,.5)):
 return ImageOps.fit(src(key),(w,h),R,centering=center)
def paint(im):
 return Image.fromarray(np.uint8(np.clip(im,0,255)))
def save(data,key,group='interface',quality=92):
 (data if isinstance(data,Image.Image) else paint(data)).save(root/'src/assets'/group/(key+'.webp'),quality=quality,method=5)
def ease(a):
 t=np.clip(a,0.,1.)
 return t*t*(3-2*t)
class Frame:
 def __init__(self,w,h,seed=1502):
  self.w=w;self.h=h;self.size=w,h
  self.y,self.x=np.mgrid[:h,:w].astype('f')
  self.x/=w;self.y/=h
  self.rng=np.random.default_rng(seed)
 def noise(self,n,k):
  grain=self.rng.normal(0,1,(k,n)).astype('f')
  return np.array(Image.fromarray(grain).resize(self.size,Image.Resampling.BICUBIC))
 def mist(self):
  return self.noise(13,7)*.61+self.noise(21,23)*.19+self.noise(57,63)*.13+self.noise(182,172)*.07
 def push(self,key,ratio):
  layer=Image.new('RGB',self.size);w,h=self.size
  layer.paste(plate(key,w,h),(int(w*ratio),0))
  return np.asarray(layer,dtype='f')
def cover():
 f=Frame(2100,1260);x=f.x;y=f.y
 base=np.asarray(plate('moon',*f.size),dtype='f')
 sky=np.array([244,238,216])
 dist=np.hypot((x-.23)*2.8,(y-.47)*1.24)
 fog=f.mist()
 strength=(.93-.56*ease((dist-.38)*1.78))-.04*fog
 a=ease((x-.28+fog*.032+.044*np.cos(y*6))/.255)*ease((x-.228)/.098)
 fogged=base+(sky-base)*strength[...,None]
 data=fogged+(f.push('cover',.228)-fogged)*a[...,None]
 data+=(f.noise(2100,1260)*2.4+fog*2.7)[...,None]
 save(data,'moon_cover',quality=95)
 f=Frame(1728,972);x=f.x;y=f.y
 night=np.asarray(plate('temple',*f.size).filter(ImageFilter.GaussianBlur(6)),dtype='f')*.68
 a=ease((x-.222+f.mist()*.038+y*.043)/.269)*ease((x-.211)/.084)
 save(night+(f.push('shen_scene',.211)-night)*a[...,None],'still_shen',quality=94)
def pavement(f,col,dist):
 x,y=f.x,f.y
 # Offset seams and cracks, from large slate pavers to fine surface grain.
 d=f.mist()*.005+f.noise(381,319)*.0011
 u=(x*1.37+y+.4+d)*6.55
 v=(x*1.37-y+1+d)*6.55
 a,b=np.floor(u),np.floor(v)
 cell=.5*np.sin(a*4.83+14.22*b)+.5*np.sin(b*15.42+a*.54)
 d=np.minimum(.5-np.abs(u-a-.5),.5-np.abs(v-b-.5))
 value=.86+.14*cell+np.minimum(1,d*43)*.38+f.mist()*.1+f.noise(440,353)*.053
 value+=ease((d-.009)*192)*ease((.033-d)*125)*.18
 value*=1.16-.42*dist
 data=value[...,None]*np.array(col,dtype='f')
 return data
def court(key,source,col,mask,accent,light=.34):
 f=Frame(1792,1008,sum(map(ord,key)))
 x=f.x;y=f.y
 env=plate(source,*f.size)
 fog=f.mist()
 dx=x-.5;dy=y-.542
 r=np.hypot(dx*1.85,dy*1.52)
 if key=='arena_wilderness':
  # Place all principal lanterns on the outer ring. The old centrepiece is covered.
  env=plate(source,round(f.w*1.36),round(f.h*1.29))
  env=env.crop((int(f.w*.234),int(f.h*.12),int(f.w*.234)+f.w,int(f.h*.12)+f.h))
 if key=='arena_terrace':
  env=ImageEnhance.Color(env).enhance(1.47)
 data=np.asarray(env,dtype='f')
 stone=pavement(f,col,r)
 xi=np.clip(((x+f.noise(76,411)*.003)*f.w).astype('i'),0,f.w-1)
 yi=np.clip(((y*.83+f.noise(28,366)*.018+fog*.034)*f.h).astype('i'),0,f.h-1)
 reflected=np.asarray(plate(accent,*f.size).filter(ImageFilter.GaussianBlur(4)),dtype='f')[yi,xi]
 vein=f.noise(13,62)*.23+f.noise(48,233)*.15
 rain=ease(fog+vein*.41+.69)*light
 stone+=reflected*rain[...,None]
 # Soft pool of coloured light across the arena.
 stone+=np.array([12,19,25])*np.exp(-r*r*5)[...,None]
 edge=r+.044*fog+.042*vein
 coverage=ease((edge-mask[0])/(mask[1]-mask[0]))
 if key=="arena_wilderness":
  coverage=np.maximum(coverage,ease((edge-.45)*6)*np.clip((data[:,:,0]-118)/95,0,1)*.72)
 data=stone+(data-stone)*coverage[...,None]
 data*=(1-.32*ease((r-.69)/.46))[...,None]
 data+=(f.noise(*f.size)*1.85)[...,None]
 save(data,key,'world',91)
if __name__=='__main__':
 if len(sys.argv)<2 or 'cover' in sys.argv:cover()
 courts=[
 ('arena_wilderness','cg_hof2',[13,30,48],[.28,.74],'temple',.51),
 ('arena_sanctum_hub','cg_pool',[43,62,71],[.42,.86],'cg_garden',.2),
 ('arena_sect','cg_cliff',[43,46,49],[.31,.65],'moon',.24),
 ('arena_secret','cg_ice',[8,41,70],[.27,.79],'cg_ice',.3),
 ('arena_tower','cg_hell',[34,22,29],[.13,.51],'cg_hell',.31),
 ('arena_terrace','cg_high',[32,44,76],[.24,.74],'cg_high',.26),
 ('arena_wanjian_tomb','cg_blade',[12,33,46],[.17,.69],'cg_blade',.26),
 ('arena_practice','cg_rain',[18,35,43],[.39,.89],'nightroad',.47)
 ]
 for args in courts:
  if len(sys.argv)<2 or args[0] in sys.argv:court(*args)
 if len(sys.argv)<2 or 'sky' in sys.argv:
  save(plate('cg_sky',1792,1008),'arena_cloud_sea_sky','world')
