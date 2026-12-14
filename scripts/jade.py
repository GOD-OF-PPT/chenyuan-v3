"""Original heraldry, inventory emblems and small spirits. Renders antialiased 2D paintings."""
from brush import *
import brush as B
ink='09192a';wine='99221b'; honey='ffba42'; fire='f2471e'; plum='b27af2';sea='50caeb';leaf='6ceec3';gold='edbf68';sun='fff8c3';snow='f7fff4'
def begin(scale=3):
 c=start(160,160,scale)
 c.translate(80,80)
 return c
def done(name,q=93):
 img=finish()
 export(name,img.resize((256,256),Image.Resampling.LANCZOS),q)
def shape(d,mid,edge=ink,thick=3):
 draw(d,mid,edge,thick)
def spark(x,y,k=1,col=gold):
 save(x,y,k)
 dot(0,0,22,glow(0,0,22,'9a'+col,'00'+col))
 draw([(0,-14),(2,-2),(10,0),(2,2),(0,14),(-2,2),(-10,0),(-2,-2)],snow)
 restore()
def flecks(col,n=10):
 for j in range(n):
  a=U(0,2*pi);r=U(41,68)
  dot(r*cos(a),r*sin(a),U(.6,1.9),col)
def pearl(x,y,r,col):
 dot(x,y,r+2,ink);dot(x,y,r,glow(x-r*.3,y-r*.45,r*1.38,snow,col,'233046'))
 dot(x,y,r,'fce9b2',1.7)
 oval(x-r*.34,y-r*.47,r*.27,r*.16,'deffffff')
 arc(f'M{x-r*.72} {y+r*.33} Q{x} {y+r} {x+r*.73} {y+r*.39}',col,r*.09)
def lotus(x,y,k=1,col=leaf):
 save(x,y,k)
 for j in [-76,76,-48,48,-29,29,0]:
  save(0,10,.9+.06*cos(j),j)
  shape('M0 18 C-6 8 -33 -6 0 -54 C23 -16 20 -1 0 18',grad(-13,12,0,-48,'134755',col,snow),'113743',2)
  arc('M1 13 Q11 -9 0 -50',sun,2)
  restore()
 arc('M-32 17 Q0 31 32 17',gold,4)
 restore()
def blade(x,y,k,a,mid=leaf):
 save(x,y,k,a)
 shape('M0 -77 L8 -47 7 23 0 37 -7 23 -8 -47',grad(-7,0,7,0,snow,mid,'267277'),ink,2)
 line(0,-72,0,26,snow,1.5)
 line(0,26,0,64,ink,11);line(0,27,0,62,'945938',7)
 for b in range(34,66,6):line(-3,b,3,b-3,gold,2)
 shape('M-25 13 L-10 20 0 13 10 20 25 13 20 24 7 30 0 39 -7 30 -20 24',gold,ink,2)
 arc('M-21 18 L-12 22 0 16 12 22 21 18',sun,2)
 pearl(0,26,6,mid)
 draw([(0,58),(6,65),(0,72),(-6,65)],gold,ink,2)
 restore()
def ring(k,col,n=8):
 save(0,0,k)
 for r,t in [(70,1),(64,2),(43,1.5),(41,.6)]:dot(0,0,r,col,t)
 for i in range(n):
  B.canvas.rotate(360/n)
  draw([(0,72),(4,60),(0,49),(-4,60)],ink,col,1.6)
  arc([(-16,62),(-7,60),(0,45),(7,60),(16,62)],col,1.1)
  dot(0,58,1.7,sun)
  for a in [-1,1]:
   for z in range(3):
    t=8+z*4
    line(a*t,54-t*.35,a*t,56-t*.35,col,1)
 restore()
def gem(x,y,k,a,mid):
 save(x,y,k,a)
 shape('M-11 -35 L4 -56 22 -24 15 29 -7 49 -24 26',grad(-22,29,11,-38,'0a374c',mid,'ebffed'),ink,3)
 draw([(-11,-35),(4,-56),(0,-15),(-7,49),(-23,26)],'77ffffff')
 draw([(22,-24),(15,29),(-7,49),(0,-15)],'55133246')
 arc([(-23,26),(-11,-35),(4,-56),(0,-15),(22,-24)],snow,1.7)
 line(0,-15,-6,40,snow,.9)
 restore()
def base(x,y,k,clr='33636b'):
 save(x,y,k)
 for j in range(3):
  y=-j*7;w=53-5*j
  shape([(-w,y),(-w,y-6),(0,y-14),(w,y-6),(w,y),(0,y+11)],grad(-w,y,w,y,'102030',clr,'182834'),ink,1.8)
  arc([(-w,y-5),(0,y+5),(w,y-5)],gold,1.3)
 restore()
