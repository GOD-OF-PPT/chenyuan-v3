"""Three hand-composed landscape folios: the summit, the valley and the free sea."""
from shanshui import *
from jade import blade
def song(k):
 seed(375+k)
 c=start(480,420,2)
 skyColors=[['111832','675880','df9977','171739'],['143646','609885','fac779','e7b16f'],['041838','17607b','abcfbf','84d6bb']][k]
 draw([(0,0),(480,0),(480,420),(0,420)],grad(0,0,0,402,*skyColors))
 for n in range(210):
  x=U(0,480);y=U(0,280)
  dot(x,y,U(.45,1.52),'b7fffcd1')
  if n%26==0:
   line(x-5,y,x+5,y,sun,.5);line(x,y-5,x,y+5,sun,.6)
 x,y=[(244,153),(307,171),(183,125)][k]
 dot(x,y,144,glow(x,y,145,'bbffe0ac','00fff0af'))
 dot(x,y,76,grad(x,y-75,x,y+75,'fffce7','ffe9af' if k!=2 else 'abfff7'))
 for r in [85,88,122]:dot(x,y,r,'92ffedb1',.8)
 for j in range(5):fog(U(40,444),U(132,245),452,24,'f7e3bb',47)
 for n in range(11):
  x=n*48;y=U(123,214) if n in [0,1,9,10] else U(204,263)
  ridge(x,y,U(98,164),211,[['54344f','536180','8f7486'],['205a54','619c7e','978a4d'],['0a3f5c','237079','4cbaa9']][k])
 for j in range(5):fog(U(60,440),U(253,353),480,19,'f4e3c3',63)
 if k==0:
  ridge(236,287,217,138,['221c36','21223b','050d20'])
  for i in range(-2,3):
   save(239+i*60,177+19*i*i,1,-i*15);blade(0,0,1.27-abs(i)*.29,180,'ffc795');restore()
  for i in range(145):dot(U(50,450),U(282,415),U(.5,2),pick(['ffc478','ffae5e']))
 elif k==1:
  for j in range(20):
   x=pick([U(-20,138),U(330,490)])
   pine(x,U(282,370),U(.51,1.47),'123e39','baac5b')
  for j in range(22):
   x=U(58,456);y=U(278,329)
   pagoda(x,y,U(.45,1.19),R(1,2),'2a3538')
   dot(x,y,21,glow(x,y,21,'c4ffc75b','00ffcc56'))
  pagoda(166,287,1.78,5,'162b2d')
 else:
  draw([(0,269),(480,269),(480,420),(0,420)],grad(0,269,0,420,'58a397','064563','071731'))
  for i in range(240):
   x=U(0,480);y=U(270,419)
   oval(x,y,U(4,33),U(.4,1.4),pick(['633ca391','490b1c40','985ce6cc']))
   if i%3:oval(U(122,233),y,U(5,28),U(.4,1.5),'93fff1c2')
  save(293,333)
  draw('M-86 -23 Q-5 1 88 -28 L59 2 Q-5 15 -66 3','0a2236',gold,2)
  line(0,-13,0,-169,'4e3927',3)
  draw('M0 -162 Q85 -79 64 -47 L0 -24','eee5b8',gold,1.5)
  draw('M-6 -148 Q-65 -65 -66 -39 L-9 -24','efae5a')
  arc('M3 -120 L37 -97 M3 -80 L59 -67','a08b68',2)
  draw('M-2 -162 Q-25 -171 -51 -155 L-1 -152','cc3423')
  restore()
 for i in range(12):
  x=U(29,453);y=U(70,181)
  save(x,y,U(.26,.7),U(-30,30))
  draw('M-14 -5 Q-6 -6 0 0 Q8 -9 16 -6 Q6 -4 0 4 Q-3 -2 -14 -5','112231')
  restore()
 draw([(0,309),(480,309),(480,420),(0,420)],grad(0,309,0,420,'000b1d27','66071a22','071a22'))
 export(['ending_sword','ending_guardian','ending_sage'][k],glaze(finish()).resize((560,490)).convert('RGB'),93)
if __name__=='__main__':
 sun='ffe6a3'
 for i in range(3):song(i)
