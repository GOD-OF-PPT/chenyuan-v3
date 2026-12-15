"""Press illustrations from the production art exports, not gameplay captures."""
from pathlib import Path
from PIL import Image,ImageOps,ImageDraw,ImageFont,ImageFilter
import numpy as np
root=Path(__file__).resolve().parents[1]
assets=root/'src/assets'
out=root/'docs/gallery'
R=Image.Resampling.LANCZOS
def load(key,g='actors'):
 return Image.open(assets/g/(key+'.webp')).convert('RGBA')
def font(size):
 return ImageFont.truetype(str(root/'output/fonts/MaShanZheng.ttf'),size)
def fit(pic,w,h,center=(.5,.5)):
 return ImageOps.fit(pic,(w,h),R,centering=center)
def scale(pic,h):
 return pic.resize((round(pic.width*h/pic.height),h),R)
def gallery():
 roster=[
  ('lu','陆玄松','传功执事','arena_sanctum_hub',.318),
  ('shen','沈清禾','悬壶医修','arena_secret',.44),
  ('player','顾长青','太虚剑主','arena_practice',.42),
  ('pei','裴照','惊鸿重枪','arena_sect',.36),
  ('yan','砚尘','古镜守碑','arena_tower',.47)
 ]
 w,h=396,748
 sheet=Image.new('RGB',(w*len(roster),h),'#e7c785')
 for j,(key,name,role,env,center) in enumerate(roster):
  panel=fit(load(env,'world'),w,h,(.2,.5)).filter(ImageFilter.GaussianBlur(13))
  panel=Image.blend(panel,Image.new('RGBA',panel.size,'#102832'),.43)
  portrait=scale(load('portrait_'+key),775 if key!='player' else 819)
  panel.alpha_composite(portrait,(int(w*.5-portrait.width*center),-7))
  a=np.asarray(panel.convert('RGB'),dtype='f')
  t=np.linspace(0,1,h)[:,None,None]
  dye=np.clip((t-.54)/.5,0,1)**1.17
  panel=Image.fromarray(np.uint8((1-dye)*a+dye*np.array([4,15,21])))
  d=ImageDraw.Draw(panel)
  d.text((w/2,610),name,font=font(68),fill='#fff4d4',anchor='mm',stroke_width=1,stroke_fill='#514636')
  d.text((w/2,682),' '.join(role),font=font(28),fill='#ffe2aa',anchor='mm')
  for side in [-1,1]:
   x=w/2+side*100
   d.line((x,682,x+side*42,682),fill='#d0a967',width=1)
   d.polygon([(x-5,682),(x,677),(x+5,682),(x,687)],fill='#edcc8e')
  sheet.paste(panel.crop((0,0,w-2,h)),(j*w,0))
 sheet.save(out/'moon-cast.webp',quality=93,method=5)
def front():
 cover=load('moon_cover','interface')
 title=scale(load('moon_title','interface'),358)
 cover.alpha_composite(title,(94,415))
 d=ImageDraw.Draw(cover)
 d.text((472,825),'月 照 青 岚',fill='#7e3927',font=font(62),anchor='mm')
 cover.convert('RGB').save(out/'moon-cover.webp',quality=92,method=5)
def sheets():
 w,h=560,315
 world=Image.new("RGB",(w*3,h*3),'#142630')
 for i,key in enumerate(['wilderness','sanctum_hub','sect','secret','tower','terrace','wanjian_tomb','cloud_sea_sky','practice']):
  world.paste(fit(load('arena_'+key,'world'),w-3,h-3),(w*(i%3),h*(i//3)))
 world.save(out/'moon-world.webp',quality=92,method=5)
 cast=Image.new('RGBA',(1800,1040),'#22343d')
 for i,key in enumerate(['actor_lu','actor_shen','actor_player_battle','actor_pei','actor_yan','enemy_wolf','actor_player_flight','actor_player_dash','char_player_seated','enemy_serpent','spirit_crane','spirit_carp','spirit_dragon']):
  if i<5:width,height,y,ix=360,470,0,i
  elif i<10:width,height,y,ix=360,260,470,i-5
  else:width,height,y,ix=600,310,730,i-10
  im=load(key,'actors' if i<10 else 'interface')
  im.thumbnail((width-20,height-20),R)
  cast.alpha_composite(im,(ix*width+(width-im.width)//2,y+(height-im.height)//2))
 cast.convert('RGB').save(out/'moon-poses.webp',quality=92,method=5)
if __name__=='__main__':
 gallery();front();sheets()
