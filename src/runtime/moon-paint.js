  // Local, pigment-based Canvas compositor. All spatial arguments are in arena
  // coordinates. Brush strips are transported along a parametrised centre line.
  const pigment=(()=>{
    const tau=Math.PI*2, {sin,cos,atan2,hypot}=Math;
    const clamp=x=>Math.min(1,Math.max(0,x)), lift=x=>1-(1-clamp(x))**3;
    const hue={azure:"#79fff1",iris:"#dcabff",ivory:"#ffdf8d",blood:"#ff8659",ink:"#061827"};
    const ready=im=>im?.complete&&im.naturalWidth>0;
    function tint(col){
      if(hue[col])return col;
      if(!col||typeof col!=="string")return "azure";
      if(/ff[1-9a-b]|red|asura|fire/.test(col))return "blood";
      if(/gold|ff[d-f]|ffe|sun/.test(col))return "ivory";
      if(/thunder|purple|violet|#[bdce][679ab]../.test(col))return "iris";
      return "azure";
    }
    function place(x,y,a=0,opacity=1) {
      ctx.save();ctx.translate(x,y);ctx.rotate(a);
      ctx.globalAlpha*=clamp(opacity);
    }
    function plate(name,x,y,w,h,a=0,alpha=1,blend="source-over",reverse=false) {
      const im=IMG_CACHE[name];
      if(!ready(im)||alpha<=0||!(w>0)||!(h>0))return;
      place(x,y,a,alpha);
      if(reverse)ctx.scale(-1,1);
      ctx.globalCompositeOperation=blend;
      ctx.drawImage(im,-w/2,-h/2,w,h);
      ctx.restore();
    }
    function glow(x,y,r,k="azure",a=1,skew=1,rot=0) {
      plate("bloom_"+tint(k),x,y,2*r,2*r*skew,rot,a,"lighter");
    }
    function line(x,y,X,Y,w,k="azure",a=1) {
      if(!(w>0&&a>0))return;
      ctx.save();ctx.globalAlpha*=clamp(a);ctx.strokeStyle=hue[k]||k;ctx.lineWidth=w;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.stroke();ctx.restore();
    }
    function silk(x,y,X,Y,thickness,k="azure",a=1,haze=false) {
      const dist=hypot(X-x,Y-y);
      if(dist<1||thickness<=0)return;
      plate("silk_"+k,(x+X)*.5,(y+Y)*.5,dist,thickness,atan2(Y-y,X-x),a,haze?"lighter":"source-over");
    }
    function curve(path,start,end,size,k,a=1,n=20,light=false) {
      const ink=IMG_CACHE["silk_"+k];
      if(!ready(ink)||!(a>.005&&end-start>.004&&size>0))return;
      let [x,y]=path(start);
      const steps=Math.max(6,Math.ceil(n*(end-start)));
      const stride=ink.naturalWidth/steps,h=ink.naturalHeight;
      ctx.save();
      ctx.globalCompositeOperation=light?"lighter":"source-over";
      ctx.globalAlpha*=clamp(a);
      for(let i=0;i<steps;i++) {
        const [u,v]=path(start+(end-start)*(i+1)/steps);
        const dx=u-x,dy=v-y,d=hypot(dx,dy);
        if(d>.1) {
          const ux=dx/d,uy=dy/d;
          ctx.save();
          ctx.transform(ux,uy,-uy,ux,x,y);
          ctx.drawImage(ink,stride*i,0,stride,h,-.66,-size/2,d+1.32,size);
          ctx.restore();
        }
        x=u;y=v;
      }
      ctx.restore();
    }
    function shard(x,y,a,r,k,opacity=1) {
      if(!(r>.2))return;
      place(x,y,a,opacity);ctx.fillStyle=hue[k]||k;
      ctx.beginPath();ctx.moveTo(-r*.75,0);ctx.lineTo(0,-r*.15);ctx.lineTo(r,0);ctx.lineTo(0,r*.13);ctx.closePath();ctx.fill();
      ctx.fillStyle="#fffbe2";ctx.beginPath();ctx.moveTo(-r*.72,0);ctx.lineTo(r*.04,-r*.13);ctx.lineTo(r,0);ctx.fill();
      ctx.restore();
    }
    function spray(x,y,t,a,r,n,k) {
      if(t<0||t>=1)return;
      for(let i=1;i<=n;i++) {
        const ang=a+sin(i*5.11)*1.19+(i%5===0?Math.PI:0),rad=r*(.25+.75*((19*i)%29)/29)*lift(t);
        const px=x+cos(ang)*rad,py=y+sin(ang)*rad*.78+53*t*t;
        shard(px,py,ang+t*.44,(1-t)*(3+i%7*1.3),i%4?k:"ivory",1-t*t);
      }
    }
    function sabre(x,y,a,length,k,alpha=1) {
      if(length<2)return;
      place(x,y,a,alpha);
      const w=length*.042;
      ctx.scale(length/120,length/120);
      ctx.fillStyle=hue[k];ctx.strokeStyle="#ecffe8";ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(-33,-4);ctx.lineTo(49,-2.8);ctx.lineTo(71,0);ctx.lineTo(49,2.8);ctx.lineTo(-33,4);ctx.closePath();ctx.fill();ctx.stroke();
      line(-30,0,65,0,1.4,"#fffdf4");line(-57,0,-29,0,5,"#0e2934");
      line(-57,0,-29,0,2,"ivory");line(-32,-10,-32,10,3,"ivory");shard(-32,0,0,10,"ivory");
      ctx.restore();
    }
    function glyph(x,y,c,size,k,alpha=1) {
      place(x,y,0,alpha);
      ctx.font="bold "+Math.round(size)+"px KaiTi, STKaiti, serif";
      ctx.textAlign="center";ctx.textBaseline="middle";
      ctx.strokeStyle="#071323ab";ctx.lineWidth=3;ctx.strokeText(c,0,0);
      ctx.fillStyle=hue[k]||k;ctx.fillText(c,0,0);ctx.restore();
    }
    function seal(x,y,r,angle,k,opacity,squash=.56) {
      place(x,y,0,opacity);ctx.scale(1,squash);
      plate("gilt_astrolabe",0,0,r*2,r*2,angle,.85,"lighter");
      glow(0,0,r*.85,k,.66);
      ctx.restore();
    }
    function bird(s,still,low) {
      const v=clamp((s.age-.19)/.49),f=clamp(s.age/.16)*clamp((1.12-s.age)/.37);
      if(f<=0)return;
      const t=still?.45:v,b=s.angle,h=Math.sin(v*Math.PI),side=cos(b)<0?-1:1;
      const x=s.x+cos(b)*s.distance*t,y=s.y+sin(b)*s.distance*t;
      if(!still){
        for(let j=-2;j<=2;j++){
          if(low&&Math.abs(j)===1)continue;
          const ribbon=u=>{
            const d=s.distance*u, l=j*(12+26*sin(u*Math.PI))+sin(10*u+j)*18;
            return [s.x+cos(b)*d-sin(b)*l,s.y+sin(b)*d+cos(b)*l-23-41*sin(u*Math.PI)];
          };
          curve(ribbon,clamp(t-.78),t,j===0?99:41,j%2?"ivory":"azure",f*(j===0?.9:.74),18,true);
        }
      }
      const belly=y-44-h*44;
      glow(x,belly,175,"azure",.58*f);
      if(!low&&!still){
        for(let n=0;n<16;n++){
          const k=n%2===0?1:-1,d=(18+n*10)*(1.18-v*.33);
          const xx=x-cos(b)*d*.41-sin(b)*d*k,yy=belly-sin(b)*d*.56+cos(b)*d*k*.64;
          shard(xx,yy,b-k*.32,16+7*sin(n),n%3?"azure":"ivory",f*.9);
        }
      }
      plate("spirit_crane",x,belly,264+112*h,167+73*h,still?0:sin(2*b)*.22-.12*side,f,"screen",side<0);
      if(!still) {
        const q=clamp((s.age-.4)/.49);
        if(q>0){
          const fx=s.x+cos(b)*s.distance*q,fy=s.y+sin(b)*s.distance*q;
          for(const sign of [-1,1])silk(fx-cos(b)*78+sin(b)*s.r*sign,fy-sin(b)*78-cos(b)*s.r*sign,fx,fy,45,"ivory",f,true);
        }
      }
    }
    function fish(s,still,low) {
      const x=s.tx,y=s.ty, t=still?.69:s.age,r=s.r;
      const fade=clamp(t/.17)*clamp((s.duration-t)/.41);
      const phase=clamp(t/1.17);
      const arc=(u,side)=>{
        const a=side+u*7.6,dist=(1-u**3)*r;
        return [x+cos(a)*dist,y+sin(a)*dist*.65-43*sin(u*Math.PI)];
      };
      seal(x,y+12,r*.91,t*.84,"blood",.47*fade);
      for(let i=0;i<2;i++){
        const a=i*Math.PI;const p=arc(phase,a);
        if(!still){
          curve(u=>arc(u,a),Math.max(0,phase-.43),phase,113,i?"ivory":"blood",fade*.9,44);
          if(!low)curve(u=>arc(u,a),Math.max(0,phase-.62),phase,52,"ivory",fade*.75,50,true);
        }
        const next=arc(phase+.001,a);
        const ang=atan2(next[1]-p[1],next[0]-p[0]);
        glow(p[0],p[1],88,"blood",fade*.68);
        plate("spirit_carp",p[0],p[1],160,105,ang,fade*clamp((1.2-t)*5),"screen");
      }
      if(t>=1.17){
        const q=(t-1.17)/.48;
        glow(x,y,223*lift(q*4),"ivory",fade);
        for(let j=0;j<10;j++){
          const a=tau*j/10;
          silk(x,y,x+cos(a)*r*lift(q*2),y+sin(a)*r*.7*lift(q*2)-56*sin(q*Math.PI),40,"blood",fade,true);
        }
        const p=arena.player;
        const u=lift(q*1.5);
        curve(f=>[x+(p.x-x)*f,y+(p.y-y)*f-89*sin(f*Math.PI)],clamp(u-.53),u,33,"ivory",fade,24,true);
      }
    }
    function companion(still,low,danger) {
      const s=rainSpirits.current;
      if(!s)return;
      ctx.save();
      ctx.globalAlpha*=danger?.56:.96;
      if(s.k==="crane")bird(s,still,low);
      else fish(s,still,low);
      const q=s.reply;
      if(q && q.t<.65){
        const v=still?.58:clamp(q.t/.44),a=clamp((.65-q.t)*5);
        const x=q.x+v*(q.tx-q.x),y=q.y+v*(q.ty-q.y)-41;
        const koi=s.k==="carp";
        const path=u=>[q.x+u*(q.tx-q.x),q.y+u*(q.ty-q.y)-41-68*sin(Math.PI*u)];
        curve(path,Math.max(0,v-.63),v,73,koi?"blood":"ivory",.94*a,18,true);
        if(koi){
          const p=arena.player;
          for(const side of [0,Math.PI]){
            const angle=side+v*4.35;
            curve(u=>[p.x+72*cos(angle+u*2.59),p.y-39+84*sin(angle+u*2.59)],0,1,38,"ivory",a,20,true);
            plate("spirit_carp",p.x+72*cos(angle),p.y-39+77*sin(angle),107,72,angle+1.5,a,"screen");
          }
        }else{
          plate("spirit_crane",x,y-68*sin(Math.PI*v),205,136,0,a,"screen",q.tx<q.x);
          if(v===1&&!still)spray(x,y,clamp((q.t-.44)/.21),-1.57,77,10,"ivory");
        }
      }
      ctx.restore();
    }
    return {tau,sin,cos,atan2,hypot,clamp,lift,hue,tint,place,plate,glow,line,silk,curve,shard,sabre,spray,glyph,seal,companion};
  })();
