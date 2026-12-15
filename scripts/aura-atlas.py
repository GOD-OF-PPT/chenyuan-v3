"""Moonfall · pigment and light plates. Originals in NumPy/Pillow, no input images."""
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
from pathlib import Path
import random,math
dst=Path('src/assets/interface')
rng=np.random.default_rng(15925)
random.seed(971)
def clip(z):return np.clip(z,0,1)
def save(name,arr):
 Image.fromarray(np.uint8(clip(arr)*255)).save(dst/(name+'.webp'),quality=94,method=5)
def noise(w,h,u,v):
 im=Image.fromarray(rng.random((v,u),dtype=np.float32))
 return np.array(im.resize((w,h),Image.Resampling.BICUBIC),dtype='f')-.5
def palette(z,key):
 cols=[np.asarray(list(bytes.fromhex(x)))/255 for x in key.split()]
 return np.stack([np.interp(z,np.linspace(0,1,len(cols)),c) for c in np.array(cols).T],-1)
def wash(k,pigment):
 w,h=960,192
 x,y=np.meshgrid(np.linspace(0,1,w),np.linspace(-1,1,h))
 envelope=np.sin(x*np.pi)**.65*(.29+.69*x)
 hairs=noise(w,h,9,72)*.65+noise(w,h,23,122)*.25
 n=noise(w,h,7,15)*.85+noise(w,h,17,25)*.36
 d=y/(envelope+.005)
 density=(.65-np.abs(d+.03-n*.24)*.68+hairs*.37+n*.51)
 vig=clip(np.minimum(x*6,(1-x)*18))
 alpha=clip(density*1.6)*vig
 alpha=np.maximum(alpha,np.exp(-np.abs(d)*1.36)*.47*vig)
 core=clip(1-np.abs(d-.27-.11*n)*5.1)
 strands=clip(hairs*2.6+np.sin(d*48)*.13+(n-.23)*.8)*clip(1-np.abs(d)*.75)
 shine=clip(core*.93+strands*.8+alpha*.77)
 alpha=clip(alpha+strands*.67+core*vig*.91)
 rgb=palette(shine,pigment)
 save("silk_"+k,np.dstack([rgb,alpha]))
for k,c in {
 'azure':"05284d 0063b6 08dccb bffff5 fffff3",
 'ivory':"341409 b44117 ffa427 fff39d fffff9",
 'iris':"161344 352e99 ad68ff e2beff fff8ff",
 'blood':"360a14 a62518 f44832 ff9747 fff0af",
 'ink':"010715 07121e 032739 104d67 73aa9f"}.items():wash(k,c)
def sun(k,pigment):
 m=512
 y,x=np.mgrid[-1:1:m*1j,-1:1:m*1j]
 rad=np.hypot(x,y);a=np.arctan2(y,x)
 n=noise(m,m,39,39)*.28+noise(m,m,15,15)*.38
 i=1.34*np.exp(-rad*8)+.48*np.exp(-rad*2.2)
 for slope,w in [(0,.36),(.84,.26),(-.4,.15),(1.57,.4),(2.1,.2)]:
  i+=np.exp(-np.abs(np.sin(a+slope))*rad*63)*np.exp(-rad*2.4)*w
 f=clip(i+np.sin(a*44+np.cos(a*29)*2)*.07*(1-rad)**2+n*.21)*clip(1-rad**2)
 save("bloom_"+k,np.dstack([palette(f,pigment),clip(f*1.3)]))
sun('azure','041b33 0674ad 61ffff fffff3')
sun('ivory','491c03 fa8015 ffe69b fffffc')
sun('iris','161345 6935df df8aff ffffff')
sun('blood','300513 bf1933 ff6435 fffde6')
def halo():
 m=1024
 art=Image.new("RGBA",(m,m),(0,0,0,0))
 d=ImageDraw.Draw(art)
 g='#f0c579'
 def xy(a,r):return 512+math.cos(a)*r,512+math.sin(a)*r
 for r,w in [(480,2),(470,4),(450,1),(407,5),(400,1),(340,1),(310,4),(268,1),(124,4),(113,1)]:
  d.ellipse((512-r,512-r,512+r,512+r),outline=g,width=w)
 for i in range(96):
  a=i*math.tau/96
  d.line((xy(a,424),xy(a,448)),fill='#fff6bc',width=6 if i%4==0 else 2)
  if i%4==0:
   d.polygon([xy(a,489),xy(a+.02,470),xy(a,452),xy(a-.02,470)],fill='#ffefa6')
   d.line([xy(a-.08,322),xy(a-.024,351),xy(a,387),xy(a+.024,351),xy(a+.08,322)],fill=g,width=4)
  if i%12==0:
   for j in [-1,1]:
    d.line([xy(a,120),xy(a+j*.32,206),xy(a+j*.16,241),xy(a+j*.032,220),xy(a,302)],fill='#e5b279',width=4)
   d.polygon([xy(a,147),xy(a+.06,189),xy(a,225),xy(a-.06,189)],fill='#ffffff')
   for j in range(3):
    b=math.pi/84*(3-j*.6)
    d.line([xy(a-.105,278+j*18),xy(a-b*.6,278+j*18)],fill=g,width=7)
    d.line([xy(a+.105,278+j*18),xy(a+b*.6,278+j*18)],fill=g,width=7)
 for i in range(7):
  a=i*math.tau/7
  d.line([xy(a,106),xy(a+3*math.tau/7,106)],fill='#ffffdc',width=3)
 soft=art.filter(ImageFilter.GaussianBlur(7))
 Image.alpha_composite(soft,art).resize((736,736),Image.Resampling.LANCZOS).save(dst/'gilt_astrolabe.webp',quality=96)
halo()
def splash():
 m=760
 art=Image.new('RGBA',(m,m))
 d=ImageDraw.Draw(art)
 for i in range(340):
  th=random.uniform(-3.14,3.14)
  vx=math.cos(th);vy=math.sin(th)
  r=30+random.random()**1.9*325
  x=m/2+vx*r;y=m/2+vy*r
  w=random.uniform(.7,10)
  d.polygon([(x,y),(x-vx*r*.39+vy*w,y-vy*r*.39-vx*w),(x-vx*r*.81,y-vy*r*.81),(x-vx*r*.25-vy*w*.48,y-vy*r*.25+vx*w*.48)],fill=(5,11,25,random.randint(35,249)))
  for j in range(4):
   q=random.random()*4;u=x+random.uniform(-19,19);v=y+random.uniform(-19,19)
   d.ellipse((u-q,v-q,u+q,v+q),fill=(10,24,34,random.randint(75,254)))
 art.resize((512,512),Image.Resampling.LANCZOS).save(dst/'splash_ink.webp',quality=90)
splash()
