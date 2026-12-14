"""Rain at Qinglan, the atlas, and the illustrated drawer headings."""
from shanshui import *
from PIL import ImageOps,ImageEnhance
terrain=Path('src/assets/world')
def opening():
 seed(7727)
 c=start(1600,960,1.5)
 draw([(0,0),(1600,0),(1600,960),(0,960)],grad(0,0,0,960,'0c2c42','4c7d83','95b6ad','537984','183540'))
 dot(966,240,415,glow(966,240,415,'ffebbd','60ffeda9','00e1fed9'))
 dot(966,240,113,'fff2c4')
 for i in range(13):
  ridge(i*146,U(280,480),U(300,520),610,['446a74','86a699','344c52'],.5)
 for i in range(9):fog(U(0,1600),U(355,593),800,40,'f6e8d4',64)
 for x,y,w in [(580,180,208),(309,330,280),(812,390,211),(1323,266,235),(1090,416,294),(1520,220,510)]:
  ridge(x,y,w,478,['173249','275664','6a9487'],.75)
 pagoda(1084,435,1.43,6,'132d39')
 for i in range(14):pagoda(U(1002,1168),U(477,510),U(.65,1.21),R(1,3),'173a4b')
 for i in range(10):fog(U(0,1600),U(492,592),860,33,'e9e3c0',54)
 for x in range(39,1664,69):
  if 885<x<1168:continue
  ridge(x,U(489,645) if x>530 else U(307,540),U(188,390),420,['082436','21525a','577473'])
  pine(x,U(485,588),U(.64,1.8),'0b2b37','587e7b')
 for y in [591,607,634]:fog(760,y,1327,34,'ded6be',60)
 draw([(0,645),(1600,645),(1600,960),(0,960)],grad(0,645,0,960,'396470','0a2533','071923'))
 for i in range(1100):
  x=U(0,1600);y=U(644,960)
  w=U(8,76)
  oval(x,y,w,U(.35,2),pick(['213e9b9e','364facac','3a041623','20faefd8']))
  if i%5==0:oval(x,y,w*.5,w*.066,'6a90bcb9',.92)
 for x in range(-20,1601,186):
  line(x,650,x+U(-205,225),960,'0e2730',4)
 for y in [681,727,812,937]:
  line(0,y,1600,y,'071b2c',5);line(0,y+4,1600,y+4,'264650',2)
 # Pillars under the old temple's dripping eaves
 for x,w in [(34,144),(282,72),(515,41),(1406,71),(1548,108)]:
  draw([(x-w,-6),(x+w,-6),(x+w,767),(x-w,767)],grad(x-w,0,x+w,0,'111b26','49302e','713831','201c24'))
  for j in range(int(w*.51)):
   xx=x+U(-w,w);line(xx,-4,xx,U(466,758),pick(['46291926','42b1693a']),U(.7,3.6))
  save(x,742,w/43);basepillar();restore()
  for i in [235,249,622,630]:
   line(x-w,i,x+w,i,'101722',7)
   line(x-w,i-4,x+w,i-4,'ac7f4e',.95)
 for i in range(6):
  w=98-i*15
  draw([(-40,-40),(1660,-40),(1660,w-22),(1410,w),(0,w+112)],pick(['161f2b','252328','100f16','281e1c']))
  line(0,w+112,1462,w,'61362a',2.8)
 for i in range(42):
  x=U(17,1600);y=213-x*.082
  line(x,y,x-1,y+U(0,50),'70a3cdd9',U(.8,1.7))
 for x,y,r in [(392,308,1.65),(1346,265,1.22),(598,301,.78)]:
  save(x,y,r)
  line(0,-230,0,0,'0d1a20',2)
  dot(0,0,150,glow(0,0,150,'e8ffa244','45ff7f27','00ff5e27'))
  oval(0,0,30,49,glow(0,-3,57,'fff8bf','ffc860','ec5022'))
  for t in [-1,1]:
   for j in range(4):arc(f'M0 -49 Q{t*(j+1)*14} 0 0 49','9d86251d',.84)
  for j in range(-36,37,6):
   w=(1-j*j/2401)**.5*30
   line(-w,j,w,j,'527c2b18',.95)
  for j in [-46,46]:line(-14,j,14,j,'542421',7)
  line(0,49,0,80,'7a271b',3);line(-2,63,-4,85,'a83119',2)
  restore()
  for i in range(35):
   f=U(-27,27);oval(x+f,U(678,920),U(5,39),U(1,3),'64f8af63')
 for x in [0,91,1580,1649]:pine(x,680,U(3.5,5.7),'051d2b','3c6159')
 for i in range(1763):
  x=U(10,1600);y=U(0,970)
  if 566<x<1415 or R(0,4)==1:line(x,y,x-6,y+U(15,46),pick(['59d4ebf2','28eaf8ff','20a5d3ec']),U(.5,1.25))
 for i in range(176):
  x=U(0,1600);y=U(601,929)
  if 571<x<1130:continue
  save(x,y,U(.21,.81),U(0,359));draw('M-16 0 Q-7 -7 15 -2 Q-8 8 -16 0',pick(['b23616','a2492b','fc7427']));restore()
 export('scene_opening',glaze(finish(),.92).resize((1920,1152)).convert('RGB'),92)
def basepillar():
 for y,w in [(0,63),(-13,55),(-34,50)]:
  draw([(-w,y-15),(w,y-15),(w,y),(0,y+10),(-w,y)],grad(-w,y,w,y,'0c1e2e','384446','142932'),'08141e',2)
def plates():
 seed(108)
 for n,src in [('alchemy','wilderness'),('relic','wanjian_tomb'),('archive','secret'),('parlour','sanctum_hub'),('sanctum','sect'),('tribulation','terrace'),('celestial_spire','tower'),('karma_duality','cloud_sea_sky'),('star_chart','terrace')]:
  im=Image.open(terrain/f'arena_{src}.webp').convert('RGB')
  w,h=im.size
  if n in ('karma_duality','star_chart'):im=ImageOps.mirror(im)
  im=im.crop((0,0,w,int(h*.44))).resize((1024,263),Image.Resampling.LANCZOS)
  if n=='star_chart':im=ImageEnhance.Color(im).enhance(.52)
  export('banner_'+n,im,85)
 im=Image.open(out/'v3_heaven.webp')
 export('heaven_gate',im.crop((1250,0,2390,522)).resize((990,453)),88)
 im=Image.open(terrain/'arena_secret.webp')
 export('scene_secret',im.crop((0,0,im.width,im.height//2)).resize((940,242)),85)
 c=start(1240,670,1.2)
 draw([(0,0),(1240,0),(1240,670),(0,670)],grad(120,20,962,660,'304e54','508483','9db59b','a9bc91'))
 for j in range(270):
  x=U(0,1240);y=U(0,670);w=U(9,90)
  arc(f'M{x} {y} Q{x+30} {y-9} {x+w} {y+3}','648ed0b9',.95)
 for j in range(9):fog(U(10,1200),U(0,660),420,19,'f2daa2',28)
 for x,y,k in [(93,100,.86),(344,128,.67),(215,480,.8),(396,305,1.29),(662,377,.9),(833,230,.77),(1020,116,1),(1105,524,1.36)]:
  save(x,y,k)
  for j in range(8):ridge(U(-124,121),U(-138,21),U(141,210),U(74,233),['143242','1b5453','55917e'],.7)
  pagoda(0,30,1.16,4);restore()
 export('map_kyushu_scroll',glaze(finish()).convert('RGB'),89)
if __name__=='__main__': opening();plates()
