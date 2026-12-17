export const SIZE=8,STEP=1/60,LIMIT=100,TAU=2*Math.PI;
export const COLORS=['#e44027','#008c84','#ffae16','#845281','#75a53c','#c04365','#3876bd','#997060'];
export const NAMES=['Mittens','Slush','Puck','Dumpling','Snooze','Icicle','Goggles','Yeti'];
export const IDLE={x:0,y:0};
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const SCALE=Math.sqrt(10), X=23*SCALE,Y=16*SCALE, FOOD=760;
export const frontAt=time=>(time%20-12)*7;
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
export const nests=[[-15,-10],[15,-10],[15,10],[-15,10],[0,0]].map(([x,y])=>({x:x*SCALE,y:y*SCALE}));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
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

function vector(x,y,max=1){
  const length=Math.hypot(x,y);
  const scale=length>max?max/length:1;
  return [x*scale,y*scale];
}

export function cleanInput(input){
  if(!input)return IDLE;
  const axis=n=>Number.isFinite(n)?clamp(n,-1,1):0;
  return {x:axis(input.x),y:axis(input.y),ax:axis(input.ax),ay:axis(input.ay),fire:input.fire===true,dash:input.dash===true};
}


export class Arena{
 constructor(seed,names=[],emit=()=>{}){
  this.random=rng(seed);this.emit=emit;this.time=0;this.done=false;this.hot=Math.floor(this.random()*5);
  this.riders=NAMES.map((name,id)=>{
   const a=id*TAU/8;
   return {id,name:names[id]||name,human:!!names[id],x:28*Math.cos(a),y:20*Math.sin(a),vx:0,vy:0,tail:[],fire:0,dash:0,guard:0,rush:0,points:0,stolen:0,perk:0};
  });
  this.food=Array.from({length:FOOD},()=>this.spawn());
  for(const p of this.riders)for(let i=1;i<=3;i++)this.food[p.id*3+i-1]={x:p.x+1.6*i,y:p.y,g:i===3};
  this.indexFood();
 }
 indexFood(){
  this.grid=new Grid();this.indexed=this.food;
  for(const f of this.food)this.grid.add(f);
 }
 addFood(f){this.food.push(f);this.grid.add(f)}
 spawn(){return {x:(this.random()*2-1)*(X-1),y:(this.random()*2-1)*(Y-1),g:this.random()<(this.time>80?.5:.12)}}
 bot(p){
  if(!p.goal||this.time>p.next){
   let best=Infinity;
   const aim=(t,w)=>{const d=dist(p,t)*w;if(d<best){best=d;p.goal=t}};
   if(p.tail.length>=4+p.id%5)nests.forEach((n,i)=>aim(n,i===this.hot?.55:1));
   else{
    for(const f of this.grid.near(p.x,p.y,15,15))aim(f,f.g?.52:1);
    if(best===Infinity)for(const f of this.food)aim(f,1);
    for(const r of this.riders)if(r!==p&&!r.guard)r.tail.forEach((f,i)=>aim(f,.8+i*.12));
   }
   p.next=this.time+.2+this.random()*.24;
  }
  return {ax:p.id%2?1:-1,x:p.goal.x-p.x,y:p.goal.y-p.y,dash:dist(p,p.goal)>6&&this.random()<.04,fire:p.tail.length>3&&this.riders.some(r=>r!==p&&dist(r,p)<3)};
 }
 drop(p){p.fallen=true;p.tail=[]}
 event(type,p,n){this.emit({type,id:p.id,x:p.x,y:p.y,n})}
 step(dt,control){
  if(this.indexed!==this.food)this.indexFood();
  this.time+=dt;
  if(Math.floor(this.time/20)>Math.floor((this.time-dt)/20))this.hot=(this.hot+1+Math.floor(this.random()*4))%5;
  const front=frontAt(this.time);
  for(const p of this.riders){
   if(p.fallen)continue;
   const u=control(p)||this.bot(p);
   for(const k of ['fire','dash','guard','rush'])p[k]=Math.max(0,p[k]-dt);
   if(!p.perk&&p.points>=15&&u.ax)p.perk=Math.sign(u.ax);
   if(u.fire&&!p.fire){p.guard=2;p.fire=7;this.event('shot',p)}
   let m=Math.hypot(u.x,u.y),x=u.x,y=u.y;
   if(u.dash&&!p.dash){
    if(!m){x=p.vx||(!p.vy?1:0);y=p.vy;m=Math.hypot(x,y)}
    p.dash=p.perk===1?1.2:2.4;p.rush=.2;p.vx=x/m*24;p.vy=y/m*24;this.event('dash',p);
   }
   if(!p.rush){
    const speed=(p.human?8.6:5.7+p.id*.16);
    const rate=(speed-Math.min(2,p.tail.length*.14))/Math.max(.5,m);
    p.vx+=(x*rate-p.vx)*dt*10;p.vy+=(y*rate-p.vy)*dt*10;
   }
   p.x=clamp(p.x+p.vx*dt,-X,X);p.y=clamp(p.y+p.vy*dt,-Y,Y);
   if(!p.guard&&!p.rush&&Math.abs(p.y-front)<.68&&p.tail.length){
    for(const f of p.tail.splice(Math.floor(p.tail.length*.5))){f.y=clamp(f.y-2,-Y,Y);this.addFood(f)};p.guard=1.4;this.event('fall',p);
   }
   for(const f of this.grid.near(p.x,p.y,2,2)){
    if(dist(p,f)<(p.perk===-1?1.88:1.05)&&p.tail.length<24){
     this.grid.remove(f);this.food.splice(this.food.indexOf(f),1);p.tail.push(f);this.event('powder',p,f.g?3:1);
    }
   }
   for(const r of this.riders){
    if(r===p||r.guard||r.rush||p.tail.length>=24)continue;
    const i=r.tail.findIndex(f=>dist(p,f)<.82);
    if(i<0)continue;
    const haul=r.tail.splice(i,24-p.tail.length);
    p.tail.push(...haul);r.guard=1.6;p.stolen+=haul.length;
    this.event('hit',p,haul.length);this.event('lost',r,haul.length);
   }
   let prev=p;
   for(const f of p.tail){
    const d=dist(prev,f),gap=prev===p?1.18:.87;
    if(d>gap||d>.001&&d<gap*.95){f.x=prev.x+(f.x-prev.x)*gap/d;f.y=prev.y+(f.y-prev.y)*gap/d}
    prev=f;
   }
   if(p.tail.length){
    const i=nests.findIndex(n=>dist(n,p)<1.82);
    if(i>=0){
     const n=p.tail.reduce((s,f)=>s+(f.g?3:1),0)*(i===this.hot?2:1)+Math.floor(p.tail.length**2/8);
     p.points+=n;p.tail=[];this.event('bank',p,n);
    }
   }
  }
  while(this.food.length<FOOD)this.addFood(this.spawn());
  this.done=this.time>=LIMIT;
 }
 podium(){return [...this.riders].sort((a,b)=>b.points-a.points||b.stolen-a.stolen).map(({id,name,points,stolen},i)=>({id,name,points,stolen,rank:i+1}))}
 snapshot(slot){
  const player=this.riders[slot??0];
  const nearby=slot===undefined?this.food:[...this.grid.near(player.x,player.y,29,23)];
  const round=n=>Math.round(n*100)/100;
  const chick=f=>[round(f.x),round(f.y),+f.g];
  return {time:this.time,hot:this.hot,food:nearby.map(chick),riders:this.riders.map(({goal,next,...p})=>({...p,tail:p.tail.map(chick)}))};
 }
}
