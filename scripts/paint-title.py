"""Render the gold-leaf lettering. See docs/美术需求.md."""
from PIL import Image,ImageDraw,ImageFont,ImageFilter,ImageOps,ImageChops
from pathlib import Path
import numpy as np, random, math
random.seed(36)
rng=np.random.default_rng(36)
out=Path('src/assets/interface')
def smooth(z):
 z=np.clip(z,0,1)
 return z*z*(3-2*z)
def bitmap(z):return Image.fromarray(np.clip(z,0,255).astype('uint8'))
def noise(w,h,f):
 return np.asarray(bitmap(rng.normal(128,45,(max(1,h//f),max(1,w//f)))).resize((w,h),Image.Resampling.BICUBIC),dtype='f')-128
def lettering():
 w,h=1540,590
 m=Image.new('L',(w,h))
 font=ImageFont.truetype('output/fonts/ZhiMangXing.ttf',580)
 for ch,(x,y,sx,sy,angle) in zip('尘缘问道',[(24,50,392,476,7),(412,121,345,395,4),(762,117,307,366,8),(1047,37,470,492,7)]):
  glyph=Image.new('L',(900,900))
  ImageDraw.Draw(glyph).text((30,0),ch,fill=255,font=font)
  glyph=glyph.crop(glyph.getbbox()).resize((sx,sy),Image.Resampling.LANCZOS)
  glyph=glyph.rotate(angle,expand=True,resample=Image.Resampling.BICUBIC)
  glyph=glyph.crop(glyph.getbbox()).resize((sx,sy))
  m.paste(255,(x,y,x+sx,y+sy),glyph)
 yy,xx=np.mgrid[:h,:w]
 brush=noise(w,h,3)*.12+noise(w,h,1)*.085+noise(w,h,27)*.075
 faded=smooth((yy-181)/430)
 gold=np.array([255.,252,223])-faded[...,None]*np.array([8,60,115])+brush[...,None]+noise(w,h,105)[...,None]*.12
 alpha=np.array(m).astype('f')
 alpha[brush<-14]*=.35
 # Dry edges and ink flecks
 f=np.array(m.filter(ImageFilter.MinFilter(9)),dtype='f')
 alpha-=np.where((alpha-f>4)&(brush<-3),120,0)
 title=bitmap(gold)
 title.putalpha(bitmap(alpha))
 title.save(out/'v3_brush.webp',quality=97,method=6)
if __name__=='__main__':
 lettering()