def kiln(col):
 base(0,51,.7)
 for a in [-1,1]:
  line(25*a,24,28*a,52,ink,11)
  line(26*a,26,31*a,54,gold,4)
  dot(39*a,-2,16,ink,10);dot(39*a,-2,16,gold,5)
 shape('M-37 -21 Q-22 -12 -37 3 Q-59 42 0 43 Q59 42 37 3 Q22 -12 37 -21',grad(-43,0,45,0,'113039','327477','103443','2b6f73'),ink)
 for y,r in [(-19,42),(-12,38),(6,40),(25,40),(36,30)]:
  oval(0,y,r,6,'4b3d2e',2);oval(0,y-2,r,6,gold,2.1)
 for x in [-23,0,23]:
  y=14-abs(x)*.12
  pearl(x,y,9,col)
 shape('M-44 -24 L-29 -33 -7 -39 0 -53 7 -39 29 -33 44 -24 0 -18',grad(-40,0,40,0,'233344','ab7246','0f202d'))
 pearl(0,-46,8,col)
 arc('M0 -52 Q-13 -62 7 -75','acfff3c2',2)
def scroll(col):
 shape('M-48 -40 Q-18 -23 4 -41 Q31 -59 46 -39 L46 37 Q27 22 4 37 Q-26 55 -48 37',grad(-40,0,48,2,'c18d48','fff6d8','dbb15e','fff8da'),ink)
 for x in [-47,47]:
  line(x,-50,x,49,ink,13);line(x,-48,x,48,'b64d2b',7)
  for y in [-47,47]:line(x,y-4,x,y+4,gold,11)
 for i in range(4):
  x=i*16-29
  draw([(x-11,21),(x+3,-6-i*6),(x+16,15)],grad(x,-20,x,23,col,'00f0c895'))
 arc('M-34 21 Q-6 5 8 12 L37 5',ink,1.6)
def brush_arc(col):
 for i in range(3):
  save(0,0,1-.13*i,22*i)
  draw('M-58 56 Q38 8 36 -62 L32 -51 39 -73 Q59 4 -58 56',grad(-59,56,36,-65,'00'+col,col,snow))
  arc('M-54 61 Q57 2 44 -66',col,1.5);restore()

def items():
 for name,col in zip(('icon_blade','relic_frost_sword','pet_sword','portal_crimson_sword','item_ascension_seal'),(leaf,sea,gold,fire,plum)):
  begin()
  if name!='icon_blade':ring(.76,col,6)
  else:brush_arc(leaf)
  blade(0,0,1,34 if name in ('icon_blade','relic_frost_sword') else 0,col)
  flecks(col);spark(22,-42,.69);done(name)
 begin();brush_arc(gold)
 for a in [-1,1]:
  save(0,0,.88,a*28)
  draw('M-19 46 Q-28 11 7 -26 C0 10 38 -26 40 -47 Q47 -3 28 14 L1 20 -40 53',grad(-19,46,40,-47,'205276',leaf,snow),ink,2)
  arc('M-40 53 Q3 27 14 7',snow,3)
  restore()
 spark(20,-16,.8);done('icon_seal')
 begin();lotus(0,15,1.21,'ff8299');spark(0,9,.94);done('icon_heart')
 for name,col in [('icon_scroll','385e73'),('scroll_shanhe_sheji','188a7d')]:
  begin();save(0,0,1,-14);scroll(col);restore();flecks(col);done(name)
 for name,col in [('item_healing_pill','fd6753'),('item_spirit_pill',leaf),('item_foundation_pill',sea),('item_golden_pill',honey),('item_nascent_pill',plum),('item_spirit_seed','8add45'),('item_core','ff722d'),('item_dao',gold),('item_soul','df9aff')]:
  begin()
  if name in ('item_core','item_dao','item_soul'):
   ring(.88,col,6)
   gem(0,0,.85,0,col)
  else:
   lotus(0,25,.98,col)
   pearl(0,-9,29,col)
   arc('M-23 -8 Q-13 5 -6 2 Q10 -5 10 -25 M-20 7 Q7 20 21 -10',sun,2)
  flecks(col);spark(17,-35,.9,col);done(name)
 for name,col in [('item_jade',leaf),('prop_frost_crystal',sea),('item_rough_jade','66c49f'),('relic_jade_seal',leaf)]:
  begin()
  if name=='item_rough_jade':
   shape('M-53 2 L-35 -41 0 -57 29 -48 57 -7 44 37 -5 52 -48 34',grad(-40,-38,15,46,'849b84','485864','152e3d'))
   draw('M-28 -43 L12 -18 43 -20 35 4 15 2 -8 38 4 -9',leaf);line(-34,-43,12,-16,sun,2)
  elif name=='relic_jade_seal':
   base(0,31,1.15);lotus(0,-12,.98,col);pearl(0,0,12,col)
  else:
   for x in [-25,25]:gem(x,16,.76,x*1.21,col)
   gem(0,0,1,13,col)
  spark(5,-36,.88,col);flecks(col);done(name)
 begin()
 for i in [-63,-32,59,35,0]:
  save(0,43,U(.65,1.14),i);shape('M0 0 Q-39 -32 4 -97 Q40 -37 0 0',grad(0,0,0,-98,'0b5458','5ce798',sun))
  line(0,-5,4,-79,sun,1.4);restore()
 spark(14,-21);done('item_herb')
 begin();shape('M0 -57 C-105 65 102 72 0 -57',grad(0,-50,0,38,snow,sea,'185d84'));arc('M-8 -27 Q-38 19 -8 23',snow,4);spark(13,20);done('item_dew')
 for name,col in [('item_lotus','f9aebb'),('lotus_pedestal_shrine',leaf)]:
  begin()
  if name!='item_lotus':base(0,40,.93)
  lotus(0,0,1.26,col);spark(7,8);done(name)
 begin();save(0,0,1,28)
 for y,r in [(13,39),(-33,23)]:pearl(0,y,r,'ee9c38')
 line(0,-61,0,-48,ink,17);line(0,-61,0,-56,gold,16)
 arc('M-18 -14 Q-49 -10 -54 38 Q-39 15 -21 4 M13 -12 Q54 -13 41 35',wine,8)
 arc('M-19 -15 Q0 -10 20 -16',fire,11)
 pearl(1,-10,6,leaf);restore();spark(17,29,.64);done('item_immortal_gourd')
