export const SIZE=100,STEP=1/60,TAU=2*Math.PI;
export const COLORS=['#e44027','#008c84','#ffae16','#845281','#75a53c','#c04365','#3876bd','#997060'];
for(let i=8;i<SIZE;i++) COLORS.push('hsl('+i*137%360+' 68% 47%)');
export const NAMES=['Mittens','Slush','Puck','Dumpling','Snooze','Icicle','Goggles','Yeti'];
export const IDLE={x:0,y:0};
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const SCALE=Math.sqrt(500), X=23*SCALE,Y=16*SCALE, FOOD=38000;
export const frontAt=time=>(time%110)*7-Y-26;
export class Grid {
 constructor(){this.cells=new Map()}
 key(i,j){return i*10000+j}
 add(item){
  const key=this.key(Math.floor(item.x/8),Math.floor(item.y/8));
  if(!this.cells.has(key))this.cells.set(key,new Set());
  this.cells.get(key).add(item);
 }
 remove(item){this.cells.get(this.key(Math.floor(item.x/8),Math.floor(item.y/8)))?.delete(item)}
 *near(x,y,w,h){
  for(let i=Math.floor((x-w)/8);i<=Math.floor((x+w)/8);i++)
   for(let j=Math.floor((y-h)/8);j<=Math.floor((y+h)/8);j++){
    const cell=this.cells.get(this.key(i,j));
    if(cell)for(const f of cell)if(Math.abs(f.x-x)<=w&&Math.abs(f.y-y)<=h)yield f;
   }
 }
}
export function rng(seed){
  let n=2166136261;
  for(const char of String(seed))n=Math.imul(n^char.charCodeAt(0),16777619);
  return ()=>{
    n|=0;n=n+0x6d2b79f5|0;
    let t=Math.imul(n^n>>>15,1|n);
    t^=t+Math.imul(t^t>>>7,61|t);
    return ((t^t>>>14)>>>0)/4294967296;
  };
}

export const repairCost=n=>clamp(Math.ceil(n/4),10,50);
export function cleanInput(input){
  if(!input)return IDLE;
  const axis=n=>Number.isFinite(n)?clamp(n,-1,1):0;
  return {x:axis(input.x),y:axis(input.y),ax:axis(input.ax),ay:axis(input.ay),repair:input.repair===true,bank:input.bank===true,fire:input.fire===true,dash:input.dash===true};
}


