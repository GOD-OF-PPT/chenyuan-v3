"""Separate a painted actor at garment seams. Layout uses 1000x1000 normalised
drawing coordinates. Runtime pivots are stored in original-image coordinates."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFilter,ImageChops
import json
root=Path(__file__).resolve().parents[1]
cfg=json.loads((root/'artwork/rigs.json').read_text('utf8'))
parts=[];data={}
for key,rig in cfg.items():
 im=Image.open(root/'src/assets/actors'/(key+'.webp')).convert("RGBA")
 w,h=im.size
 obj=data[key]={"w":w,"h":h,"base":int(rig['center']*w/1000),"grip":rig.get("grip",[625,440]),"pieces":{}}
 remainder=Image.new('L',im.size,255)
 for name,points in list(rig['pieces'].items())+[('body',[rig['center'],445])]:
  px,py,*xy=points
  def x(v):return round(w*v/1000)
  def y(v):return round(h*v/1000)
  if name=='body':layer=remainder
  else:
   mask=Image.new("L",im.size,0)
   ImageDraw.Draw(mask).polygon([(x(i),y(j))for i,j in zip(xy[::2],xy[1::2])],fill=255)
   layer=ImageChops.multiply(mask.filter(ImageFilter.MaxFilter(9)),remainder)
   remainder=ImageChops.subtract(remainder,mask.filter(ImageFilter.MinFilter(15)))
  a=ImageChops.multiply(im.getchannel("A"),layer)
  bounds=a.getbbox()
  if not bounds: continue
  piece=im.copy();piece.putalpha(a)
  parts.append((key,name,piece.crop(bounds),bounds[:2],(x(px),y(py))))
sheet=Image.new("RGBA",(3072,4096))
x=y=5;row=0
for key,name,piece,xy,anchor in sorted(parts,key=lambda p:-p[2].height):
 if x+piece.width+4>sheet.width:
  x=5;y+=row+8;row=0
 sheet.paste(piece,(x,y))
 data[key]['pieces'][name]=[x,y,piece.width,piece.height,*xy,*anchor]
 row=max(row,piece.height);x+=piece.width+8
if y+row>sheet.height:raise ValueError('Increase painting area')
sheet.crop((0,0,sheet.width,y+row+4)).save(root/'src/assets/actors/moon_layers.webp',quality=94,method=5,alpha_quality=100)
(root/'src/runtime/brush-rigs.js').write_text('  // Generated from artwork/rigs.json by scripts/rig-atlas.py\n  const brushRigs = '+json.dumps(data,indent=2)+';\n',encoding='utf8',newline='\n')

