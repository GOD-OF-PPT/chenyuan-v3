"""青岚问剑. Original landscape scroll. No input photographs or legacy images."""
from brush import *
W,H=1600,960
gold='ffdf91'
pale='fff5c5'
def sky():
 h,w=H*2,W*2
 y,x=np.ogrid[:h,:w]
 cloud=sum(noise(w,h,s*2,s)*a for s,a in [(230,.9),(112,.62),(54,.4),(24,.2),(12,.15),(5,.05)])
 dy=(y-h*.3)*1.13
 radius=np.sqrt((x-w*.736)**2+dy**2)
 t=np.clip(1-radius/1710+cloud/500+noise(w,h,60,7)*.00055,0,1).astype('f')
 lut=['071e2d','0c3847','1b5764','357979','88b4a3','cfce9c','ffe0a2','fff5ca']
 base=np.empty((h,w,3),'f')
 for k in range(3):
  base[:,:,k]=np.interp(t,np.linspace(0,1,len(lut)),[int(c[k*2:k*2+2],16) for c in lut])
 for a in [1.8,2.2,2.6,2.8]:
  val=np.exp(-((dy+(x-2400)*a*.32)/U(9,92))**2)
  base+=val[...,None]*np.array([12,10,4])
 return bitmap(base)
def pine(x,y,s,col='0c3036',edge='b4a260'):
 save(x,y,s)
 def bough(x,y,L,a,n):
  u=x+L*cos(a)
  v=y+L*sin(a)
  m=x+.44*L*cos(a+.36)
  l=y+.44*L*sin(a+.36)
  line(x,y,m,l,col,.102*L)
  line(m,l,u,v,col,.071*L)
  line(m,l-.032*L,u,v-.03*L,edge,.011*L)
  if n:
   bough(u,v,L*U(.59,.9),a+U(-.45,.6),n-1)
   bough(m,l,L*U(.48,.87),a+pick([-1,1])*U(.47,1.43),n-1)
  else:
   for i in range(11):
    xx=u+U(-9,9);yy=v+U(-4,2)
    oval(xx,yy,U(2,6),U(1,2.8),col)
    if i%3==0:line(xx-2,yy-1.8,xx+1,yy-2.4,edge,.34)
 bough(0,0,42,-1.85,4)
 restore()
def pagoda(x,y,k,t=4,shade='1c4341'):
 save(x,y,k)
 for i in range(t):
  a=22-i*2.9; y=-i*17
  draw([(-a*.72,y),(-a*.72,y-15),(a*.72,y-15),(a*.72,y)],shade)
  for j in range(-3,4):
   xx=j*a*.193
   line(xx,y-1,xx,y-11,pick([gold,'eca765',shade]),1.1)
  draw([(-a*1.4,y-16),(-a,y-14),(0,y-23 if i<t-1 else y-31),(a,y-14),(a*1.4,y-16),(a*1.16,y-12),(0,y-10),(-a*1.16,y-12)],shade)
  arc([(-a*1.4,y-16),(-a,y-14),(0,y-23 if i<t-1 else y-31),(a,y-14),(a*1.4,y-16)],gold,.7)
  for j in [-1,1]:dot(j*a*1.18,y-10,1.2,pale)
 line(0,y-31,0,y-46,shade,1.4)
 dot(0,y-38,2,shade)
 restore()
def rough(n,slope=.62):
 z=np.zeros(n)
 for v in range(1,10):
  count=2**v+1
  z+=np.interp(np.arange(n),np.linspace(0,n,count),rng.normal(size=count))*slope**v
 return z