export const nests=Array.from({length:165},(_,id)=>({x:((id%15)-7)*68,y:(Math.floor(id/15)-5)*64,id}));
export function nearest(x,y){return nests[clamp(Math.round(y/64)+5,0,10)*15+clamp(Math.round(x/68)+7,0,14)]}
export function look(a){return [12,12,8,8].map((max,i)=>Number.isInteger(a?.[i])&&a[i]>0&&a[i]<=max?a[i]:0)}
export const width=n=>n<=12?1:n<=42?3:n<=90?5:n<=160?7:9;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function rank(a,b){return b.count-a.count || a.id-b.id}
export function standing(a,b,leader){return b.count-a.count||(a.id===leader?-1:b.id===leader?1:a.id-b.id)}
export function cutSize(total,index,lane,cols){
 const behind=total-Math.floor(index/cols)*cols;
 return lane===0?behind:Math.max(1,Math.ceil(behind*.45*(1-Math.abs(lane)/(cols/2))));
}
export class Arena{
 constructor(seed,names=[],emit=()=>{},size=SIZE){
  this.random=rng(seed);this.emit=emit;this.time=0;this.hot=82;this.leader=-1;
  this.grid=new Grid();this.food=[];this.riders=[];this.tick=0;
  this.nearby=new Grid();
  for(let i=0;i<FOOD;i++)this.addFood(this.spawn());
  for(let id=0;id<size;id++)this.join(id,names[id]);
 }
 join(id,name,style){
  const human=!!name;
  const base=nests[human?82+(id%3-1)*Number(id>=8):id<7?82:[66,68,96,98,83,80,84,52,112,81,67,97,50,54,110,114][id%16]];
  const a=id*2.39996,d=8+(id%9)*1.9;
  let x=base.x-d*Math.cos(a),y=base.y+d*Math.sin(a);
  if(this.riders[id]&&human){
   for(let j=0;j<48;j++){
    const angle=a+j*2.4,radius=d+j*.9;
    x=base.x-radius*Math.cos(angle);y=base.y+radius*Math.sin(angle);
    if(Math.abs(y-frontAt(this.time))>6&&!this.riders.some(r=>r.id!==id&&Math.hypot(r.x-x,r.y-y)<7))break;
   }
  }
  const prior=this.riders[id];if(prior)for(const r of this.riders)if(r.cut?.r===prior)r.cut=null;
  if(this.leader===id)this.leader=-1;
  const p=this.riders[id]={id,started:this.tick,age:0,idle:0,cracked:false,best:0,name:name||['','Lil ','Dr ','Sir ','Snow','Ice','Captain ','Big ','Mini ','King ','Cool ','Wild ','Mr '][id>>3]+NAMES[id%8],human,x,y,vx:0,vy:0,tail:[],rows:[],fire:0,dash:0,guard:human?2:0,rush:0,points:0,stolen:0,perk:0,bankCd:0,banked:0,count:0,peak:0,wear:look(style||[id%12,id%3?id%12:0,id%4?0:id%7+1,id%3?0:id%8]),crowns:0};
  if(!prior||human&&this.food.length<FOOD+500)for(let i=1;i<=4;i++)this.addFood({x:x+1.5*i*Math.cos(a),y:y-1.5*i*Math.sin(a),g:i===4});
  return p;
 }
 drop(p){this.join(p.id)}
 addFood(f){f.index=this.food.length;this.food.push(f);this.grid.add(f)}
 remove(f){this.grid.remove(f);const last=this.food.pop();if(last!==f){this.food[f.index]=last;last.index=f.index}}
 spawn(){
  const n=nests[Math.floor(this.random()*nests.length)];
  const busy=this.random()<.3;
  return {x:busy?n.x+this.random()*34-17:(this.random()*2-1)*(X-1),y:busy?n.y+this.random()*34-17:(this.random()*2-1)*(Y-1),g:this.random()<(this.time%90>70?.5:.12)}
 }
 bot(p){
  const n=nearest(p.x,p.y);
  if(!p.goal||this.time>=p.next){
   let best=Infinity;p.goal=n;
   const aim=(t,w)=>{const d=dist(p,t)*w;if(d<best){best=d;p.goal=t}};
   if(p.tail.length>=14+(p.id%11)*5||p.deposit&&p.tail.length){
    p.goal=n;p.deposit=true;
   }else{
    p.deposit=false;
    for(const f of this.grid.near(p.x,p.y,14,14))aim(f,f.g?.6:1);
    for(const r of this.nearby.near(p.x,p.y,10,10))if(r.owner!==p&&!r.owner.guard)aim(r,.65);
   }
   p.next=this.time+.16+this.random()*.28;
  }
  return {ax:p.id%2?1:-1,x:p.goal.x-p.x,y:p.goal.y-p.y,bank:p.deposit,repair:p.cracked&&p.tail.length>=10&&dist(p,n)<2.1,dash:dist(p,p.goal)>6&&this.random()<.02,fire:p.threat&&p.tail.length>3};
 }
 event(type,p,n){if(p.human)this.emit({type,id:p.id,x:p.x,y:p.y,n})}
 arrange(p){
  const cols=width(p.tail.length),mid=cols>>1;
  let prev=p;
  p.rows.length=Math.ceil(p.tail.length/cols);
  for(let i=0;i<p.rows.length;i++){
   const row=p.rows[i]??={x:prev.x-.01,y:prev.y};
   let dx=row.x-prev.x,dy=row.y-prev.y;
   const len=Math.sqrt(dx*dx+dy*dy);
   if(len<.001){dx=-1;dy=0}else{dx/=len;dy/=len}
   const gap=i===0?1.43:1.12;
   row.x=prev.x+dx*gap;row.y=prev.y+dy*gap;row.owner=p;
   row.start=i*cols;row.cols=cols;
   for(let j=0;j<cols&&i*cols+j<p.tail.length;j++){
    const f=p.tail[i*cols+j],lane=j?Math.ceil(j/2)*(j%2?1:-1):0;
    f.x=row.x-dy*lane*1.02;f.y=row.y+dx*lane*1.02;f.lane=lane;
   }
   this.nearby.add(row);prev=row;
  }
 }
 attack(p){
  let contact=false,closest=Infinity,candidate;
  for(const row of this.nearby.near(p.x,p.y,5,5)){
   const r=row.owner;
   if(r===p||r.guard||r.rush)continue;
   for(let i=row.start;i<row.start+row.cols&&i<r.tail.length;i++){
    const f=r.tail[i],d=(f.x-p.x)**2+(f.y-p.y)**2;
    if(d<.72&&d<closest){closest=d;candidate={r,i,lane:f.lane,cols:row.cols}}
   }
  }
  if(candidate){
   const {r,i,lane,cols}=candidate;
   r.threat=true;
   const size=cutSize(r.tail.length,i,lane,cols);
   const old=p.cut;
   if(!old||old.r===r){
    contact=true;
    if(!old||size>old.size)p.cut={r,size,at:this.time};
    if(lane===0){p.cut.size=size;p.cut.at=-1;}
   }
  }
  const cut=p.cut;if(!cut)return;
  if(contact&&this.time-cut.at<.58)return;
  p.cut=null;const r=cut.r;
  if(r.defeat||this.riders[r.id]!==r||r.guard||r.rush||!r.tail.length)return;
  const haul=r.tail.splice(-cut.size);for(const f of haul){f.x=p.x;f.y=p.y}
  p.tail.push(...haul);r.guard=1.6;p.stolen+=haul.length;
  this.event('hit',p,haul.length);this.event('lost',r,haul.length);
  if(!r.tail.length){
   if(r.cracked){r.defeat='Shattered';r.rival=p.name;r.cut=null}
   else {r.cracked=true;this.event('crack',r)}
  }
 }
 step(dt,control=()=>null){
  this.time+=dt;this.tick++;
  if(Math.floor(this.time/25)>Math.floor((this.time-dt)/25))this.hot=nearest(...['x','y'].map(k=>this.riders[this.tick%this.riders.length][k])).id;
  const front=frontAt(this.time);
  for(const p of this.riders){
   if(p.defeat)continue;
   const u=control(p)||this.bot(p);p.threat=false;
   p.age+=dt;
   const oldX=p.x,oldY=p.y;
   for(const k of ['fire','dash','guard','rush','bankCd'])p[k]=Math.max(0,p[k]-dt);
   if(!p.perk&&p.points>=15&&u.ax)p.perk=Math.sign(u.ax);
   if(u.fire&&!p.fire){p.guard=2;p.fire=7;this.event('shot',p)}
   let m=Math.hypot(u.x,u.y),x=u.x,y=u.y;
   if(u.dash&&!p.dash){
    if(!m){x=p.vx||(!p.vy?1:0);y=p.vy;m=Math.hypot(x,y)}
    p.dash=p.perk===1?1.2:2.4;p.rush=.2;p.vx=x/m*24;p.vy=y/m*24;this.event('dash',p);
   }
   if(!p.rush){
    const speed=p.human?9:5.7+(p.id%9)*.16;
    const rate=(speed-Math.min(2,p.tail.length*.025))/Math.max(.5,m);
    p.vx+=(x*rate-p.vx)*dt*10;p.vy+=(y*rate-p.vy)*dt*10;
   }
   p.x=clamp(p.x+p.vx*dt,-X,X);p.y=clamp(p.y+p.vy*dt,-Y,Y);
   if(p.human){
    const idle=p.idle;
    const moving=(u.x*u.x+u.y*u.y>.0225||u.dash)&&Math.abs(p.x-oldX)+Math.abs(p.y-oldY)>.0001;
    p.idle=moving?0:idle+dt;
    const sec=Math.floor(p.idle+1e-7);
    if(sec>=45){p.defeat='Frozen';p.cut=null;continue}
    if(sec!==Math.floor(idle+1e-7)){
     if([15,25,35].includes(sec))this.event('cold',p);
     if(sec>=35){
      const lost=p.tail.splice(-Math.ceil(p.tail.length/(45-sec)));
      for(const f of lost){
       const a=this.random()*TAU;
       f.x=clamp(p.x+4*Math.cos(a),-X+3,X-3);f.y=clamp(p.y+4*Math.sin(a),-Y+3,Y-3);
       if(dist(p,f)<2)f.x=p.x-Math.sign(p.x||1)*4;
       this.addFood(f)
      }
     }
    }
   }
   if(!p.guard&&!p.rush&&Math.abs(p.y-front)<.68&&p.tail.length){
    for(const f of p.tail.splice(Math.floor(p.tail.length*.5))){f.y=clamp(f.y-2,-Y,Y);this.addFood(f)}
    p.guard=1.4;this.event('fall',p);
   }
   const radius=p.perk===-1?1.88:1.05;
   for(const f of this.grid.near(p.x,p.y,radius,radius)){
    if(dist(p,f)<radius){
     this.remove(f);p.tail.push(f);this.event('powder',p,1);
    }
   }
   const nest=nearest(p.x,p.y);
   if(u.repair&&p.cracked&&p.tail.length>=10&&dist(nest,p)<2.1){
    p.tail.length-=repairCost(p.tail.length);p.cracked=false;this.event('repair',p);
   }else if(!u.repair&&u.bank&&p.tail.length&&!p.bankCd&&dist(nest,p)<2.1){
    const f=p.tail.pop(),n=(f.g?3:1)*(nest.id===this.hot?2:1);
    p.bankCd=.12;p.points+=n;p.banked++;this.event('bank',p,n);
   }
  }
  this.nearby.cells.clear();
  for(const p of this.riders)if(!p.defeat)this.arrange(p);
  for(const p of this.riders)if(!p.defeat)this.attack(p);
  for(const p of this.riders)if(p.defeat){
   p.tail.length=0;
   if(!p.human)this.drop(p)
  }
  let winner=this.riders[this.leader];
  for(const p of this.riders){
   p.count=p.tail.length;p.peak=Math.max(p.peak,p.count);
   if(!winner||p.count>winner.tail.length)winner=p;
  }
  const id=winner.count?winner.id:-1;
  if(id!==this.leader&&id>=0){winner.crowns++;this.event('crown',winner)}
  this.leader=id;
  if(this.tick%3===0)for(const p of this.riders)if(p.human&&!p.defeat&&p.count&&p.best!==1){
   let rank=1;
   for(const r of this.riders)if(standing(r,p,id)<0)rank++;
   p.best=Math.min(p.best||Infinity,rank)
  }
  while(this.food.length<FOOD)this.addFood(this.spawn());
 }
 snapshot(slot=0,wire=false,full=true){
  const me=this.riders[slot];
  const round=n=>Math.round(n*100)/100;
  const chick=f=>[round(f.x),round(f.y),+f.g];
  const zoom=1+Math.min(.8,me.count*.007);
  const rx=25*zoom+2,ry=19*zoom+2;
  const inside=f=>Math.abs(f.x-me.x)<rx&&Math.abs(f.y-me.y)<ry;
  const riders=this.riders.map(p=>{
   const {id,name,human,count,x,y,wear}=p;
   const tail=Math.abs(x-me.x)>rx+6+p.rows.length*1.5||Math.abs(y-me.y)>ry+6+p.rows.length*1.5?[]:p.tail.filter(inside).map(chick);
   if(!inside(p)&&!tail.length)return wire?(full?[Math.round(x),Math.round(y),count]:count):{id,name,human,count,x:Math.round(x),y:Math.round(y),tail};
   const {vx,vy,fire,dash,guard,rush,points,stolen,perk,peak,crowns,banked}=p;
   if(wire&&id!==slot)return {id,cracked:p.cracked,idle:Math.floor(p.idle),count,x:round(x),y:round(y),vx:round(vx),vy:round(vy),tail,wear,guard:+!!guard,rush:+!!rush,perk};
   return {id,cracked:p.cracked,idle:Math.floor(p.idle+1e-7),age:Math.floor(p.age),best:p.best,defeat:p.defeat,rival:p.rival,name,human,count,x:round(x),y:round(y),vx,vy,tail,wear,fire,dash,guard,rush,points,stolen,perk,peak,crowns,banked};
  });
  return {time:this.time,leader:this.leader,hot:this.hot,food:full?Array.from(this.grid.near(me.x,me.y,rx,ry),chick):undefined,riders};
 }
}
