"use strict";
// All textures are original 16x16 pixel art generated in code.
function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};}

const TILE_NAMES=["grass_top","grass_side","dirt","stone","sand","log_side","log_top","leaves","planks","water",
"coal","copper","iron","gold","emerald","amethyst","redstone","cobble","snow","snow_side","cactus","bedrock","glass",
"table_top","table_side","furnace_top","furnace_side"];
const ATLAS_N=8;

function makeAtlas(){
  const cv=document.createElement("canvas");cv.width=cv.height=16*ATLAS_N;
  const g=cv.getContext("2d");
  TILE_NAMES.forEach((name,i)=>{
    const r=rng(1000+i*77),ox=(i%ATLAS_N)*16,oy=Math.floor(i/ATLAS_N)*16;
    const px=(x,y,c,a=1)=>{g.clearRect(ox+x,oy+y,1,1);g.fillStyle=`rgba(${c[0]|0},${c[1]|0},${c[2]|0},${a})`;g.fillRect(ox+x,oy+y,1,1);};
    const noise=(base,amt,a=1)=>{for(let y=0;y<16;y++)for(let x=0;x<16;x++){const d=(r()-.5)*amt;px(x,y,[base[0]+d,base[1]+d,base[2]+d],a);}};
    const stone=()=>noise([125,125,128],30);
    const ore=c=>{stone();for(let k=0;k<6;k++){const x=1+(r()*12|0),y=1+(r()*12|0);
      [[0,0],[1,0],[0,1],[1,1],[2,1]].forEach(([a,b])=>{if(r()<.8)px(x+a,y+b,c.map(v=>v+(r()-.5)*40));});}};
    switch(name){
      case"grass_top":noise([92,160,62],45);break;
      case"grass_side":noise([134,96,62],35);for(let x=0;x<16;x++){const h=3+(r()*3|0);for(let y=0;y<h;y++){const d=(r()-.5)*40;px(x,y,[92+d,160+d,62+d]);}}break;
      case"dirt":noise([134,96,62],40);break;
      case"stone":stone();break;
      case"sand":noise([218,204,150],25);break;
      case"log_side":for(let x=0;x<16;x++){const s=(x%4===0?-30:0)+(r()-.5)*20;for(let y=0;y<16;y++){const d=s+(r()-.5)*18;px(x,y,[106+d,80+d,48+d]);}}break;
      case"log_top":for(let y=0;y<16;y++)for(let x=0;x<16;x++){const m=Math.max(Math.abs(x-7.5),Math.abs(y-7.5));const d=(r()-.5)*14;
        px(x,y,m>6.5?[96+d,72+d,44+d]:(Math.floor(m)%2?[160+d,126+d,76+d]:[188+d,152+d,96+d]));}break;
      case"leaves":noise([52,118,44],70);for(let k=0;k<30;k++)px(r()*16|0,r()*16|0,[28,70,26]);break;
      case"planks":noise([176,138,84],18);for(let x=0;x<16;x++)[3,7,11,15].forEach(y=>px(x,y,[112,84,50]));[[5,0],[12,4],[3,8],[10,12]].forEach(([x,y])=>{for(let k=0;k<3;k++)px(x,y+k,[112,84,50]);});break;
      case"water":noise([50,100,200],22,.65);break;
      case"coal":ore([35,35,38]);break;
      case"copper":ore([205,118,70]);break;
      case"iron":ore([222,190,160]);break;
      case"gold":ore([250,212,60]);break;
      case"emerald":ore([40,205,105]);break;
      case"amethyst":ore([168,100,220]);break;
      case"redstone":ore([215,35,35]);break;
      case"cobble":noise([105,105,108],25);for(let k=0;k<16*16;k++){const x=k%16,y=k/16|0;if((y%5===4)||((x+(y/5|0)*3)%6===0))px(x,y,[68,68,72]);}break;
      case"snow":noise([238,242,248],14);break;
      case"snow_side":noise([134,96,62],35);for(let x=0;x<16;x++){const h=4+(r()*3|0);for(let y=0;y<h;y++)px(x,y,[236,240,248]);}break;
      case"cactus":noise([50,132,58],20);for(let y=0;y<16;y++){[2,7,12].forEach(x=>px(x,y,[34,96,42]));}for(let k=0;k<10;k++)px(r()*16|0,r()*16|0,[220,230,180]);break;
      case"table_top":noise([176,138,84],18);for(let k=0;k<16;k++){[0,5,10,15].forEach(v=>{px(k,v,[90,62,36]);px(v,k,[90,62,36]);});}break;
      case"table_side":noise([150,112,68],18);for(let k=0;k<16;k++){px(k,0,[90,62,36]);px(k,3,[90,62,36]);px(0,k,[90,62,36]);px(15,k,[90,62,36]);}for(let y=6;y<13;y++){px(4,y,[190,190,195]);px(11,y,[70,48,28]);}px(3,6,[190,190,195]);px(5,6,[190,190,195]);break;
      case"furnace_top":noise([110,110,114],18);break;
      case"furnace_side":noise([115,115,118],22);for(let k=0;k<16;k++){px(k,0,[70,70,74]);px(k,15,[70,70,74]);}for(let y=8;y<14;y++)for(let x=4;x<12;x++)px(x,y,y>11&&x%2?[240,140,40]:[30,28,28]);break;
      case"bedrock":noise([60,60,62],90);break;
      case"glass":g.clearRect(ox,oy,16,16);for(let k=0;k<16;k++){px(k,0,[220,240,250]);px(k,15,[220,240,250]);px(0,k,[220,240,250]);px(15,k,[220,240,250]);}for(let k=3;k<7;k++)px(k,9-k,[255,255,255]);break;
    }
  });
  return cv;
}

