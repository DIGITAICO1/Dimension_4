"use strict";
// All textures are original 16x16 pixel art generated in code.
function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};}

const TILE_NAMES=["grass_top","grass_side","dirt","stone","sand","log_side","log_top","leaves","planks","water",
"coal","copper","iron","gold","emerald","amethyst","redstone","cobble","snow","snow_side","cactus","bedrock","glass",
"table_top","table_side","furnace_top","furnace_side",
"tall_grass","dandelion","poppy","cornflower","daisy","tulip",
"birch_side","birch_top","birch_leaves","birch_planks","spruce_side","spruce_top","spruce_leaves","spruce_planks",
"cherry_side","cherry_top","cherry_leaves","cherry_planks",
"crack0","crack1","crack2","crack3","wool","bed_top","bed_side","farmland",
"wheat0","wheat1","wheat2","wheat3","carrot0","carrot1","carrot2","carrot3","potato0","potato1","potato2","potato3",
"chest_top","chest_side","gold_trim","prism","snow_brick","mossy"];
const ATLAS_N=16;

const TILE=32;
function makeAtlas(){
  const cv=document.createElement("canvas");cv.width=cv.height=TILE*ATLAS_N;
  const g=cv.getContext("2d");
  TILE_NAMES.forEach((name,i)=>{
    const r=rng(1000+i*77),img=g.createImageData(TILE,TILE),d=img.data;
    const clamp=v=>v<0?0:v>255?255:v;
    const px=(x,y,c,a=255)=>{x=((x%32)+32)%32;y=((y%32)+32)%32;const k=(y*32+x)*4;d[k]=clamp(c[0]);d[k+1]=clamp(c[1]);d[k+2]=clamp(c[2]);d[k+3]=a;};
    const shade=(c,f)=>c.map(v=>v*f);
    const hex=h=>[1,3,5].map(k=>parseInt(h.slice(k,k+2),16));
    // tileable value noise
    const lattice=n=>{const t=Array.from({length:n*n},r);return(x,y)=>{const fx=x/32*n,fy=y/32*n,x0=fx|0,y0=fy|0,u=fx-x0,v=fy-y0,
      at=(i,j)=>t[(j%n)*n+(i%n)],m=(a,b,k)=>a+(b-a)*k*k*(3-2*k);return m(m(at(x0,y0),at(x0+1,y0),u),m(at(x0,y0+1),at(x0+1,y0+1),u),v);};};
    const each=f=>{for(let y=0;y<32;y++)for(let x=0;x<32;x++)f(x,y);};
    // layered noise mapped onto a small palette keeps the crisp pixel-art look
    const ramp=(cols,grain=.35)=>{const p=cols.map(hex),a=lattice(4),b=lattice(8);
      each((x,y)=>{const v=a(x,y)*.45+b(x,y)*(.55-grain)+r()*grain;px(x,y,p[Math.max(0,Math.min(p.length-1,((v-.2)/.6*p.length)|0))]);});};
    const pebbles=(n,col,size=2)=>{const c=hex(col);for(let k=0;k<n;k++){const x=r()*32|0,y=r()*32|0,w=size+(r()*2|0);
      for(let j=0;j<size;j++)for(let q=0;q<w;q++)px(x+q,y+j,shade(c,j===0?1.18:.88));for(let q=0;q<w;q++)px(x+q,y+size,shade(c,.55));}};
    const dirt=()=>{ramp(["#5e3f28","#70492e","#825636","#946541","#a3734b"]);pebbles(9,"#8f7b68");pebbles(7,"#4d3320",1);};
    const stone=()=>{ramp(["#6c6e73","#77797e","#818388","#8b8d92","#96989c"],.25);
      for(let k=0;k<7;k++){let x=r()*32|0,y=r()*32|0;for(let q=0;q<5+r()*6;q++){px(x,y,[92,94,99]);px(x,y+1,[152,154,158]);x++;if(r()<.35)y+=r()<.5?1:-1;}}};
    const blades=(x0)=>{const p=["#3f7d2c","#4f9635","#5fac3e","#72bf49","#86d057"].map(hex);
      for(let x=0;x<32;x++){const h=6+(r()*7|0);for(let y=0;y<h;y++)px(x,y,p[y>=h-2?0:1+(r()*4|0)]);px(x,h,[72,48,30]);}};
    const ore=col=>{stone();const c=hex(col);[[6,6],[21,5],[13,16],[4,23],[22,22]].forEach(([cx,cy])=>{cx+=r()*4-2|0;cy+=r()*4-2|0;const R=3+(r()*2|0);
      for(let y=-R-1;y<=R+1;y++)for(let x=-R-1;x<=R+1;x++){const m=Math.abs(x)+Math.abs(y*1.2);
        if(m<=R)px(cx+x,cy+y,shade(c,x+y<-1?1.35:x+y>1?.68:1));else if(m<=R+1.3)px(cx+x,cy+y,[58,58,64]);}
      px(cx-1,cy-1,[255,255,255]);});};
    const planks=(cols=["#9a7342","#a67e49","#b28a52","#bd955b"])=>{const p=cols.map(hex);
      for(let b=0;b<4;b++){const base=p[r()*4|0],seam=r()*32|0,grain=lattice(8);
        for(let y=0;y<8;y++)for(let x=0;x<32;x++){let f=.92+grain(x*.35,y*4+b*9)*.18+(r()-.5)*.06;if(y===0)f*=1.14;if(y===7)f=.62;if(x===seam)f=.62;if(x===(seam+1)%32&&y<7)f*=1.12;px(x,b*8+y,shade(base,f));}
        [seam+3,seam+29].forEach(x=>{px(x,b*8+3,[70,52,32]);px(x,b*8+2,[200,170,120]);});}};
    const bark=(cols,dark,dash)=>{const col=lattice(16);each((x,y)=>{const v=col(x,y*.12)*.8+r()*.2;px(x,y,hex(cols[Math.min(4,v*5|0)]));});
      for(let k=0;k<(dash?14:9);k++){const x=r()*32|0,y=r()*32|0,n=4+r()*7;for(let q=0;q<n;q++){if(dash){px(x+q,y,dark);if(q>1&&q<n-2)px(x+q,y+1,dark);}else px(x,y+q,dark);}}};
    const rings=(edge,light,deep)=>each((x,y)=>{const m=Math.max(Math.abs(x-15.5),Math.abs(y-15.5)),n=(r()-.5)*14;
      px(x,y,m>13?shade(edge,.85+r()*.35):((m|0)%4<2?light:deep).map(v=>v+n));});
    const foliage=(base,bright)=>{ramp(base,.5);
      for(let k=0;k<70;k++){const x=r()*32|0,y=r()*32|0,c=hex(bright[r()*3|0]);px(x,y,c);px(x+1,y,c);px(x,y+1,c);px(x+1,y+1,shade(c,.7));px(x+2,y+1,shade(hex(base[0]),.9));}
      for(let k=0;k<38;k++){const x=r()*32|0,y=r()*32|0;px(x,y,[0,0,0],0);px(x+1,y,[0,0,0],0);px(x,y+1,[0,0,0],0);}};
    // plants are cut-out sprites drawn on a transparent tile
    const clear=()=>each((x,y)=>px(x,y,[0,0,0],0));
    const stem=(x,top)=>{for(let y=top;y<32;y++){px(x,y,[62,132,40]);px(x+1,y,[46,104,30]);}
      for(let k=0;k<4;k++){px(x-1-k,27-k,[82,160,52]);px(x-1-k,28-k,[62,132,40]);px(x+2+k,24-k,[82,160,52]);px(x+2+k,25-k,[62,132,40]);}};
    const flower=(petal,heart,style)=>{clear();stem(15,14);const c=hex(petal),h=hex(heart);
      for(let y=-7;y<=7;y++)for(let x=-7;x<=7;x++){const m=Math.hypot(x,y),an=Math.atan2(y,x);
        const inside=style==="cup"?Math.abs(x)<=5&&y>=-5&&y<=4&&!(y<-1&&(x===-2||x===2))&&!(y>2&&Math.abs(x)>3):m<=(style==="star"?3.6+3*Math.abs(Math.cos(an*3)):5.6);
        if(inside)px(15+x,11+y,shade(c,y<-2?1.18:y>2?.75:1));}
      if(style!=="cup")for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++)if(x*x+y*y<=5)px(15+x,11+y,shade(h,x+y<0?1.15:.85));};
    const bevel=(x0,y0,w,h,c)=>{for(let y=0;y<h;y++)for(let x=0;x<w;x++){let f=.94+r()*.12;if(x===0||y===0)f*=1.25;if(x===w-1||y===h-1)f*=.68;px(x0+x,y0+y,shade(c,f));}};
    switch(name){
      case"grass_top":ramp(["#4a8a32","#569b39","#62ab41","#6fba49","#7dc752"],.45);
        for(let k=0;k<45;k++){const x=r()*32|0,y=r()*32|0;px(x,y,[148,214,96]);px(x,y+1,[66,122,44]);}break;
      case"grass_side":dirt();blades();break;
      case"dirt":dirt();break;
      case"stone":stone();break;
      case"sand":ramp(["#cdb983","#d7c48e","#e0ce99","#e8d8a6","#efe2b4"],.5);
        for(let y=4;y<32;y+=8)for(let x=0;x<32;x++){const o=y+Math.round(Math.sin(x/32*Math.PI*4)*1.4);px(x,o,[238,225,180]);px(x,o+1,[200,178,124]);}break;
      case"log_side":bark(["#3f2d19","#553d22","#684b2a","#7a5932","#8c673b"],[42,29,16]);break;
      case"log_top":rings([86,62,36],[194,158,101],[164,128,77]);break;
      case"leaves":foliage(["#1f5219","#2a6a20","#358028","#43972f"],["#57ad3a","#69c046","#4a9c33"]);break;
      case"planks":planks();break;
      case"crack0":case"crack1":case"crack2":case"crack3":{clear();const stage=+name[5],cr=rng(55);
        for(let k=0;k<9;k++){let x=15,y=15,dx=cr()*2-1,dy=cr()*2-1;for(let q=0;q<4+stage*4;q++){px(x|0,y|0,[20,18,18]);x+=dx+(cr()-.5);y+=dy+(cr()-.5);}}}break;
      case"wool":ramp(["#d8d8d4","#e2e2de","#ebebe7","#f4f4f0"],.3);break;
      case"bed_top":ramp(["#9c2424","#ac2c2c","#bc3434"],.3);bevel(2,2,28,9,[240,240,236]);break;
      case"bed_side":planks();bevel(0,14,32,10,[172,44,44]);bevel(0,14,9,6,[236,236,232]);break;
      case"farmland":dirt();for(let y=0;y<32;y++)for(let x=0;x<32;x++)if(x%8<3)px(x,y,shade([112,74,46],.62+r()*.2));break;
      case"wheat0":case"wheat1":case"wheat2":case"wheat3":{clear();const s=+name[5],ripe=s===3;
        for(let k=0;k<11;k++){const x=2+k*2.7|0,h=6+s*7+(r()*4|0);for(let q=0;q<h;q++)px(x,31-q,ripe?[206,170,60]:[88,150+q,46]);
          if(s>1)for(let q=0;q<7;q++){const c=ripe?[236,200,80]:[130,176,64];px(x-1,31-h+q,shade(c,q%2?1:.8));px(x,31-h+q,c);px(x+1,31-h+q,shade(c,q%2?.8:1));}}}break;
      case"carrot0":case"carrot1":case"carrot2":case"carrot3":case"potato0":case"potato1":case"potato2":case"potato3":{clear();const s=+name.slice(-1),pot=name[0]==="p";
        for(let k=0;k<4;k++){const x=4+k*8;for(let q=0;q<4+s*4+(r()*3|0);q++){const y=30-q,w=pot?2+(q%3):1+(q%4>1?1:0);for(let i=-w;i<=w;i++)if((i+q)%2===0||i===0)px(x+i,y,pot?[52,128+q*3,44]:[70,156+q*3,52]);}
          if(s===3)for(let j=0;j<3;j++)for(let i=-2+j;i<=2-j;i++)px(x+i,29+j,pot?[200,160,90]:[236,130,30]);}}break;
      case"chest_top":planks();for(let k=0;k<32;k++)[0,1,30,31].forEach(v=>{px(k,v,[60,40,22]);px(v,k,[60,40,22]);});break;
      case"chest_side":planks();for(let k=0;k<32;k++){[0,1,11,12,31].forEach(v=>px(k,v,[60,40,22]));px(0,k,[60,40,22]);px(31,k,[60,40,22]);}bevel(13,9,6,9,[226,226,232]);break;
      case"gold_trim":ramp(["#c89a20","#dcae2c","#eec23c","#fbd654"],.3);bevel(6,6,20,20,[240,196,56]);bevel(12,12,8,8,[120,220,240]);break;
      case"prism":ramp(["#2c7a74","#358c84","#409e94","#4cb0a4"],.3);for(let y=0;y<32;y++)for(let x=0;x<32;x++)if(x%16===0||y%16===0)px(x,y,[30,80,80]);break;
      case"snow_brick":ramp(["#d8e2f0","#e4ecf6","#eef4fc"],.3);for(let y=0;y<32;y++)for(let x=0;x<32;x++)if(y%8===7||(x+(y>>3)*8)%16===0)px(x,y,[168,184,208]);break;
      case"mossy":ramp(["#4c5854","#57645e","#637069","#6f7c74"],.3);for(let y=0;y<32;y++)for(let x=0;x<32;x++)if(y%11===10||(x+(y/11|0)*7)%16===0)px(x,y,[38,46,44]);
        for(let k=0;k<26;k++){const x=r()*32|0,y=r()*32|0;for(let q=0;q<5;q++)px(x+(r()*4|0),y+(r()*3|0),[70,130+r()*40,62]);}break;
      case"tall_grass":clear();for(let k=0;k<17;k++){let x=2+(r()*27|0);const h=10+(r()*18|0),lean=r()<.5?-1:1,c=hex(["#4f9635","#62ab41","#76c24c"][r()*3|0]);
        for(let q=0;q<h;q++){const y=31-q;px(x,y,shade(c,.7+q/h*.5));if(q<h*.6)px(x+1,y,shade(c,.62+q/h*.4));if(q>h*.55&&q%4===0)x+=lean;}}break;
      case"dandelion":flower("#ffd92e","#f5a500","round");break;
      case"poppy":flower("#e03028","#301818","round");break;
      case"cornflower":flower("#4a6cf0","#2c3a9c","star");break;
      case"daisy":flower("#f4f4f4","#ffc928","star");break;
      case"tulip":flower("#f070a8","#f070a8","cup");break;
      case"birch_side":bark(["#cfcdc0","#dad8cc","#e4e2d7","#edebe2","#f5f3ec"],[52,50,46],true);break;
      case"birch_top":rings([224,222,212],[216,192,138],[190,166,114]);break;
      case"birch_leaves":foliage(["#4c6e2c","#5d8436","#6f9b41","#83b04c"],["#9cc85c","#aed86c","#8cbc52"]);break;
      case"birch_planks":planks(["#c9b87e","#d3c38a","#dccd96","#e4d6a2"]);break;
      case"spruce_side":bark(["#24170c","#301f11","#3c2816","#48311c","#553b23"],[22,13,6]);break;
      case"spruce_top":rings([52,34,18],[134,100,60],[106,78,46]);break;
      case"spruce_leaves":foliage(["#16362a","#1d4535","#255441","#2e634c"],["#3a7458","#448264","#33684f"]);break;
      case"spruce_planks":planks(["#5e4326","#684b2b","#725431","#7c5c37"]);break;
      case"cherry_side":bark(["#3a2028","#4a2a34","#5a3440","#6a3e4c","#784858"],[196,150,158],true);break;
      case"cherry_top":rings([80,44,56],[224,166,158],[204,140,136]);break;
      case"cherry_leaves":foliage(["#c4648c","#d87aa0","#e891b4","#f2a8c6"],["#ffc4da","#ffd6e6","#f8b4d0"]);break;
      case"cherry_planks":planks(["#d89a92","#e0a79e","#e8b4aa","#efc1b7"]);break;
      case"water":{const n=lattice(4),m=lattice(8);each((x,y)=>{const v=n(x,y)*.65+m(x,y)*.35;px(x,y,[30+v*40,96+v*70,188+v*55],170);});}break;
      case"coal":ore("#2e2e34");break;
      case"copper":ore("#d67a4a");break;
      case"iron":ore("#e3c0a4");break;
      case"gold":ore("#fbd33a");break;
      case"emerald":ore("#24d06c");break;
      case"amethyst":ore("#ad66e6");break;
      case"redstone":ore("#e22626");break;
      case"cobble":{const pts=Array.from({length:14},()=>[r()*32,r()*32,.82+r()*.34]);
        each((x,y)=>{let a=99,b=99,w=pts[0],dx=0,dy=0;for(const q of pts){let ex=((x-q[0]+48)%32)-16,ey=((y-q[1]+48)%32)-16,m=Math.hypot(ex,ey);
          if(m<a){b=a;a=m;w=q;dx=ex;dy=ey;}else if(m<b)b=m;}
          px(x,y,b-a<1.3?[58,59,64]:shade([128,130,136],w[2]*(1-(dx+dy)*.035)+(r()-.5)*.1));});}break;
      case"snow":ramp(["#dfe8f4","#e8eff8","#f1f6fc","#f9fbff","#ffffff"],.4);break;
      case"snow_side":{dirt();for(let x=0;x<32;x++){const h=8+Math.round(Math.sin(x/32*Math.PI*6)*2+r()*2);for(let y=0;y<h;y++)px(x,y,y>=h-2?[198,212,232]:shade([244,248,255],.96+r()*.06));px(x,h,[78,56,40]);}}break;
      case"cactus":each((x,y)=>{const q=x%8;px(x,y,shade([52,138,60],(q===0?.6:q===1?1.25:q<5?1.05:.85)+(r()-.5)*.1));});
        for(let k=0;k<22;k++){const x=(r()*4|0)*8+1,y=r()*32|0;px(x,y,[236,244,200]);px(x+1,y+1,[30,80,36]);}break;
      case"bedrock":ramp(["#1c1c20","#38383d","#55555a","#73737a","#909096"],.3);break;
      case"glass":each((x,y)=>px(x,y,[0,0,0],0));for(let k=0;k<32;k++){[0,1].forEach(o=>{px(k,o,o?[150,190,205]:[232,248,255]);px(o,k,o?[150,190,205]:[232,248,255]);px(k,31-o,[140,180,196]);px(31-o,k,[140,180,196]);});}
        for(let k=0;k<9;k++){px(6+k,14-k,[255,255,255]);px(7+k,14-k,[255,255,255]);if(k<5){px(18+k,27-k,[225,245,255]);}}break;
      case"table_top":planks();for(let k=0;k<32;k++)[0,1,10,11,20,21,30,31].forEach(v=>{const c=v%2?[76,50,28]:[122,86,50];px(k,v,c);px(v,k,c);});break;
      case"table_side":planks();bevel(0,0,32,7,[134,96,56]);bevel(5,11,3,16,[104,72,42]);bevel(2,10,9,6,[190,194,202]);bevel(19,10,10,11,[170,174,182]);bevel(23,21,3,8,[104,72,42]);
        for(let x=19;x<29;x+=2)px(x,21,[190,194,202]);break;
      case"furnace_top":stone();bevel(3,3,26,26,[120,122,128]);break;
      case"furnace_side":stone();bevel(0,0,32,7,[128,130,136]);bevel(6,15,20,13,[70,72,78]);
        for(let y=18;y<27;y++)for(let x=8;x<24;x++){const f=y-18+r()*5;px(x,y,x%5===0?[60,60,66]:f>9?[255,224,90]:f>6?[240,130,36]:f>4?[150,50,24]:[24,20,22]);}break;
    }
    g.putImageData(img,(i%ATLAS_N)*TILE,Math.floor(i/ATLAS_N)*TILE);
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
const opaque=id=>id!==AIR&&id!==undefined&&!(id===8||(id>=30&&id<=37))&&id!==GLASS&&!isPlant(id)&&!isLeaves(id)&&id!==51;
const TALL_GRASS=23,DANDELION=24,POPPY=25,CORNFLOWER=26,DAISY=27,TULIP=28;
[[TALL_GRASS,"Grass","tall_grass"],[DANDELION,"Dandelion","dandelion"],[POPPY,"Poppy","poppy"],[CORNFLOWER,"Cornflower","cornflower"],
 [DAISY,"Daisy","daisy"],[TULIP,"Pink Tulip","tulip"]].forEach(([id,n,t])=>def(id,n,[t],.05));
const isPlant=id=>(id>=23&&id<=28)||(id>=53&&id<=64);
const BIRCH_LOG=40,BIRCH_LEAVES=41,BIRCH_PLANKS=42,SPRUCE_LOG=43,SPRUCE_LEAVES=44,SPRUCE_PLANKS=45,CHERRY_LOG=46,CHERRY_LEAVES=47,CHERRY_PLANKS=48;
[[40,"Birch","birch"],[43,"Spruce","spruce"],[46,"Cherry","cherry"]].forEach(([id,n,t])=>{
  def(id,n+" Log",[t+"_top",t+"_side",t+"_top"],1.5);def(id+1,n+" Leaves",[t+"_leaves"],.3);def(id+2,n+" Planks",[t+"_planks"],1.2);});
const LOGS=[LOG,BIRCH_LOG,SPRUCE_LOG,CHERRY_LOG],PLANK_TYPES=[PLANKS,BIRCH_PLANKS,SPRUCE_PLANKS,CHERRY_PLANKS],LEAF_TYPES=[LEAVES,BIRCH_LEAVES,SPRUCE_LEAVES,CHERRY_LEAVES];
const isLeaves=id=>LEAF_TYPES.includes(id);
const WOOL=50,BED=51;
def(WOOL,"Wool",["wool"],.8);
def(BED,"Bed",["bed_top","bed_side","planks"],.4);
const FARMLAND=52,WHEAT0=53,CARROT0=57,POTATO0=61;
def(FARMLAND,"Farmland",["farmland","dirt","dirt"],.6,DIRT);
[["Wheat","wheat",WHEAT0],["Carrots","carrot",CARROT0],["Potatoes","potato",POTATO0]].forEach(([n,t,base])=>{for(let k=0;k<4;k++)def(base+k,n,[t+k],.05);});
const CHEST=65,GOLD_TRIM=66,PRISM=67,SNOW_BRICK=68;
def(CHEST,"Chest",["chest_top","chest_side","chest_top"],1.5);
def(GOLD_TRIM,"Crown Stone",["gold_trim"],4);
def(PRISM,"Tide Stone",["prism"],3);
def(SNOW_BRICK,"Sky Brick",["snow_brick"],2.5);
const MOSSY=69;
def(MOSSY,"Drowned Stone",["mossy"],3);
// 8 is a water source, 30..36 flowing levels 1..7, 37 falling water
const FALLING=37;
for(let id=30;id<=FALLING;id++)def(id,"Water",["water"],Infinity);
const isWater=id=>id===WATER||(id>=30&&id<=FALLING);
const solid=id=>id!==AIR&&!isWater(id)&&!isPlant(id);