def ridge(x,y,w,h,colors,detail=1,tip=0):
 n=max(70,int(w*1.45));u=np.linspace(-1,1,n)
 profile=(1-np.abs(u)**1.14)**.65
 profile+=rough(n)*.088
 profile-=profile[n//2]-1
 top=y+h*(1-profile)
 xx=x+u*w/2
 points=list(zip(xx,top))
 drift=U(-.28,.18)
 draw(points+[(x+w*.54+drift*h,y+h*1.5),(x-w*.55+drift*h,y+h*1.5)],grad(x,y,x,y+h,*colors))
 for i in range(0,n,R(3,6)):
  v=top[i];z=xx[i];l=U(.15,.82)*h;f=U(.7,6)
  offset=drift*l+U(-.11,.11)*l
  shade=pick(['20032330','30002227','1afce29e','13021526','15f9f0ca','26021925'])
  draw([(z,v),(z+f,v+4),(z+offset*.5+f*1.4,v+l*.41),(z+offset,v+l),(z+offset*.32-f*.8,v+l*.38)],grad(z,v,z,v+l,shade,'000c2731'))
  if detail and v<y+h*.7:
   for _ in range(4):
    u=U(0,.7)
    line(z+offset*u,v+l*u,z+offset*u+U(-3,3),v+l*u+U(2,18),pick(['28b9d8b1','21001125','13ffffdb']),U(.4,1.7))
 arc(points,'71ffe8a4',.8)
 for i in range(0,n,5):
  if R(0,2)>0: continue
  z=xx[i];v=top[i];r=U(1,7)*detail
  if r>0:
   oval(z,v,r,r*.48,colors[0])
   if i%3==0:line(z-r*.62,v-r*.46,z+r*.3,v-r*.46,'91ffe8a4',.67)
 if tip:pagoda(x,y+2,tip)
def fog(x,y,width,a,ink,opacity):
 for j in range(9):
  z=U(-a,a);p=x+U(-width*.42,width*.42);r=U(.21,.67)*width;t=U(1,a*.56)
  oval(p,y+z,r,t,grad(p-r,y,p+r,y,'00'+ink,('%02x'%opacity)+ink,'00'+ink))
 for j in range(6):
  px=x+U(-width*.6,width*.6); py=y+U(-a,a)
  line(px,py,px+U(30,width*.38),py,'34'+ink,U(.42,1.36))

def background():
 seed(365)
 c=start(W,H)
 c.save();c.scale(.5,.5)
 c.drawImage(sk.Image.fromarray(np.array(sky().convert('RGBA')),colorType=sk.ColorType.kRGBA_8888_ColorType),0,0)
 c.restore()
 for i in range(330):
  dot(U(0,W),U(0,440),U(.25,1.42),pick(['b9fff5cb','66eaedbe','63ffd395']))
 save(1154,247)
 dot(0,0,282,glow(0,0,282,'ffe39f','61ffcb6a','00ffe3ab'))
 dot(0,0,129,grad(0,-129,0,129,'fff9d8','ffe7a7','f2a559'))
 for r,l in [(136,1.6),(147,.6),(186,.85),(191,.5),(231,1.2),(237,.5),(299,.4)]:dot(0,0,r,'caffefab',l)
 for i in range(120):
  c.rotate(3)
  line(0,188,0,188+(12 if i%5==0 else 4),'f7fff1c0',.8)
  if i%15==0:
   draw([(0,199),(-3,215),(0,258),(3,215)],'c3fffbd7')
   dot(0,215,5,'edbd65',1.5)
  if i%5==0:
   dot(0,231,2,pale)
   line(0,149,0,155,'cdfffbce',1.2)
 arc('M-350 150 Q-130 60 350 -182','ddfff1aa',.9)
 restore()
 for x in range(550,1750,81):
  y=U(270,425)
  ridge(x,y,U(140,350),450,['77a39a','d1ce9f','f1d392'],0)
 fog(1120,365,850,60,'ffecb9',100)
 for i in range(9):
  x=480+145*i
  y=U(315,460)
  ridge(x,y,U(130,280),440,['447f7b','86b5ab','ccc99e'],.4,.42 if i in (1,4,8) else 0)
 for i in range(4):fog(1140,448+68*i,1040,42,'fff4c6',84)
 ridge(1192,323,248,464,['23575b','4e9990','bfcfb1'],1)
 pagoda(1194,322,.97,6)
 for q in range(12):pagoda(1190+U(-53,51),U(337,399),U(.24,.56),R(1,3))
 for q in range(3):arc(f'M935 {406+4*q} Q1050 {508+q*4} 1165 {357+q*4}','35605c',1.3)
 for i in range(54):
  t=i/54; x=935+230*t
  y=406+204*t-253*t*t
  line(x,y,x,y+9,'285054',.6)
 for x,y,w in [(1540,165,210),(1588,257,320),(1390,420,210),(640,280,270),(836,412,340),(935,369,97)]:
  ridge(x,y,w,550,['134054','418d86','aed2ae'],1)
  pine(x,y+20,.42,'193e42')
 for i in range(20):
  x=U(390,1710);y=U(538,861)
  fog(x,y,U(330,690),U(8,32),'fff3c6',52)
 for x,y,w in [(671,524,256),(1422,574,118),(1541,510,342),(482,410,320),(358,184,170),(291,309,315)]:
  ridge(x,y,w,660,['0b2a3b','164759','4e9591'],1)
  if x>1400:pine(x,y+18,.69)
 for i in range(7):fog(958,687+i*35,1079,38,'ffedbd',54)
 ridge(90,123,556,820,['051b29','153244','2e5553'],1)
 ridge(186,470,567,611,['0a2533','092133','21525c'],1)
 ridge(405,598,490,600,['0c2833','154757','418c88'],1)
 for i in range(17):pine(U(35,350),U(510,700),U(.2,1.23),'081e2a','5d8270')
 draw([(0,0),(960,0),(960,H),(0,H)],grad(0,0,960,0,'e8051624','b6041d2e','69052a3b','00021625'))
 for i in range(40):
  x=U(690,1570);y=U(91,399)
  if 1028<x<1254:continue
  save(x,y,U(.28,1),U(-25,25))
  draw('M-15 -6 Q-7 -6 0 0 Q7 -10 14 -9 Q4 -5 1 3 Q-4 -2 -15 -6','1d4047')
  restore()
 for x,y,w,h in [(1583,665,450,432),(1407,753,541,320),(915,806,489,311),(672,883,496,187),(292,804,595,274)]:
  ridge(x,y,w,h,['092130','041421','092131'])
 pine(1578,677,2.1,'081f29','c69355')
 pine(1442,755,.87,'071c23','dbac70')
 pine(65,945,2.35,'041726','7c6441')
 pine(414,882,1.03,'071826','ac8458')
 for j in range(167):
  x=U(755,1480);y=775+(x-1089)**2*.00049+U(0,132);w=U(11,65)
  draw([(x-w,y+R(-2,5)),(x+U(-12,11),y-5),(x+w,y),(x+w*.73,y+15),(x-w*.9,y+17)],'061a22','15424a',.6)
  arc([(x-w,y+3),(x,y-5),(x+w*.65,y-1)],pick(['6ecd9057','b3ae9d6e','5393935c']),U(.45,1.68))
 draw([(0,745),(1600,745),(1600,960),(0,960)],grad(0,765,0,960,'00051924','ff031521'))
 return c
if __name__=='__main__':
 background()
 finish().resize((1600,960)).save("output/painting.png")