def vfx():
 for i,(name,col) in enumerate([('vfx_qimen_bagua_dial',gold),('vfx_relic_dharma_wheel',leaf),('vfx_switch_yin_yang',sea),('vfx_celestial_time_dial',honey),('vfx_ink_dragon_slash',leaf),('vfx_blade_clash_sparks',gold),('vfx_sky_meteor_plunge',fire),('spirit_seal_emblem',plum),('ui_meditation_ink',leaf)]):
  c=begin()
  dot(0,0,77,glow(0,0,77,'22'+col,'10'+col,'00'+col))
  if i in (0,1,2,3,7,8):
   ring(1,col,[8,12,8,12,6,6,6,7,10][i])
   ring(.54,col,6+i)
  if i==2:
   dot(0,0,24,ink)
   draw('M0 -24 C32 -24 32 24 0 24 C-17 24 -17 0 0 0 C16 0 16 -24 0 -24',snow)
   dot(0,-12,3,snow);dot(0,12,3,ink)
  elif i==4:
   for j in range(5):
    c.rotate(5)
    draw('M-63 45 Q-95 -45 0 -71 C84 -70 96 33 31 58 C113 -12 0 -153 -63 45',grad(-69,31,49,-70,'00'+col,col,snow))
    arc('M-50 42 Q-77 -44 -18 -58 Q49 -83 66 -10',col,1)
   draw('M53 1 L65 18 73 1 69 30 74 47 63 42 29 65 33 51 53 22',col,snow,1)
   dot(59,38,3,snow)
  elif i==6 or i==5:
   for j in range(38):
    c.rotate(U(6,16))
    r=U(26,79)
    draw([(0,6),(U(1,4),24),(0,r),(-1,18)],grad(0,6,0,r,'ff'+sun,col,'00'+col))
   spark(0,0,1.74,col)
   if i==6:blade(0,0,.8,180,honey)
  else:
   for j in range(7+i):
    c.rotate(360/(7+i));arc([(0,3),(13,26),(0,56),(-13,26),(0,3)],col,.92)
   spark(0,0,1.15,col)
  export(name,finish())

