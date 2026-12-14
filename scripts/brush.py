"""Small drawing primitives for the original paint plates. Dimensions are in design units."""
import sys, random, re, math
from pathlib import Path
sys.path.append(str(Path('output/deps').resolve()))
import skia as sk
from PIL import Image,ImageDraw,ImageFilter,ImageFont,ImageChops
import numpy as np
from math import pi,sin,cos
from random import uniform as U, choice as pick, randint as R
out=Path('src/assets/interface')
out.mkdir(exist_ok=True)
def seed(n=8129):
 global rng
 random.seed(n)
 rng=np.random.default_rng(n)
seed()
def start(w,h,k=2):
 global surf,canvas
 surf=sk.Surface(round(w*k),round(h*k))
 canvas=surf.getCanvas()
 canvas.clear(0)
 canvas.scale(k,k)
 return canvas
def finish():
 return Image.fromarray(surf.makeImageSnapshot().toarray(colorType=sk.ColorType.kRGBA_8888_ColorType,alphaType=sk.AlphaType.kUnpremul_AlphaType))
def color(c):
 if isinstance(c,str):return int(c if len(c)==8 else 'ff'+c,16)
 return int(c)
def paint(c,width=0):
 p=sk.Paint(AntiAlias=True,StrokeWidth=width,StrokeJoin=sk.Paint.kRound_Join,StrokeCap=sk.Paint.kRound_Cap)
 if isinstance(c,sk.Shader):p.setShader(c)
 else:p.setColor(color(c))
 if width:p.setStyle(sk.Paint.kStroke_Style)
 return p
def grad(x,y,u,v,*colors):
 return sk.GradientShader.MakeLinear([(x,y),(u,v)],[color(c) for c in colors])
def glow(x,y,r,*colors):
 return sk.GradientShader.MakeRadial((x,y),r,[color(c) for c in colors])
def draw(d,c=None,stroke=None,width=1):
 if isinstance(d,str):
  p=sk.Path()
  for cmd,coords in re.findall(r'([MLQCZ])([^MLQCZ]*)',d):
   xy=list(map(float,re.findall(r'[-.\d]+',coords)))
   if cmd=='Z':p.close();continue
   n={'M':2,'L':2,'Q':4,'C':6}[cmd]
   for i in range(0,len(xy),n):
    {'M':p.moveTo,'L':p.lineTo,'Q':p.quadTo,'C':p.cubicTo}[cmd](*xy[i:i+n])
    if cmd=='M':cmd='L'
 elif isinstance(d,sk.Path):p=d
 else:
  p=sk.Path()
  p.addPoly(d,c!=None)
 if c is not None:canvas.drawPath(p,paint(c))
 if stroke is not None:canvas.drawPath(p,paint(stroke,width))
def arc(d,c,w=1):draw(d,None,c,w)
def line(x,y,u,v,c,w=1):canvas.drawLine(x,y,u,v,paint(c,w))
def dot(x,y,r,c,w=0):canvas.drawCircle(x,y,r,paint(c,w))
def oval(x,y,a,b,c,w=0):canvas.drawOval(sk.Rect.MakeLTRB(x-a,y-b,x+a,y+b),paint(c,w))
def save(x=0,y=0,k=1,angle=0):
 canvas.save()
 canvas.translate(x,y)
 canvas.rotate(angle)
 canvas.scale(k,k)
def restore():canvas.restore()
def bitmap(z):return Image.fromarray(np.clip(z,0,255).astype('uint8'))
def noise(w,h,fx,fy=None):
 return np.asarray(bitmap(rng.normal(128,45,(max(1,h//(fy or fx)),max(1,w//fx)))).resize((w,h),Image.Resampling.BICUBIC),dtype='f')-128
def glaze(im,v=1):
 w,h=im.size
 arr=np.asarray(im,dtype='f')
 pigment=noise(w,h,1)*.122+noise(w,h,6)*.065+noise(w,h,34)*.085+noise(w,h,84)*.07
 arr[...,:3]+=v*pigment[...,None]
 return bitmap(arr)
def export(name,im=None,q=94):
 if im is None:im=finish()
 im.save(out/(name+'.webp'),quality=q,method=4,exact=True)

