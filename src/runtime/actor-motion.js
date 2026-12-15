  // Stage blocking and clothing articulation. Beast profiles face left.
  const actorMotion=(()=>{
    const {sin,cos,hypot,atan2,PI}=Math;
    const {clamp,shard,sabre,glow,plate,line,silk,place}=pigment;
    const wardTimes=new WeakMap(),poses=new WeakMap();
    function wardPose(npc,time){
      if(npc.kind!=="npc_ward")return 0;
      if(!npc.rescued){wardTimes.set(npc,time);return 1;}
      return isReducedMotionActive()?0:clamp(1-(time-(wardTimes.get(npc)??time-1))/.8);
    }
    function drawPiece(info,key,angle,dx=0,dy=0,shine=0){
      const rect=info.pieces[key];
      if(!rect)return;
      const [sx,sy,w,h,x,y,ax,ay]=rect;
      place(ax+dx,ay+dy,angle);
      ctx.drawImage(IMG_CACHE.moon_layers,sx,sy,w,h,x-ax,y-ay,w,h);
      if(shine>.01){
        ctx.globalAlpha*=Math.min(.53,shine);
        ctx.globalCompositeOperation="lighter";
        ctx.drawImage(IMG_CACHE.moon_layers,sx,sy,w,h,x-ax,y-ay,w,h);
      }
      ctx.restore();
    }
    const flip=(key,left)=>key==="enemy_wolf"||key==="enemy_serpent" ? !left : left;
    function figure(key,x,floor,left,H,time,pose={}){
      const info=brushRigs[key];
      left=flip(key,left);
      if(!info||!IMG_CACHE.moon_layers?.naturalWidth){
        drawSprite(key,x,floor-.48*H,H,left,false);
        return;
      }
      let {stride=0,bend=0,body=0,wind=0,arm=0,look=0,cast=0,hit=0,slide=0,roll=0,leap=0,weapon=null,bladeAngle=0,cloak=0,loom=0}=pose;
      const h=info.h,w=info.w;
      const s=H/h;
      ctx.save();
      ctx.translate(x,floor);ctx.scale(left?-s:s,s);
      ctx.rotate(roll);
      ctx.translate(-info.base,-h);
      const stem=info.base,waist=h*.441;
      // Hide a joint's seam inside the garment, retaining a stationary overlap.
      const softness=key==="enemy_wolf"?.68:1;
      stride*=softness;
      // Individual feet transfer the weight to the planted side. The underside
      // of the robe follows the leading knee after the waist begins to turn.
      drawPiece(info,"rear",stride*.38-.09*leap,-.014*h*stride,-Math.max(0,-stride)*.064*h,hit);
      drawPiece(info,"front",-stride*.37+.19*leap,.021*h*stride,-Math.max(0,stride)*.058*h-leap*h*.05,hit);
      const offset=slide*h, drop=bend*h;
      ctx.save();ctx.translate(stem+offset,waist+drop);ctx.rotate(body);ctx.translate(-stem,-waist);
      drawPiece(info,"tail",wind*.22+.13*cloak);
      drawPiece(info,"sleeve",.15*stride+cast*.22+.11*wind);
      drawPiece(info,"train",wind*.21+.07*cloak-.12*stride);
      drawPiece(info,"body",0,0,0,hit);
      drawPiece(info,"panel",-stride*.091-.084*wind-.05*leap,0,0,hit);
      drawPiece(info,"hair",.13*wind+.11*cast-.14*body);
      drawPiece(info,"head",look-body*.47,0,0,hit);
      drawPiece(info,"arm",arm,0,0,hit);
      if(weapon){
        const pivot=info.pieces.arm;
        const gx=info.grip[0]*w*.001,gy=info.grip[1]*h*.001;
        const px=pivot?pivot[6]:gx,py=pivot?pivot[7]:gy;
        const u=px+cos(arm)*(gx-px)-sin(arm)*(gy-py),v=py+sin(arm)*(gx-px)+cos(arm)*(gy-py);
        place(u,v,bladeAngle-body);
        ctx.scale(1/s,1/s);
        const scale=H/141;
        ctx.scale(scale,scale);
        if(weapon==="chakram"){
          for(let j=0;j<2;j++){
            const a=time*5+j*PI;
            ctx.beginPath();ctx.arc(20,0,21,a,a+2.68);ctx.strokeStyle=j?"#f9bd75":"#a0f9fa";ctx.lineWidth=4;ctx.stroke();
            shard(20+21*cos(a),21*sin(a),a+1.43,12,j?"ivory":"azure");
          }
        }else if(weapon==="spear"){
          line(-45,0,103,0,4.7,"#172933");line(-45,-.8,103,-.8,1.4,"#e9c576");
          shard(113,0,0,23,"ivory");
          silk(112,0,68,13,16,"blood");
        }else{
          const broad=weapon==="greatsword";
          if(broad)shard(47,0,0,62,"ivory");
          sabre(27,0,0,broad?113:94,broad?"ivory":"azure");
        }
        if(loom)glow(57,0,39,"azure",loom,.43);
        ctx.restore();
      }
      ctx.restore();ctx.restore();
    }
    function hero(p,key,floor,time,hit,tint,onMount) {
      const still=isReducedMotionActive();
      const state=p.animState||"idle";
      const phase=clamp((p.animT||0)/Math.max(.07,p.animDur||.24));
      const air=(p.z||0)>10 && !onMount;
      const step=air&&p.airComboStep?p.airComboStep:state.startsWith("light")?Number(state[5]):0;
      const isHeavy=state==="heavy";
      const attack=!!step||isHeavy;
      let rec=poses.get(p);
      if(!rec||rec.state!==state||rec.t>phase||rec.epoch!==arena.stageEpoch) {
        rec={state,t:phase,epoch:arena.stageEpoch,left:p.facing<0,angle:bladeShow.aim??(p.facing<0?PI:0)};
        poses.set(p,rec);
      }
      rec.t=phase;
      const motion=still?.38:1;
      const reach=attack?sin(PI*Math.pow(phase,.68)):0;
      const side=attack?rec.left:p.facing<0;
      const aim=attack?atan2(sin(rec.angle)*.71,Math.abs(cos(rec.angle))):0;
      const running=state==="run"&&!air&&!onMount;
      const phaseWalk=sin(p.bob||0)*motion;
      const dodging=p.dashTimer>0;
      const heavy=arena.weaponPosture==="xuanzhong";
      const mod=game.customComboSeq?.enabled&&step&&!air?game.customComboSeq.slots?.[step-1]:null;
      const form=mod==="greatsword_cleave"?"greatsword":COMBO_SEQ_MODULES[mod]?.form||game.weaponForm||"sword";
      const stagger=(p.hitFlash||0)/.24;
      const dip=dodging?.083:air?.013:running?.018*Math.abs(phaseWalk):-.008*sin(time*2.6)*motion;
      const turn=step===2?-1:1;
      const cast=clamp(phase*2.82);
      let arm=running?-.18*phaseWalk:.034*sin(time*2.6);
      let bladeAngle=.74+arm;
      if(attack){
        const swing=(cast-.5)*2;
        arm+=reach*((isHeavy?-.74:-.59)+aim*.63)+turn*.38*swing*(1-phase);
        bladeAngle=aim+turn*(swing*(isHeavy?1.58:1.3))*(1-phase);
        if(form==="spear"&&step<4)bladeAngle=aim-.18*(1-reach);
        if(step===3)bladeAngle+=phase*PI*2;
      }
      if(duelControl.charging){arm=-1.19;bladeAngle=-.78;}
      if(p.plunging){arm=.58;bladeAngle=1.45;}
      if(arena.bladeClash){arm=-1.06;bladeAngle=-1.14;}
      const stance=attack?reach*(step===4?.49:.3):0;
      const lean=attack?(isHeavy?.28:step===2?.1:.23)*reach:running?.13:0;
      const flow=still?0:sin(time*4.6)*.09+(running?.46:dodging?.77:0)+reach*.55;
      const size=onMount?127:arena.sanctumMode&&!swordRoom.active?136:155;
      if(key==="actor_player_battle" && (air||dodging) && !onMount){
        const pose=dodging?"actor_player_dash":"actor_player_flight",im=IMG_CACHE[pose];
        if(im?.naturalWidth){
          const height=size*(dodging?.72:.92),width=height*im.naturalWidth/im.naturalHeight;
          const flipX=side?-1:1,shift=dodging?-.14:-.05;
          const mx=p.x+width*shift*flipX,my=floor-height*.52;
          const tilt=still?0:flipX*(dodging?-.14: p.plunging?.55:Math.max(-.23,Math.min(.27,-(p.vz||0)/1250)));
          if(dodging){
            silk(mx-flipX*180,my-12,mx+flipX*32,my,55,"azure",.84,true);
            glow(p.x,floor-8,112,"azure",.66,.24);
          }
          plate(pose,mx,my,width,height,tilt,1,"source-over",side);
          if(hit)plate(pose,mx,my,width,height,tilt,.3,"lighter",side);
          if(attack || p.plunging){
            const ang=p.plunging?PI*.5:side?PI-bladeAngle:bladeAngle;
            sabre(p.x+flipX*57,my+17,ang,96,heavy?"ivory":"azure");
          }
          return;
        }
      }
      figure(key,p.x,floor,side,size,time,{
        stride:running?phaseWalk*.82:stance,
        bend:dip+stance*.11,body:(lean-stagger*.22+(dodging?.43:0))*motion,
        wind:flow,arm:arm*motion,look:aim*.17-stagger*.16,cast:reach,
        slide:(reach*.033-stagger*.024)*motion,leap:air?.96:0,roll:state==="knockdown"?-1.27:0,
        weapon:heavy&&form==="sword"?"greatsword":form,bladeAngle,cloak:reach,loom:reach,hit:hit?.28:0
      });
    }
    function companion(key,x,floor,left,size,time,cast=0,lean=0,pace=0,down=false,hit=false,ward=0){
      const still=isReducedMotionActive();
      const sway=still?0:sin(time*2.31+x*.006);
      figure(key,x,floor,left,size,time,{
        stride:pace*.39,bend:ward*.035+sway*.004,body:ward*.24+cast*.12+lean,arm:-cast*.9+.023*sway,cast,
        look:ward*.27,wind:sway*.16,hit:hit?.25:0,roll:down?-1.14:0
      });
    }
    function enemy(e,floor,size,left,time) {
      const key=e.art,still=isReducedMotionActive(),power=still?.32:1;
      const load=e.state==="windup"?clamp(1-e.timer/(e.curWindupTotal||e.windupDur||1)):0;
      const charge=load>0?Math.sin(load*1.74):0;
      const leap=e.state==="lunge"?1:0;
      const recoil=clamp((e.hitFlash||0)/.14);
      const stunned=e.state==="stun"?1:0;
      const gait=!still&&!e.isDummy&&e.state==="chase"?sin(time*(key==="enemy_wolf"?14:8.6)+e.y*.02):0;
      const data=brushRigs[key];
      if(data){
        const wolf=key==="enemy_wolf";
        const height=wolf?size*.82:size*.86;
        const move=e.hp>0?gait:0;
        figure(key,e.x,floor,left,height,time,{
          stride:power*(move*.61+leap*.49),bend:power*(charge*.059+stunned*.05-.026*Math.abs(gait)),
          body:power*(charge*.13+stunned*.16-.13*recoil-.092*leap),wind:power*(sin(time*4.3)*.32+leap*.69),
          slide:power*(leap*.066-charge*.053-recoil*.04),arm:power*(charge*-.83+leap*.61+move*.26),
          look:power*(-charge*.23+stunned*.48+.08*move),leap:leap*.48,hit:recoil*.48
        });
      }else{
        const im=IMG_CACHE["world_"+key]||IMG_CACHE[key];
        if(!im?.naturalWidth)return;
        const scale=size/Math.max(im.naturalWidth,im.naturalHeight);
        const ww=im.naturalWidth*scale,hh=im.naturalHeight*scale;
        place(e.x,floor-hh*.475+(charge*7+stunned*12-3*Math.abs(gait))*power,
          (left?-1:1)*(-.16*charge+.19*leap+.22*stunned-.17*recoil)*power);
        plate(("world_"+key) in IMG_CACHE?"world_"+key:key,0,0,ww,hh,0,1,"source-over",left);
        ctx.restore();
      }
      if(load>0)glow(e.x+(left?-1:1)*17,floor-size*.53,20+load*20,e.perilous?"blood":"ivory",load*.86);
    }
    function titan(e,y,time){
      const lift=isReducedMotionActive()?0:sin(time*1.63)*6;
      const r=e.titanCollapsed?302:431;
      plate("gilt_astrolabe",e.x,y-42,r,r,isReducedMotionActive()?0:time*.19,.63,"lighter");
      plate("boss_zhulong_titan",e.x,y+lift,r*1.28,r,0,1);
      if(!e.titanParts)return;
      for(const key of ["left_claw","brow_eye","right_halberd"]){
        if(e.titanParts[key]?.broken)continue;
        const q=getTitanPartWorldPos(e,key);
        glow(q.x,q.y,key==="brow_eye"?74:49,"blood",.76);
      }
    }
    return {hero,companion,enemy,titan,wardPose,flip};
  })();