def fixtures():
 for nm,col in [('prop_guardian_sword_pylon',sea),('prop_ward_pylon',plum),('boss_phase2_totem',fire)]:
  begin()
  base(0,56,.9)
  for i in [-1,1]:
   shape([(30*i,46),(25*i,21),(34*i,-31),(11*i,0),(6*i,26),(8*i,41)],grad(0,-37,0,32,'f3d589','307375','112b38'))
   arc([(i*28,40),(i*19,12),(i*30,-20)],gold,2)
  gem(0,-23,.8,0,col);spark(0,-13,.9,col);done(nm)
 begin();base(0,55,.9)
 shape('M-47 -18 Q-50 -60 0 -65 Q50 -60 47 -18 L45 40 30 47 30 -19 Q0 -70 -30 -19 L-30 47 -45 40',grad(-40,10,45,0,'25666e',gold,'524233'))
 save(0,-2,.77);ring(1,leaf);spark(0,0,1.2);restore();done('prop_bagua_secret_gate')
 begin()
 for x in [-43,43]:line(x,-40,x,56,ink,13);line(x,-44,x,56,'9e5031',7)
 shape('M-52 -31 L50 -31 50 33 -52 33','71452d')
 for i in range(6):
  save(i*14-34,U(-5,2),1,U(-6,6))
  draw([(-6,-21),(6,-21),(6,22),(-6,22)],pick(['ceb884','ffe7ad','e7cb95']))
  for y in range(-13,14,5):line(-3,y,2,y+1,'604635',1.5)
  dot(0,-15,3,wine);restore()
 shape('M-64 -27 L-51 -32 0 -57 51 -32 64 -27 0 -20','112e37')
 arc('M-64 -27 L-49 -32 0 -54 49 -32 64 -27',gold,2.5)
 done('bounty_jade_board')
 for name,col in [('furnace',fire),('furnace_taixu_alchemy',leaf)]:
  begin();kiln(col);spark(0,-44,.74,col);done(name)
 begin();base(0,47,.98)
 shape('M-53 -11 L60 -11 26 11 19 21 30 31 -31 31 -22 8 -47 2',grad(0,-12,0,31,'97b7b5','2a535d','092c41'))
 arc('M-51 -7 L55 -7',sun,3)
 save(-2,-32,1,26)
 line(0,-31,0,32,ink,11);line(0,-32,0,29,'875333',6);shape('M-27 -23 L25 -23 29 -6 19 0 -27 0','2a6073',gold,2)
 restore();spark(7,-19,.94,fire);done('anvil_tiangong_forge')
 begin()
 for x in [-25,25]:line(x,54,-x,23,'5e321c',9)
 for x,y,u,v,w in [(0,-52,0,49,18),(-45,-14,45,-20,11),(-28,16,27,6,9)]:
  line(x,y,u,v,ink,w+5);line(x,y,u,v,'956c47',w)
  line(x-2,y-2,u-2,v-2,'ecbb79',w*.26)
 for y in [-30,-26,2,7,23]:line(-11,y,11,y-1,'d99e55',4)
 dot(0,-44,15,'c4905e');line(-12,-45,12,-45,wine,7);done('prop_puppet_dummy')
 for name,col in [('portal_golden_lantern',honey),('relic_soul_lamp',fire),('relic_cloud_mirror',sea)]:
  begin()
  if name.startswith('portal'):base(0,56,.91)
  if name=='relic_cloud_mirror':
   ring(.9,gold,10);pearl(0,0,33,col);spark(5,-13)
  else:
   line(0,-54,0,51,ink,9);line(0,-56,0,49,gold,4)
   oval(0,-4,30,36,glow(0,-8,44,sun,col,'992216'))
   for i in [-1,1]:
    arc([(i*18,-36),(i*29,-11),(i*21,20),(i*15,26)],ink,4)
   shape('M-40 -33 Q-18 -31 0 -52 Q17 -32 40 -33 L25 -25 -25 -25','0f4144',gold,2)
   arc('M-26 25 L26 25 M-13 31 L13 31',gold,5);spark(0,-8,1.25,col)
  done(name)
 begin();save(0,14)
 shape('M-73 -18 Q-44 -5 0 -7 L72 -30 43 7 15 23 -32 23 -57 5','153747',gold)
 for x in [-29,0,27]:
  import shanshui as S
  S.pagoda(x,-11,.7,2 if x else 4)
  for j in range(3):line(x-14+12*j,4,x-12+12*j,10,gold,3)
 arc('M-59 -5 Q9 15 70 -28 M-46 10 Q-16 23 47 2',honey,2.1)
 restore();done('warship_lingxiao_ark')
