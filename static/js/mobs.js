"use strict";
// Animals, monsters, arrows and combat. Models are built from coloured boxes.
const MOB_TYPES={
  ironhorn:{name:"Ironhorn",hp:190,speed:2.5,hw:.75,h:2.7,boss:true,drops:[]},
  abysswarden:{name:"Abyss Warden",hp:200,speed:2,hw:.7,h:2.8,boss:true,drops:[]},
  stormhorn:{name:"Stormhorn",hp:150,speed:2.4,hw:.8,h:2.4,boss:true,drops:[]},
  grumrock:{name:"Grumrock",hp:220,speed:1.7,hw:1,h:3.4,boss:true,drops:[]},
  tidemaw:{name:"Tidemaw",hp:180,speed:2.2,hw:.9,h:1.8,boss:true,drops:[]},
  thornmother:{name:"Thornmother",hp:170,speed:1.8,hw:.75,h:2.9,boss:true,drops:[]},
  villager:{name:"Villager",hp:20,speed:1.2,hw:.3,h:1.9,drops:[]},
  cow:{name:"Cow",hp:10,speed:1.3,hw:.42,h:1.35,drops:[[RAW_BEEF,1,3],[LEATHER,0,2]]},
  pig:{name:"Pig",hp:10,speed:1.4,hw:.4,h:.95,drops:[[RAW_PORK,1,3]]},
  sheep:{name:"Sheep",hp:8,speed:1.3,hw:.42,h:1.25,drops:[[RAW_MUTTON,1,2],[WOOL,1,2]]},
  chicken:{name:"Chicken",hp:4,speed:1.2,hw:.22,h:.75,drops:[[RAW_CHICKEN,1,1],[FEATHER,0,2]]},
  zombie:{name:"Zombie",hp:20,speed:2.4,hw:.3,h:1.85,hostile:true,burns:true,dmg:3,drops:[[ROTTEN_FLESH,0,2]]},
  skeleton:{name:"Skeleton",hp:20,speed:2.3,hw:.3,h:1.85,hostile:true,burns:true,dmg:3,drops:[[BONE,0,2],[ARROW,0,2]]},
  spider:{name:"Spider",hp:16,speed:3.2,hw:.55,h:.8,hostile:true,dmg:2,drops:[[STRING,0,2]]},
  boomling:{name:"Boomling",hp:20,speed:2.2,hw:.3,h:1.4,hostile:true,dmg:0,drops:[[GUNPOWDER,0,2]]}
};
let dropped=[],mobs=[],arrows=[],spawnTimer=0,attackCooldown=0,bowCharge=0;
const isNight=()=>Math.sin(clock/600*Math.PI*2+.55)<-.12;
function boxHits(x,y,z,hw,h){
  for(let bx=Math.floor(x-hw);bx<=Math.floor(x+hw);bx++)for(let by=Math.floor(y);by<=Math.floor(y+h);by++)
  for(let bz=Math.floor(z-hw);bz<=Math.floor(z+hw);bz++){const id=world.get(bx,by,bz);if(solid(id)&&(id!==BED||y<by+.56))return true;}
  return false;
}
function makeMob(type,x,y,z){return{type,x,y,z,vx:0,vy:0,vz:0,yaw:Math.random()*6.3,hp:MOB_TYPES[type].hp,walk:0,move:0,think:0,flee:0,hurt:0,cool:1,fuse:0,burn:0,angry:false};}
function trySpawn(){
  const hostile=isNight()&&difficulty>0&&Math.random()<.75;
  const same=mobs.filter(m=>!m.boss&&m.type!=="villager"&&!m.keep&&!!MOB_TYPES[m.type].hostile===hostile).length;
  if(same>=(hostile?4+difficulty*2:10))return;
  const a=Math.random()*6.3,d=18+Math.random()*24,x=Math.floor(player.x+Math.cos(a)*d),z=Math.floor(player.z+Math.sin(a)*d);
  if(!world.chunks.has(Math.floor(x/CS)+","+Math.floor(z/CS)))return;
  let y=CH-3;while(y>1&&!solid(world.get(x,y,z)))y--;
  const ground=world.get(x,y,z);
  if(isLeaves(ground)||isWater(world.get(x,y+1,z))||(!hostile&&ground!==GRASS&&ground!==SNOW))return;
  const kinds=hostile?["zombie","zombie","skeleton","spider","boomling"]:["cow","pig","sheep","chicken"];
  const type=kinds[Math.random()*kinds.length|0],n=hostile?1:2+(Math.random()*2|0);
  for(let k=0;k<n;k++){const m=makeMob(type,x+.5+k*.9,y+1.01,z+.5);if(!boxHits(m.x,m.y,m.z,MOB_TYPES[type].hw,MOB_TYPES[type].h))mobs.push(m);}
}
function hurtMob(m,amount,fromX,fromZ){
  m.hp-=amount;m.hurt=.35;m.angry=true;
  if(m.boss){if(m.hp<=0)onBossDeath();return;}
  const d=Math.hypot(m.x-fromX,m.z-fromZ)||1;m.vx=(m.x-fromX)/d*6;m.vz=(m.z-fromZ)/d*6;m.vy=4.5;
  if(!MOB_TYPES[m.type].hostile){m.flee=4;m.yaw=Math.atan2(-(m.x-fromX),-(m.z-fromZ));}
  if(m.hp<=0)killMob(m,true);
}
function killMob(m,loot){
  const i=mobs.indexOf(m);if(i<0)return;mobs.splice(i,1);if(m.vid)deadVillagers.push(m.vid);
  burst([Math.floor(m.x),Math.floor(m.y),Math.floor(m.z)],WOOL,14);
  if(loot&&!m.baby)for(const[id,lo,hi]of MOB_TYPES[m.type].drops){const n=lo+(Math.random()*(hi-lo+1)|0);if(n)give(id,n);}
}
function explode(m){
  killMob(m,false);
  const cx=Math.floor(m.x),cy=Math.floor(m.y+.5),cz=Math.floor(m.z);
  for(let x=-2;x<=2;x++)for(let y=-2;y<=2;y++)for(let z=-2;z<=2;z++){
    const id=world.get(cx+x,cy+y,cz+z);
    if(x*x+y*y+z*z<=6&&id&&id!==BEDROCK&&!isWater(id)&&id!==FURNACE&&id!==CHEST&&(id<66||id>69)){if(Math.random()<.25)burst([cx+x,cy+y,cz+z],id,3);world.set(cx+x,cy+y,cz+z,AIR);}
  }
  const d=Math.hypot(player.x-m.x,player.y-m.y,player.z-m.z);
  if(d<5){attacked((5-d)*4*[0,.5,1,1.5][difficulty]);player.vy=6;}
}
function updateMobs(dt){
  if((spawnTimer+=dt)>1){spawnTimer=0;trySpawn();}
  attackCooldown-=dt;
  const day=!isNight()&&Math.sin(clock/600*Math.PI*2+.55)>.15;
  for(const m of[...mobs]){
    const T=MOB_TYPES[m.type];if(T.boss)continue;
    const dx=player.x-m.x,dz=player.z-m.z,dist=Math.hypot(dx,dz),dyp=player.y-m.y;
    if((dist>70&&!m.keep)||m.y<-10||(T.hostile&&difficulty===0)){mobs.splice(mobs.indexOf(m),1);continue;}
    if(!world.chunks.has(Math.floor(m.x/CS)+","+Math.floor(m.z/CS)))continue;
    m.hurt-=dt;m.cool-=dt;let speed=0;
    const hunting=T.hostile&&dist<20&&player.hp>0&&(m.type!=="spider"||!day||m.angry);
    if(hunting){
      m.yaw=Math.atan2(-dx,-dz);speed=T.speed;
      if(m.type==="skeleton"){
        speed=dist>11?T.speed:dist<6?-T.speed*.7:0;
        if(m.cool<=0&&dist<16){m.cool=2.2;shoot(m.x,m.y+1.45,m.z,dx,player.y+1.1-(m.y+1.45)+dist*dist*.012,dz,22,false,3*[0,.6,1,1.4][difficulty]);}
      }else if(m.type==="boomling"){
        if(dist<2.6&&Math.abs(dyp)<2){speed=0;m.fuse+=dt;if(m.fuse>1.5){explode(m);continue;}}else m.fuse=Math.max(0,m.fuse-dt*2);
      }else if(dist<T.hw+.9&&Math.abs(dyp)<1.6){speed=0;if(m.cool<=0){m.cool=1.1;attacked(T.dmg*[0,.6,1,1.5][difficulty]);}}
    }else{
      m.fuse=0;
      if(m.flee>0){m.flee-=dt;speed=T.speed*2.4;}
      else{if((m.think-=dt)<=0){m.think=2+Math.random()*4;m.move=Math.random()<.4?1:0;if(m.move)m.yaw=Math.random()*6.3;}speed=m.move*T.speed*.6;}
    }
    if(m.home&&!m.flee&&Math.hypot(m.x-m.home[0],m.z-m.home[2])>9){m.yaw=Math.atan2(-(m.home[0]-m.x),-(m.home[2]-m.z));speed=T.speed*.6;}
    if(trading===m){speed=0;m.yaw=Math.atan2(-dx,-dz);}
    let vx=-Math.sin(m.yaw)*speed+m.vx,vz=-Math.cos(m.yaw)*speed+m.vz;m.vx*=Math.exp(-dt*7);m.vz*=Math.exp(-dt*7);
    const ground=boxHits(m.x,m.y-.05,m.z,T.hw,T.h),wet=isWater(world.get(Math.floor(m.x),Math.floor(m.y+.3),Math.floor(m.z)));
    // calm animals do not walk off cliffs
    if(!hunting&&!m.flee&&ground&&speed&&!boxHits(m.x+vx*.5,m.y-2.1,m.z+vz*.5,T.hw,T.h)){vx=vz=0;m.think=0;}
    let blocked=false;
    if(!boxHits(m.x+vx*dt,m.y,m.z,T.hw,T.h))m.x+=vx*dt;else blocked=true;
    if(!boxHits(m.x,m.y,m.z+vz*dt,T.hw,T.h))m.z+=vz*dt;else blocked=true;
    if(wet){m.vy+=(2-m.vy)*Math.min(1,dt*4);}else{if(blocked&&ground&&speed)m.vy=8;m.vy=Math.max(m.vy-26*dt,-30);}
    const ny=m.y+m.vy*dt;
    if(!boxHits(m.x,ny,m.z,T.hw,T.h))m.y=ny;else{if(m.vy<0)m.y=Math.floor(ny)+1.001;m.vy=0;}
    m.walk+=Math.hypot(vx,vz)*dt*3.2;
    if(T.burns&&day&&!wet&&m.y>world.top(Math.floor(m.x),Math.floor(m.z))){
      if(Math.random()<dt*10)burst([Math.floor(m.x),Math.floor(m.y+1),Math.floor(m.z)],CHERRY_PLANKS,1);
      if((m.burn+=dt)>1){m.burn=0;m.hp-=4;m.hurt=.3;if(m.hp<=0)killMob(m,false);}
    }
  }
  updateArrows(dt);
}
/* ---------- arrows ---------- */
function shoot(x,y,z,dx,dy,dz,speed,mine,dmg){const d=Math.hypot(dx,dy,dz)||1;arrows.push({x,y,z,vx:dx/d*speed,vy:dy/d*speed,vz:dz/d*speed,mine,dmg,life:6,stuck:false});}
function updateArrows(dt){
  // a thrown trident stays where it lands until the player picks it up
  for(const t of[...dropped])if(Math.hypot(player.x-t.x,player.y+.8-t.y,player.z-t.z)<1.8&&player.hp>0&&canFit(TRIDENT,1)){dropped.splice(dropped.indexOf(t),1);give(TRIDENT,1,t.d);}
  for(const a of arrows){a.life-=dt;if(a.stuck)continue;
    for(let k=0;k<4&&!a.stuck&&a.life>0;k++){const s=dt/4;a.vy-=9*s;a.x+=a.vx*s;a.y+=a.vy*s;a.z+=a.vz*s;
      if(solid(world.get(Math.floor(a.x),Math.floor(a.y),Math.floor(a.z)))){a.stuck=true;break;}
      if(a.mine){const m=mobs.find(m=>{const T=MOB_TYPES[m.type];return Math.abs(a.x-m.x)<T.hw+.15&&Math.abs(a.z-m.z)<T.hw+.15&&a.y>m.y&&a.y<m.y+T.h+.15;});
        if(m){hurtMob(m,a.dmg,a.x-a.vx,a.z-a.vz);a.life=0;a.stuck=true;}}
      else if(Math.abs(a.x-player.x)<.4&&Math.abs(a.z-player.z)<.4&&a.y>player.y&&a.y<player.y+1.85){attacked(a.dmg);a.life=0;}
    }
  }
  for(const a of arrows)if(a.trident&&(a.stuck||a.life<=0||a.y<1)){a.life=0;const s=Math.hypot(a.vx,a.vy,a.vz)||1;
    dropped.push({x:a.x-a.vx/s*.4,y:Math.max(1,a.y-a.vy/s*.4),z:a.z-a.vz/s*.4,d:a.d});}
  arrows=arrows.filter(a=>a.life>0).slice(-60);
}
/* ---------- player attacks ---------- */
function mobInSight(max){
  const o=eyePos(),d=lookDir();let best=null,bt=max;
  for(const m of mobs){const T=MOB_TYPES[m.type],lo=[m.x-T.hw,m.y,m.z-T.hw],hi=[m.x+T.hw,m.y+T.h,m.z+T.hw];let t0=0,t1=bt;
    for(let i=0;i<3;i++){let a=(lo[i]-o[i])/d[i],b=(hi[i]-o[i])/d[i];if(a>b)[a,b]=[b,a];t0=Math.max(t0,a);t1=Math.min(t1,b);}
    if(t0<=t1){best=m;bt=t0;}}
  if(!best)return null;
  const wall=raycast(bt);return wall&&solid(wall.id)?null:best;
}
function attack(){
  const m=mobInSight(ITEMS[inv[selected]?.id]?.reach||3.5);if(!m)return false;
  if(attackCooldown<=0){attackCooldown=.45;swing();
    const item=ITEMS[inv[selected]?.id];let dmg=item?.damage||1;
    if(player.vy<-1)dmg*=1.5; // critical hit while falling
    if(inv[selected]?.id===SPEAR&&player.speed>4.5){dmg+=(player.speed-4.5)*5;burst([Math.floor(m.x),Math.floor(m.y+1),Math.floor(m.z)],GOLD_TRIM,8);} // charge
    hurtMob(m,dmg,player.x,player.z);exhaustion+=.1;if(item?.dur)wear();}
  return true;
}
/* ---------- drawing ---------- */
function mobModel(m){
  const s=Math.sin(m.walk)*.6,list=[],B=(x,y,z,w,h,d,c,pivot,ang)=>list.push({x,y,z,w,h,d,c,pivot,ang});
  const eyes=(y,z,gap,c=[.08,.08,.1],size=.07)=>{B(-gap-size,y,z,size,size,.02,c);B(gap,y,z,size,size,.02,c);};
  const legs=(dx,dz,h,w,c)=>[[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([a,b])=>B(a*dx-w/2,0,b*dz-w/2,w,h,w,c,h,a*b*s));
  const eyesGlow=[1,.85,.2];
  switch(m.type){
    case"ironhorn":{const c=[.45,.26,.16],a=[.62,.64,.7],h=[.95,.92,.8];B(-.6,0,-.25,.45,1,.5,c,1,s*.6);B(.15,0,-.25,.45,1,.5,c,1,-s*.6);B(-.75,1,-.4,1.5,1.1,.8,a);B(-.5,2.05,-.45,1,.75,.8,c);B(-.3,2.1,-.65,.6,.35,.22,[.75,.55,.45]);
      for(const d of[-1,1]){B(d*.62-.11,2.65,-.25,.22,.16,.2,h);B(d*.78-.08,2.75,-.25,.16,.45,.16,h);}B(-1.15,.9,-.22,.4,1.2,.45,c);B(.75,.9,-.22,.4,1.2,.45,c);B(.9,1,-1.8,.1,.1,2.6,[.5,.33,.16]);B(.83,.93,-2.2,.24,.24,.4,h);eyes(2.55,-.46,.14,[1,.2,.1],.14);break;}
    case"abysswarden":{const c=[.1,.28,.32],l=[.2,.8,.7],d=[.06,.16,.2];B(-.4,0,-.2,.3,1,.4,d,1,s*.4);B(.1,0,-.2,.3,1,.4,d,1,-s*.4);B(-.65,1,-.35,1.3,1.1,.7,c);B(-.2,1.35,-.37,.4,.4,.04,l);
      B(-.4,2.1,-.4,.8,.7,.75,c);for(const x of[-.35,-.05,.25])B(x,2.8,-.1,.1,.35,.1,l);B(-.95,1,-.18,.3,1.1,.36,d);B(.65,1,-.18,.3,1.1,.36,d);
      B(.75,.2,-.45,.09,2.4,.09,l);for(const x of[.55,.75,.95])B(x,2.6,-.45,.09,.45,.09,l);B(.55,2.5,-.45,.49,.1,.09,l);eyes(2.45,-.41,.1,[.7,1,.9],.16);break;}
    case"stormhorn":{const c=[.86,.88,.95],d=[.45,.5,.65],g=[.98,.8,.25];legs(.45,.65,.9,.3,d);B(-.65,.9,-.9,1.3,1,1.8,c);B(-.45,1.5,-1.5,.9,.85,.75,c);B(-.25,1.25,-1.52,.5,.3,.1,d);
      for(const a of[-1,1]){B(a*.5-.11,2.2,-1.25,.22,.5,.22,g);B(a*.72-.11,2.5,-1.05,.22,.22,.5,g);}B(-.2,.9,-1.6,.4,.35,.15,[.6,.65,.8]);eyes(2,-1.52,.14,eyesGlow,.14);break;}
    case"grumrock":{const c=[.52,.52,.56],d=[.36,.36,.4],o=[1,.5,.15];B(-.75,0,-.35,.6,1.1,.7,d,1.1,s*.5);B(.15,0,-.35,.6,1.1,.7,d,1.1,-s*.5);B(-1,1.1,-.55,2,1.45,1.1,c);B(-.25,1.6,-.57,.5,.5,.03,o);
      B(-1.55,.7,-.3,.55,1.75,.6,d,2.3,s*.4);B(1,.7,-.3,.55,1.75,.6,d,2.3,-s*.4);B(-.5,2.55,-.5,1,.85,.95,c);eyes(2.95,-.51,.14,o,.18);B(-.3,2.65,-.52,.6,.1,.03,d);break;}
    case"tidemaw":{const c=[.12,.42,.55],l=[.35,.8,.82],w=[.96,.97,.9];B(-.9,.2,-.9,1.8,1.4,1.7,c);B(-.75,.25,-1.05,1.5,.35,.2,[.06,.1,.18]);for(let k=0;k<6;k++)B(-.7+k*.25,.5,-1.07,.12,.18,.08,w);
      B(-.1,1.6,-.4,.2,.6,.9,l);const t=Math.sin(m.walk)*.3;B(-.35+t,.5,.8,.7,.7,.6,c);B(-.08+t*1.8,.2,1.4,.16,1.3,.5,l);B(-1.4,.5,-.2,.5,.12,.6,l);B(.9,.5,-.2,.5,.12,.6,l);eyes(1.15,-.92,.35,eyesGlow,.25);break;}
    case"thornmother":{const w=[.36,.24,.14],g=[.24,.52,.18],p=[.85,.25,.55];for(let k=0;k<5;k++){const a=k*1.256;B(Math.cos(a)*.6-.12,0,Math.sin(a)*.6-.12,.24,.6+Math.sin(m.walk+k)*.1,.24,w);}
      B(-.5,.5,-.4,1,1.35,.8,w);B(-.7,.5,-.55,1.4,.35,1.1,g);B(-1.15,1.15,-.14,.65,.22,.28,w);B(.5,1.15,-.14,.65,.22,.28,w);B(-1.35,.8,-.14,.22,.6,.24,g);B(1.13,.8,-.14,.22,.6,.24,g);
      B(-.4,1.85,-.4,.8,.7,.75,g);eyes(2.15,-.41,.1,[1,.2,.3],.14);for(const[x,z]of[[-.45,-.2],[.15,-.2],[-.15,.2]])B(x,2.55,z,.3,.25,.3,p);break;}
    case"villager":{const J=JOBS[m.job],sk=[.86,.65,.5],d=J.color.map(v=>v*.7);B(-.2,0,-.1,.17,.5,.2,d,.5,s);B(.03,0,-.1,.17,.5,.2,d,.5,-s);
      B(-.27,.45,-.17,.54,.95,.34,J.color);B(-.36,.86,-.24,.72,.22,.18,d);B(-.12,.86,-.27,.24,.18,.05,sk);
      B(-.24,1.4,-.24,.48,.52,.48,sk);B(-.07,1.42,-.34,.14,.26,.12,[.76,.53,.4]);eyes(1.67,-.25,.07,[.1,.35,.15]);B(-.16,1.76,-.25,.32,.05,.02,[.3,.2,.1]);B(-.27,1.86,-.27,.54,.12,.54,J.hat);break;}
    case"cow":{const c=[.4,.27,.18],w=[.93,.92,.88];legs(.26,.42,.55,.22,c);B(-.4,.55,-.6,.8,.62,1.2,c);B(-.41,.75,-.2,.83,.3,.45,w);
      B(-.26,.95,-.98,.52,.46,.4,c);B(-.2,.95,-1.02,.4,.2,.05,[.85,.66,.62]);eyes(1.24,-.99,.08);B(-.34,1.36,-.82,.09,.16,.09,w);B(.25,1.36,-.82,.09,.16,.09,w);break;}
    case"pig":{const c=[.96,.62,.64];legs(.22,.32,.3,.2,c);B(-.34,.3,-.48,.68,.52,.96,c);B(-.27,.45,-.86,.54,.48,.4,c);B(-.14,.52,-.92,.28,.18,.07,[.86,.45,.5]);eyes(.76,-.87,.1);break;}
    case"sheep":{const w=[.95,.94,.9],f=[.78,.66,.55];legs(.22,.34,.55,.18,f);B(-.42,.55,-.55,.84,.66,1.1,w);B(-.22,.88,-.88,.44,.42,.38,f);B(-.25,1.2,-.84,.5,.14,.36,w);eyes(1.08,-.89,.07);break;}
    case"chicken":{const w=[.96,.96,.94],o=[.95,.65,.15];B(-.11,0,-.02,.06,.24,.06,o,.24,s);B(.05,0,-.02,.06,.24,.06,o,.24,-s);B(-.2,.24,-.22,.4,.32,.46,w);
      const flap=Math.abs(Math.sin(m.walk*2))*.05;B(-.25-flap,.3,-.16,.05,.22,.32,w);B(.2+flap,.3,-.16,.05,.22,.32,w);B(-.13,.48,-.38,.26,.3,.2,w);B(-.1,.55,-.48,.2,.08,.1,o);B(-.06,.47,-.42,.12,.09,.05,[.85,.15,.12]);eyes(.66,-.39,.06,undefined,.04);break;}
    case"zombie":{const g=[.36,.6,.3],sh=[.15,.55,.58],p=[.22,.2,.45];B(-.24,0,-.12,.23,.75,.24,p,.75,s);B(.01,0,-.12,.23,.75,.24,p,.75,-s);B(-.26,.75,-.13,.52,.68,.26,sh);
      B(-.47,.78,-.12,.2,.65,.24,g,1.35,1.45);B(.27,.78,-.12,.2,.65,.24,g,1.35,1.45);B(-.24,1.43,-.24,.48,.46,.48,g);eyes(1.66,-.25,.07,[.05,.1,.05],.09);break;}
    case"skeleton":{const c=[.82,.82,.78],d=[.6,.6,.56];B(-.16,0,-.06,.11,.75,.12,c,.75,s);B(.05,0,-.06,.11,.75,.12,c,.75,-s);B(-.06,.75,-.06,.12,.6,.12,d);
      for(let k=0;k<3;k++)B(-.22,.92+k*.17,-.11,.44,.08,.22,c);B(-.34,.76,-.05,.1,.65,.1,c,1.35,1.4);B(.24,.76,-.05,.1,.65,.1,c,1.35,1.4);B(.2,1.05,-.72,.05,.62,.05,[.5,.33,.16]);
      B(-.22,1.43,-.22,.44,.42,.44,c);eyes(1.62,-.23,.05,[.1,.1,.1],.1);B(-.08,1.49,-.23,.16,.04,.02,[.2,.2,.2]);break;}
    case"spider":{const c=[.19,.15,.14];for(let k=0;k<4;k++)for(const side of[-1,1]){const z=-.3+k*.2,lift=Math.sin(m.walk*2+k*1.7+side)*.07;
        B(side<0?-.75:.25,.4+lift,z,.5,.09,.09,c);B(side<0?-.8:.71,0,z,.09,.45+lift,.09,c);}
      B(-.3,.25,-.15,.6,.36,.4,c);B(-.4,.25,.25,.8,.55,.7,[.25,.19,.16]);B(-.26,.25,-.55,.52,.42,.4,c);eyes(.5,-.56,.04,[.9,.1,.1],.08);eyes(.4,-.56,.14,[.9,.1,.1],.05);break;}
    case"boomling":{const flash=m.fuse>0&&Math.sin(m.fuse*22)>0,c=flash?[1,1,1]:[.42,.3,.62],d=flash?[1,1,1]:[.28,.2,.44];
      B(-.2,0,-.1,.16,.3,.2,d,.3,s);B(.04,0,-.1,.16,.3,.2,d,.3,-s);const g=1+m.fuse*.18;B(-.34*g,.3,-.34*g,.68*g,.72*g,.68*g,c);
      eyes(.74,-.35*g,.08,[1,.75,.15],.12);B(-.16,.48,-.35*g,.32,.07,.02,[1,.75,.15]);B(-.04,.3+.72*g,-.04,.08,.2,.08,d);B(-.06,.5+.72*g,-.06,.12,.12,.12,[1,.6,.1]);break;}
  }
  return list;
}
function drawMobs(){
  const out=[],tile=T("snow");
  for(const m of mobs){
    const sin=Math.sin(m.yaw),cos=Math.cos(m.yaw),sky=m.y+1>world.top(Math.floor(m.x),Math.floor(m.z))?1:.55;
    const k=m.baby>0?.55:1;
    for(const q of mobModel(m)){const c=m.hurt>0?[q.c[0]*1.3+.2,q.c[1]*.45,q.c[2]*.45]:q.c;
      for(const f of FACES){const v=[];pushFace(v,f,tile,q.x,q.y,q.z,q.w,q.h,q.d,c);
        for(let i=0;i<v.length;i+=STRIDE){let lx=v[i],ly=v[i+1],lz=v[i+2];
          if(q.ang){const ry=ly-q.pivot,a=Math.cos(q.ang),b=Math.sin(q.ang);ly=q.pivot+ry*a-lz*b;lz=ry*b+lz*a;}
          v[i]=m.x+(lx*cos+lz*sin)*k;v[i+1]=m.y+ly*k;v[i+2]=m.z+(-lx*sin+lz*cos)*k;v[i+8]=sky;}
        out.push(...v);}}
  }
  const wood=T("planks");
  const spike=(x,y,z,dx,dy,dz)=>{for(let k=0;k<9;k++){const t=k*.11,s=k<2?.12:.07,col=k<3?[.3,.95,.85]:[.15,.55,.55];
    for(const f of FACES)pushFace(out,f,T("snow"),x-dx*t-s/2,y-dy*t-s/2,z-dz*t-s/2,s,s,s,col);}};
  for(const d of dropped)spike(d.x,d.y+.7+Math.sin(anim.time*3)*.08,d.z,0,1,0);
  for(const a of arrows){if(a.trident){const s=Math.hypot(a.vx,a.vy,a.vz)||1;spike(a.x,a.y,a.z,a.vx/s,a.vy/s,a.vz/s);continue;}if(a.color){for(const f of FACES)pushFace(out,f,T("snow"),a.x-.14,a.y-.14,a.z-.14,.28,.28,.28,a.color);continue;}const v=Math.hypot(a.vx,a.vy,a.vz)||1;
    for(let k=0;k<6;k++){const t=k*.085,s=k===0?.07:.045,col=k===0?[.6,.6,.65]:k===5?[1,1,1]:[1,.8,.55];
      for(const f of FACES)pushFace(out,f,wood,a.x-a.vx/v*t-s/2,a.y-a.vy/v*t-s/2,a.z-a.vz/v*t-s/2,s,s,s,col);}}
  R.gl.disable(R.gl.CULL_FACE);R.drawDynamic(out);R.gl.enable(R.gl.CULL_FACE);
}
