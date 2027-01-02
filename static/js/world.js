"use strict";
const CS=16,CH=80,SEA=30;
class World{
  constructor(seed,changes={}){this.seed=seed>>>0;this.changes=changes;this.chunks=new Map();this.tops=new Map();this.flow=new Set();this.crops=new Set();}
  hash(x,y,z){let h=this.seed^Math.imul(x|0,374761393)^Math.imul(y|0,1103515245)^Math.imul(z|0,668265263);
    h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296;}
  noise(x,z,s,salt){x/=s;z/=s;const xi=Math.floor(x),zi=Math.floor(z),f=t=>t*t*(3-2*t),u=f(x-xi),v=f(z-zi),
    h=(a,b)=>this.hash(a,salt,b);
    return(h(xi,zi)*(1-u)+h(xi+1,zi)*u)*(1-v)+(h(xi,zi+1)*(1-u)+h(xi+1,zi+1)*u)*v;}
  biome(x,z){const t=this.noise(x,z,170,7),m=this.noise(x,z,140,8);
    if(t>.62)return"Desert";if(t<.34)return"Snowy Peaks";return m>.52?"Forest":"Plains";}
  height(x,z){const t=this.noise(x,z,170,7);
    const hill=Math.max(0,Math.min(1,(.42-t)*5));
    let h=24+this.noise(x,z,64,1)*16+this.noise(x,z,20,2)*5+hill*this.noise(x,z,40,3)*22;
    return Math.min(CH-12,Math.floor(h));}
  generate(cx,cz){
    const d=new Uint8Array(CS*CS*CH),x0=cx*CS,z0=cz*CS;
    const set=(x,y,z,id,onlyAir)=>{x-=x0;z-=z0;if(x<0||z<0||x>=CS||z>=CS||y<0||y>=CH)return;const i=(y*CS+z)*CS+x;if(!onlyAir||!d[i])d[i]=id;};
    const ores=[[COAL,.018,60],[COPPER,.012,50],[IRON,.009,36],[REDSTONE,.006,18],[GOLD,.004,18],[AMETHYST,.003,16],[EMERALD,.002,24]];
    for(let z=z0;z<z0+CS;z++)for(let x=x0;x<x0+CS;x++){
      const h=this.height(x,z),b=this.biome(x,z),beach=h<=SEA+1||b==="Desert";
      for(let y=0;y<=Math.max(h,SEA);y++){
        let id=AIR;
        if(y===0)id=BEDROCK;
        else if(y<h-3){id=STONE;let r=this.hash(x>>1,y>>1,z>>1),acc=0;
          for(const[o,p,max]of ores){acc+=p;if(r<acc){if(y<max)id=o;break;}}}
        else if(y<h)id=beach?SAND:DIRT;
        else if(y===h)id=beach?SAND:(b==="Snowy Peaks"?SNOW:GRASS);
        else if(y<=SEA)id=WATER;
        set(x,y,z,id);
      }
    }
    // grass and flowers
    for(let z=z0;z<z0+CS;z++)for(let x=x0;x<x0+CS;x++){
      const h=this.height(x,z),b=this.biome(x,z);if(h<=SEA+1||(b!=="Plains"&&b!=="Forest"))continue;
      const r=this.hash(x,77,z),patch=this.noise(x,z,14,11),flowers=[DANDELION,POPPY,CORNFLOWER,DAISY,TULIP];
      if(r>.93||(patch<.34&&r>.78))set(x,h+1,z,flowers[r<.965&&patch<.34?this.noise(x,z,9,12)*5|0:this.hash(x,76,z)*5|0],true);
      else if(r<(patch>.55?.34:.09))set(x,h+1,z,TALL_GRASS,true);
    }
    // trees and cacti (check a margin so big crowns cross chunk borders)
    for(let z=z0-6;z<z0+CS+6;z++)for(let x=x0-6;x<x0+CS+6;x++){
      const r=this.hash(x,99,z);if(r>=.028)continue;
      const b=this.biome(x,z),h=this.height(x,z);if(h<=SEA+1)continue;
      if(b==="Desert"){if(r<.006)for(let k=1;k<=2+(this.hash(x,98,z)*3|0);k++)set(x,h+k,z,CACTUS);continue;}
      if(r>=(b==="Forest"?.028:b==="Snowy Peaks"?.01:.0045))continue;
      this.tree(x,h,z,b,set);
    }
    placeVillages(this,cx,cz,set);
    placePalaces(this,cx,cz,set);
    for(const k in (this.changes[cx+","+cz]||{}))d[k]=this.changes[cx+","+cz][k];
    for(let i=0;i<d.length;i++)if(d[i]>=53&&d[i]<=64)this.crops.add((x0+i%CS)+","+(i/(CS*CS)|0)+","+(z0+(i/CS|0)%CS));
    return d;
  }
  // trees come in several sizes: bushes, normal and big ones with branches
  tree(x,h,z,biome,set){
    const R=n=>this.hash(x,n,z),pick=R(97),size=R(96),big=size>.86,small=size<.2;
    const kind=biome==="Snowy Peaks"?"spruce":biome==="Forest"?(pick<.4?"birch":pick<.5?"spruce":"oak"):(pick<.2?"cherry":pick<.35?"birch":"oak");
    const[log,leaf]={oak:[LOG,LEAVES],birch:[BIRCH_LOG,BIRCH_LEAVES],spruce:[SPRUCE_LOG,SPRUCE_LEAVES],cherry:[CHERRY_LOG,CHERRY_LEAVES]}[kind];
    const blob=(cx,cy,cz,rx,ry)=>{for(let dy=-ry;dy<=ry;dy++)for(let dz=-rx;dz<=rx;dz++)for(let dx=-rx;dx<=rx;dx++){
      const m=(dx*dx+dz*dz)/(rx*rx+.8)+dy*dy/(ry*ry+.8);if(m<=1+this.hash(cx+dx,cy+dy,cz+dz)*.3-.1)set(cx+dx,cy+dy,cz+dz,leaf,true);}};
    const trunk=n=>{for(let k=1;k<=n;k++)set(x,h+k,z,log);};
    if(kind==="spruce"){
      const th=small?4+(R(98)*2|0):big?11+(R(98)*4|0):6+(R(98)*3|0),wide=big?3:2;
      for(let dy=th,k=0;dy>(big?3:1);dy--,k++){const rad=k===0?1:k%2?1+Math.min(wide-1,k/3|0):Math.max(1,Math.min(wide,1+(k/3|0))-1);
        for(let dz=-rad;dz<=rad;dz++)for(let dx=-rad;dx<=rad;dx++)if(Math.abs(dx)+Math.abs(dz)<=rad+(rad>1?1:0))set(x+dx,h+dy,z+dz,leaf,true);}
      set(x,h+th+1,z,leaf,true);set(x,h+th+2,z,leaf,true);trunk(th);return;}
    if(small&&kind==="oak"){trunk(1);blob(x,h+2,z,2,1);return;}
    const th=(kind==="birch"?(big?9:small?4:6):kind==="cherry"?(big?6:4):(big?7:4))+(R(98)*3|0);
    if(big&&kind!=="birch"){ // branches with their own leaf clusters
      for(const[n,[dx,dz]]of[[1,0],[-1,0],[0,1],[0,-1]].entries()){if(R(80+n)<.3)continue;
        const at=th-3+(R(84+n)*2|0);for(let k=1;k<=3;k++)set(x+dx*k,h+at+(k>1?1:0),z+dz*k,log);
        blob(x+dx*3,h+at+2,z+dz*3,2,1);}
      blob(x,h+th+1,z,3,kind==="cherry"?1:2);
    }else blob(x,h+th,z,small?1:2,kind==="birch"&&!small?2:1+(R(95)>.5?1:0));
    trunk(th);
  }
  chunk(cx,cz){const k=cx+","+cz;let c=this.chunks.get(k);
    if(!c){c={cx,cz,data:this.generate(cx,cz),dirty:true,mesh:null};this.chunks.set(k,c);}return c;}
  get(x,y,z){if(y<0)return BEDROCK;if(y>=CH)return AIR;const cx=Math.floor(x/CS),cz=Math.floor(z/CS);
    return this.chunk(cx,cz).data[(y*CS+(z-cz*CS))*CS+(x-cx*CS)];}
  set(x,y,z,id){if(y<0||y>=CH)return;const cx=Math.floor(x/CS),cz=Math.floor(z/CS),lx=x-cx*CS,lz=z-cz*CS,i=(y*CS+lz)*CS+lx,k=cx+","+cz;
    this.chunk(cx,cz).data[i]=id;(this.changes[k]||(this.changes[k]={}))[i]=id;this.tops.delete(x+","+z);if(id>=53&&id<=64)this.crops.add(x+","+y+","+z);
    if(!solid(id)&&isPlant(this.get(x,y+1,z)))this.set(x,y+1,z,AIR); // plants need ground
    // neighbours too, because shading reaches across chunk borders
    for(const dx of[0,lx===0?-1:lx===CS-1?1:0])for(const dz of[0,lz===0?-1:lz===CS-1?1:0])this.chunk(cx+dx,cz+dz).dirty=true;
    for(const[a,b,c]of[[0,0,0],[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]])this.flow.add((x+a)+","+(y+b)+","+(z+c));}
  // highest block that casts a shadow in this column
  top(x,z){const k=x+","+z;let t=this.tops.get(k);if(t===undefined){t=CH-1;while(t>0){const id=this.get(x,t,z);if(opaque(id)||isLeaves(id))break;t--;}this.tops.set(k,t);}return t;}
  // Minecraft-like water: falls first, spreads 7 blocks, two sources make a new source.
  flowStep(){
    const todo=[...this.flow].slice(0,600),changes=[];
    for(const key of todo){this.flow.delete(key);
      const[x,y,z]=key.split(",").map(Number),id=this.get(x,y,z);
      if(id===WATER||(id!==AIR&&!isWater(id)&&!isPlant(id))||y<1||y>=CH)continue;
      let next=AIR,sources=0,best=8;
      const above=isWater(this.get(x,y+1,z));
      for(const[a,c]of[[1,0],[-1,0],[0,1],[0,-1]]){const n=this.get(x+a,y,z+c);if(!isWater(n))continue;
        if(n===WATER)sources++;
        const under=this.get(x+a,y-1,z+c);
        if(n===WATER||solid(under)||under===WATER)best=Math.min(best,n===WATER||n===FALLING?0:n-29);}
      const under=this.get(x,y-1,z);
      if(sources>=2&&(solid(under)||under===WATER))next=WATER;
      else if(above)next=FALLING;
      else if(best<7)next=30+best;
      if(next!==id&&!(next===AIR&&isPlant(id)))changes.push([x,y,z,next]);
    }
    for(const c of changes)this.set(...c);
  }
}