// id: name, tiles [top, side, bottom], seconds to break, drop (id)
const AIR=0,GRASS=1,DIRT=2,STONE=3,SAND=4,LOG=5,LEAVES=6,PLANKS=7,WATER=8,COAL=9,COPPER=10,IRON=11,GOLD=12,EMERALD=13,AMETHYST=14,REDSTONE=15,COBBLE=16,SNOW=17,CACTUS=18,BEDROCK=19,GLASS=20,TABLE=21,FURNACE=22;
const T=n=>TILE_NAMES.indexOf(n);
const BLOCKS=[null];
function def(id,name,tiles,time,drop=id){const t=tiles.map(T);BLOCKS[id]={id,name,top:t[0],side:t[1]??t[0],bottom:t[2]??t[0],time,drop};}
def(GRASS,"Grass Block",["grass_top","grass_side","dirt"],.7,DIRT);
def(DIRT,"Dirt",["dirt"],.6);
def(STONE,"Stone",["stone"],1.8,COBBLE);
def(SAND,"Sand",["sand"],.6);
def(LOG,"Oak Log",["log_top","log_side","log_top"],1.5);
def(LEAVES,"Leaves",["leaves"],.3);
def(PLANKS,"Oak Planks",["planks"],1.2);
def(WATER,"Water",["water"],Infinity);
def(COAL,"Coal Ore",["coal"],2.2);
def(COPPER,"Copper Ore",["copper"],2.4);
def(IRON,"Iron Ore",["iron"],2.6);
def(GOLD,"Gold Ore",["gold"],2.8);
def(EMERALD,"Emerald Ore",["emerald"],2.8);
def(AMETHYST,"Amethyst Ore",["amethyst"],2.8);
def(REDSTONE,"Redstone Ore",["redstone"],2.6);
def(COBBLE,"Cobblestone",["cobble"],2);
def(SNOW,"Snowy Grass",["snow","snow_side","dirt"],.7,DIRT);
def(CACTUS,"Cactus",["cactus"],.5);
def(BEDROCK,"Bedrock",["bedrock"],Infinity);
def(GLASS,"Glass",["glass"],.4);
def(TABLE,"Crafting Table",["table_top","table_side","planks"],1.5);
def(FURNACE,"Furnace",["furnace_top","furnace_side","furnace_top"],2.5);
const opaque=id=>id!==AIR&&id!==WATER&&id!==GLASS&&id!==LEAVES;
const solid=id=>id!==AIR&&id!==WATER;
