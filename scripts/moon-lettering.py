"""月照青岚 · title and dry-brush menu. Rasterised with the OFL Zhi Mang Xing face."""
import math,random
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter
random.seed(113)
rng=np.random.default_rng(573)
target=Path("src/assets/interface")
def rough(w,h,fx,fy):
 return np.asarray(Image.fromarray(rng.normal(0,1,(fy,fx)).astype("f")).resize((w,h),Image.Resampling.BICUBIC))
def surface(x):return Image.fromarray(np.uint8(np.clip(x,0,255)))
def render():
 w,h=1600,750
 font=ImageFont.truetype("output/fonts/ZhiMangXing.ttf",550)
 m=Image.new("L",(w,h))
 for ch,(x,y,sx,sy,a) in zip("尘缘问道",[(62,64,421,520,11),(424,176,354,429,3),(796,128,316,445,10),(1088,131,484,503,4)]):
  glyph=Image.new('L',(900,900));ImageDraw.Draw(glyph).text((30,5),ch,font=font,fill=255)
  g=glyph.crop(glyph.getbbox()).rotate(a,expand=True,resample=Image.Resampling.BICUBIC)
  g=g.crop(g.getbbox()).resize((sx,sy),Image.Resampling.LANCZOS)
  m.paste(255,(x,y,x+sx,y+sy),g)
 d=ImageDraw.Draw(m)
 for j in range(53):
  t=random.uniform(0,1)
  d.line([(40+22*t,666+44*t),(417,619+24*t),(754,605+18*t),(1228+250*t,695+random.randrange(21))],width=random.randint(1,3),fill=random.randint(107,251))
 for i in range(182):
  x=random.randrange(40,w-55)
  y=math.sin(x/440+3.1)*67+684
  r=random.random()**5*9
  dy=random.randrange(-40,36)
  d.ellipse((x,y+dy,x+2*r,y+dy+r),fill=random.randrange(95,230))
 alpha=np.asarray(m,dtype="f")
 texture=rough(w,h,520,422)*.6+rough(w,h,89,121)*.35+rough(w,h,1550,625)*.53
 edge=np.array(m.filter(ImageFilter.MinFilter(9)))
 alpha=np.where((alpha-edge>5)&(texture<-.5),alpha*.34,alpha)
 alpha*=np.where(texture<-1.72,.38,1)
 pigment=np.array([10.,34.,39.])+texture[...,None]*6+rough(w,h,20,16)[...,None]*6
 im=surface(pigment);im.putalpha(surface(alpha));im.save(target/'moon_title.webp',quality=96)
def menu():
 w,h=1152,220
 m=Image.new("L",(w,h));d=ImageDraw.Draw(m)
 for i in range(1170):
  v=random.random()
  y=28+v*157
  shake=26*abs(v-.5)*2
  left=max(4,random.normalvariate(130-110*v,19+shake))
  right=min(w-2,random.normalvariate(1040-44*v,26+shake))
  d.line([(left,y+random.uniform(-10,12)),(332,y-3),(825,y+5),(right,y+random.uniform(-12,14))],fill=random.randint(219,255),width=random.randint(1,5))
 for i in range(150):
  x=random.choice([1,990])+random.random()*154;y=random.uniform(24,194)
  r=random.random()**4*9;d.ellipse((x,y,x+r,y+r*.78),fill=205)
 color=np.array([9,49,57])+rough(w,h,52,7)[...,None]*4.1+rough(w,h,602,135)[...,None]*4
 im=surface(color);im.putalpha(m);im.save(target/'moon_brush.webp',quality=94)
render();menu()