def beasts():
 # Fire fox and ink qilin
 for nm,border,mid,hot in [('pet_fox','7f261e','ed5727','ffc663'),('mount_ink_qilin','091c2b','164450','51d5d5')]:
  begin()
  big=nm.startswith('mount')
  for i in range(3):
   save(-32,3,.84 if big else 1,i*30-30)
   shape('M8 24 Q-35 26 -37 1 Q-33 -17 -42 -33 Q-12 -34 -10 -12 L4 2',grad(-35,-29,0,20,hot,mid,border),border)
   draw('M-43 -37 L-27 -12 -28 -24 -14 -15 Q-16 -27 -43 -37',sun)
   restore()
  for x in [-26,17]:
   for i in [-1,1]:
    save(x,12,1,17*i)
    shape('M-12 0 Q-13 13 -4 24 L-9 39 -11 48 6 48 1 42 7 22 12 -3',grad(0,2,0,48,mid,border))
    line(-7,38,3,38,gold,3)
    restore()
  shape('M-40 -4 Q-46 26 -23 24 Q-1 13 14 29 Q41 37 39 -6 L47 -40 12 -34 5 -12 Q-27 -24 -40 -4',grad(6,-40,0,34,hot,mid,border))
  draw('M20 -18 Q12 16 28 22 Q15 23 8 31 Q30 32 43 -6',sun)
  if big:
   arc('M29 -34 L18 -61 1 -73 M18 -56 L24 -70 M13 -39 L-8 -55 -20 -70 M-8 -55 L-26 -55',gold,4)
   for x in [-18,-6,6]:draw([(x-8,-13),(x,9),(x+10,-13)],border,gold,2)
  shape('M18 -13 L6 -45 13 -59 33 -40 49 -56 49 -34 55 -22 70 -16 53 -7 37 -5 13 -9 -1 -5',grad(20,-48,32,-4,hot,mid,border),ink,2)
  draw('M7 -21 L32 -11 56 -21 67 -16 51 -6 28 -5 11 -6 21 -11',snow)
  draw('M13 -53 L29 -35 16 -39',border)
  line(33,-26,44,-19,ink,5);dot(42,-21,2,sun);dot(66,-16,3,ink)
  pearl(36,1,6,hot);done(nm)
 begin()
 for x,y in [(-29,34),(14,34),(-39,15),(33,12)]:
  oval(x,y,11,14,'205b5e');oval(x,y,11,14,ink,2)
 shape('M-55 18 Q-54 -36 -12 -39 Q33 -44 40 15 Q-1 37 -55 18',grad(0,-46,0,15,'4fbea6','20484a','153449'),gold,2.3)
 for i in [-1,0,1]:
  save(i*25-9,-9,1,i*21)
  draw([(-12,0),(0,-20),(13,0),(0,23)],'1d5758',gold,2)
  restore()
 shape('M28 16 Q29 -30 58 -14 L71 0 55 11 43 24','75ceaf')
 dot(50,-4,4,ink);dot(49,-5,1.3,snow);spark(-7,-23,.6);done('pet_turtle')
 begin()
 for i in [-1,1]:
  for j in range(6):
   save(0,8,.99-j*.092,i*(39+10*j))
   shape('M0 12 Q-22 -27 4 -98 Q-1 -64 11 -40 Q27 -15 0 12',grad(0,-90,0,10,'ecf8ff','57bddd','323876'))
   arc('M0 -87 Q-7 -26 8 -2',sun,1.8)
   restore()
 shape('M-18 0 Q-11 -27 3 -33 L20 -19 7 -12 12 11 -11 33 -22 62 -31 57 -14 23',grad(0,-36,0,35,'e3fcff','417bb0','231957'))
 draw([(8,-27),(26,-16),(7,-18)],gold)
 dot(5,-24,3,ink);pearl(0,1,7,sea);done('pet_roc')
if __name__=='__main__':
 seed()
 items();vfx();fixtures();beasts()
def techniques():
 begin()
 for angle in [-38,38,0]:blade(sin(angle*pi/180)*24,0 if angle else -9,.73 if angle else .85,angle,leaf if angle else gold)
 spark(-10,-22,.77);done('stance_dragons')
 c=begin()
 for i in range(6):
  c.rotate(60)
  draw('M0 -25 Q33 -23 62 7 Q38 -33 13 -42 L27 -60 Q0 -54 0 -25',grad(14,-60,35,-25,leaf,snow,'1d948d'),ink,2)
 pearl(0,0,16,leaf);done('stance_orbit')
 begin();save(0,0,1,24)
 shape('M0 -71 L20 -48 13 22 0 45 -13 22 -20 -48',grad(-17,0,22,0,'9c5c21',sun,'b9842f'))
 line(0,-65,0,55,ink,6);line(0,-44,0,58,gold,2)
 shape('M-36 3 L-10 16 0 9 10 16 36 3 27 27 5 31 0 64 -5 31 -27 27',ink,gold)
 pearl(0,24,8,fire);restore();done('stance_summit')
 begin()
 for i in range(4):
  line(-65,-7+i*12,38,-25+i*10,'8629d9e9',3)
 blade(1,-4,1,71,'429bfd')
 spark(33,-15);done('blink_sword')
if __name__=='__main__':techniques()
