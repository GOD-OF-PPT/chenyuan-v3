"""Convert selected atelier paintings into small sRGB WebP exports for the game."""
from pathlib import Path
from PIL import Image,ImageChops,ImageEnhance,ImageFilter,ImageOps,ImageDraw
import numpy as np
import sys,json
root=Path(__file__).resolve().parents[1]
studio=root/'output/remake'
out=root/'src/assets'
settings=json.loads((root/'artwork/palette.json').read_text('utf8'))
def image(key,foreground=False):
 if foreground:return Image.open(studio/'cuts'/(key+'.png')).convert("RGBA")
 return Image.open(next((studio/'renders').glob(key+'_0*.png'))).convert("RGB")
def save(im,key,group="actors",quality=91):
 im.save(out/group/(key+'.webp'),quality=quality,method=5)
def cut(key,flip=False,crop=None):
 im=image(key,True)
 if crop: im=im.crop(crop)
 edit=settings.get('isolation',{}).get(key,{})
 if edit.get("keep"):
  path=edit["keep"]
  m=Image.new("L",im.size)
  ImageDraw.Draw(m).polygon([(a*2,b*2) for a,b in zip(path[::2],path[1::2])],255)
  im.putalpha(ImageChops.multiply(im.getchannel('A'),m.filter(ImageFilter.GaussianBlur(1.4))))
 data=np.asarray(im).copy()
 for a,b,c,d in edit.get("erase",[]):data[b:d,a:c,3]=0
 if edit.get("whites"):
  area=Image.new("L",im.size);brush=ImageDraw.Draw(area)
  for bounds in edit["whites"]:brush.rectangle(bounds,fill=255)
  floor=np.min(data[:,:,:3],axis=2)
  mask=np.asarray(area.filter(ImageFilter.GaussianBlur(13)),dtype=float)/255
  data[:,:,3]=np.uint8(data[:,:,3]*(1-mask*np.clip((floor-197.)/43,0,1)))
 if edit.get("smoke"):
  dark=np.min(data[:,:,:3],axis=2)
  l,h=edit["smoke"]
  data[:,:,3]=np.uint8(data[:,:,3]*np.clip((h-dark.astype("f"))/(h-l),0,1))
 if "vignette" in edit:
  h,w=data.shape[:2];y,x=np.ogrid[:h,:w]
  r=edit["vignette"]
  edge=np.minimum(np.minimum(x,w-x-1),np.minimum(y,h-y-1))
  data[:,:,3]=np.uint8(data[:,:,3]*np.clip(edge/(r*w),0,1))
 if "erase_poly" in edit:
  for path in edit["erase_poly"]:
   mask=Image.new('L',im.size)
   ImageDraw.Draw(mask).polygon([(a*2,b*2) for a,b in zip(path[::2],path[1::2])],255)
   data[:,:,3]=np.uint8(data[:,:,3]*(1-np.asarray(mask.filter(ImageFilter.GaussianBlur(2)),dtype=float)/255))
 for a,b,c,d in edit.get('blackhair',[]):
  tile=data[b:d,a:c];r,g,b=[tile[:,:,i].astype(float) for i in range(3)]
  f=np.clip((r-g-8)/22,0,1)*np.clip((192-g)/59,0,1)
  tone=.29*r+.48*g+.23*b
  for i,dye in enumerate([tone*.58,tone*.71,tone*.89+7]):
   tile[:,:,i]=np.uint8(tile[:,:,i]*(1-f)+dye*f)
 im=Image.fromarray(data)
 if flip:im=ImageOps.mirror(im)
 box=im.getchannel('A').point(lambda a:255 if a>54 else 0).getbbox()
 if not box:raise RuntimeError(key)
 return im.crop(box)
def resized(im,height):
 return im.resize((round(im.width*height/im.height),height),Image.Resampling.LANCZOS)
def fit(im,w,h,cx=.5,cy=.5):
 return ImageOps.fit(im,(w,h),Image.Resampling.LANCZOS,centering=(cx,cy))
def char(name,ss):
 key=ss.get('source','bust_'+name)
 art=cut(key,ss.get('flip',False),ss.get('crop'))
 if 'face' in ss:bust=image(key).crop(ss['face'])
 else:bust=fit(image(key),360,360,.5,.22)
 if ss.get('flip'):bust=ImageOps.mirror(bust)
 if not ss.get('portraitOnly'):save(fit(bust,288,288),'char_'+name)
 # Dry-pigment extinction at the cut edges of the cloth and hair.
 art=resized(art,min(1152,art.height))
 data=np.array(art); y,x=np.ogrid[:art.height,:art.width]
 soft=np.clip((np.minimum(x,art.width-x-1)/(.107*art.width))**1.55,0,1)
 if ss.get('wash',True): data[:,:,3]=np.uint8(data[:,:,3]*soft)
 save(Image.fromarray(data),'portrait_'+name,quality=93)
def full(key,ss):
 im=cut(ss['source'],ss.get('flip',False),ss.get('crop'))
 im=resized(im,ss.get('h',660))
 if ss.get('duotone'):
  alpha=im.getchannel('A');im=ImageOps.colorize(im.convert('L'),ss['duotone'][0],ss['duotone'][1]);im.putalpha(alpha)
 im=im.filter(ImageFilter.UnsharpMask(1,95,3))
 save(im,key,ss.get('group','actors'),94)
def bg(ss,name):
 im=image(ss['source'])
 if ss.get('flip'):im=ImageOps.mirror(im)
 if ss.get('crop'):im=im.crop(ss['crop'])
 if ss.get('spirit'):
  # Export spirits with TRUE VP8X RGBA alpha channel + transparent rotation safety margin (never black-backed RGB!)
  w,h=im.size
  y,x=np.ogrid[:h,:w]
  edge=np.clip(np.minimum(np.minimum(x,w-1-x),np.minimum(y,h-1-y))/(w*.095),0,1)
  arr=np.maximum(0,np.asarray(im,dtype='f')-11)
  if name=='spirit_crane':arr=arr*np.array([.68,1.17,1.24])
  if name=='spirit_dragon':arr=arr*np.array([.73,1.11,1.23])
  maxc=arr.max(axis=2)
  alpha=np.clip((maxc-10.0)/135.0,0,1)*edge
  rgb=np.clip(arr/np.maximum(alpha[...,None],0.16),0,255)
  rgba=np.zeros((h,w,4),dtype=np.uint8)
  rgba[:,:,:3]=np.uint8(rgb)
  rgba[:,:,3]=np.uint8(np.clip(alpha*255.0,0,255))
  rgba[rgba[:,:,3]<2,:3]=0
  im=Image.fromarray(rgba,mode='RGBA')
  pad_x,pad_y=int(round(w*.14)),int(round(h*.14))
  canvas_im=Image.new('RGBA',(w+2*pad_x,h+2*pad_y),(0,0,0,0))
  canvas_im.paste(im,(pad_x,pad_y))
  canvas_im=fit(canvas_im,*ss.get('size',[660,452]))
  canvas_im.save(out/ss.get('group','interface')/(name+'.webp'),quality=92,alpha_quality=100,method=5)
  return
 save(fit(im,*ss.get('size',[1536,928])),name,ss.get('group','interface'),92)
if __name__=='__main__':
 selected=set(sys.argv[1:])
 for group,fn in [('portraits',char),('actors',full),('plates',lambda n,v:bg(v,n))]:
  for key,entry in settings.get(group,{}).items():
   if not selected or key in selected:fn(key,entry)

