import {attachOnline as attachSurvival} from './survival-server.mjs';
import {attachOnline as attachEndless} from './endless-server.mjs';
import {createServer} from 'node:http';
import {attachOnline} from './match-server.mjs';
const server=createServer((req,res)=>{
 if(req.url!=='/healthz'){res.writeHead(404);return res.end()}
 res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});
 res.end(JSON.stringify({ok:true,...game.stats(),endless:endless.stats(),survival:survival.stats()}));
});
function originAllowed(req){
 const origin=req.headers.origin;
 if(!origin||origin==='capacitor://app.crazygames.com')return true;
 try{
  const u=new URL(origin);
  return u.host===req.headers.host||(u.protocol==='https:'&&/(^|\.)(crazygames\.com|crazygamesusercontent\.com)$/.test(u.hostname))||['localhost','127.0.0.1'].includes(u.hostname);
 }catch{return false}
}
const game=attachOnline(server,{originAllowed,arena:true,maxRooms:12,queueMs:4800,countdownMs:2200});
const endless=attachEndless(server,{originAllowed,arena:true,arenaPath:'/arena-v2',maxRooms:4});
const survival=attachSurvival(server,{originAllowed,arena:true,arenaPath:'/arena-v3',maxRooms:4});
server.on('upgrade',(req,socket)=>{if(req.url!=='/arena'&&req.url!=='/arena-v2'&&req.url!=='/arena-v3')socket.destroy()});
server.listen(Number(process.env.PORT||10000),'0.0.0.0');
process.on('SIGTERM',()=>{survival.close();endless.close();game.close();server.close()});
