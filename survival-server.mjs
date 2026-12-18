import {createCipheriv,randomBytes} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {WebSocket, WebSocketServer} from 'ws';
import {CHUNK, Run, clamp} from './src/game.js';
import {Arena, SIZE, IDLE as ARENA_IDLE, cleanInput} from './src/survival.js';
import {ONLINE_PROTOCOL, playerName, racerOutfit, roomCode} from './src/online-shared.js';

const scoreKey=Buffer.from(process.env.CRAZYGAMES_SCORE_KEY||'','base64');
function encodeRecord(score){
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',scoreKey,iv);
 return Buffer.concat([iv,cipher.update(String(score)),cipher.final(),cipher.getAuthTag()]).toString('base64')
}
const CAPACITY = 20;
const DT = 1 / 60;
const IDLE = {steer: 0, boost: false};
const RESUME_MS = 18000;
const token = () => randomBytes(24).toString('base64url');
const positionKeys = ['x','z','vx','speed','mass','lift','jump','landing','trick','drift','rocket','magnet','iron','frozen','clone',
  'spring','glove','mayhem','charge','combo','maxCombo','comboTime','points','crushed','trees','eaten','medals','slams','chains',
  'jumps','bestTier','minGap','escape','state','boosted','isBoosting','noBoostGiant','recovered'];
function ballState(ball) {
  const state = {id:ball.id, attachments:ball.attachments};
  for (const key of positionKeys) {
    const value = ball[key];
    if (typeof value === 'number') {
      if (Number.isFinite(value)) state[key] = Math.round(value * 100) / 100;
    } else if (value !== undefined) state[key] = value;
  }
  return state;
}
function objectState(object) {
  return {
    id:object.id, kind:object.kind, x:Math.round(object.x * 100)/100, z:Math.round(object.z * 100)/100,
    chunk:object.netChunk ?? Math.floor(object.z / CHUNK), spin:object.spin, variant:object.variant,
    direction:object.direction, gone:Boolean(object.gone),
  };
}

export function attachOnline(server, {originAllowed, queueMs = 7000, countdownMs = 2700, maxRooms = 24, arena = false, arenaPath='/arena'} = {}) {
  const capacity=arena?SIZE:CAPACITY;
  const idle=arena?ARENA_IDLE:IDLE;
  const path=arena?arenaPath:'/ws';
  const rooms = new Map();
  const sessions = new Map(), results=new Map();
  const sockets = new WebSocketServer({noServer:true, maxPayload:2048, perMessageDeflate:false});
  let clock = performance.now();

  function send(client, data) {
    if (!client || client.readyState !== WebSocket.OPEN) return;
    if (client.bufferedAmount > 512000) {
      client.terminate();
      return;
    }
    client.send(typeof data === 'string' ? data : JSON.stringify(data));
  }

  function sendRoom(room, data) {
    const encoded = JSON.stringify(data);
    for (const member of room.members.values()) send(member.socket, encoded);
  }

  function members(room) {
    return [...room.members.values()].filter(member => member.socket);
  }

  function status(room, target) {
    const packet = {type:'room', code:room.code, private:room.private, roster:arena?room.run?.riders.map(r=>[r.name,r.human]):undefined, phase:room.phase, capacity,
      timeLeft:room.at ? Math.max(0, room.at - clock) : null,
      players:members(room).map(member => ({name:member.name, ready:member.ready, slot:member.slot})),
      joinable:room.members.size < capacity,
    };
    if (target) send(target, packet);
    else sendRoom(room, packet);
  }

  function createRoom(privateRoom) {
    if(arena&&rooms.size>=maxRooms){
      const empty=[...rooms.values()].filter(r=>!r.members.size).sort((a,b)=>a.emptyUntil-b.emptyUntil)[0];
      if(empty)rooms.delete(empty.code)
    }
    if (rooms.size >= maxRooms) return null;
    let code;
    do {code = randomBytes(4).toString('hex').toUpperCase();} while (rooms.has(code));
    const room = {code, private:privateRoom, members:new Map(), phase:'lobby', at:0, run:null, dirty:new Map(),
      world:new Map(), events:[], ticks:0, slots:new Map()};
    rooms.set(code, room);
    return room;
  }

  function leave(member, announce = true) {
    if (!member) return;
    const room = member.room;
    sessions.delete(member.key);
    room.members.delete(member.key);
    if (room.slots.get(member.slot) === member) room.slots.delete(member.slot);
    if (room.phase === 'playing' && member.slot !== null) {
      if(arena)room.run.drop(room.run.riders[member.slot]);
      else {
        const ball = room.run.balls[member.slot];
        if (ball?.state === 'rolling') room.run.end(ball, 'forfeit');
      }
    }
    if (!room.members.size){
      if(arena)room.emptyUntil=clock+60000;
      else rooms.delete(room.code);
    }
    else if (announce) status(room);
  }

  function error(client, message, code = 'room') {send(client, {type:'error', message, code});}

  function finishPlayer(member,reason){
    const room=member.room,p=room.run.riders[member.slot];
    const {peak,stolen,points,banked,crowns,age,best,rival}=p;
    const packet={type:'personal',round:room.round,run:member.run,reason,stats:{peak,stolen,points,banked,crowns,age,best,rival}};
    results.set(member.key,{packet,until:clock+RESUME_MS});
    if(member.socket){
      if(!room.private&&scoreKey.length===32&&peak>(member.submitted||0))
       send(member.socket,{type:'score',round:room.round,score:peak,encryptedScore:encodeRecord(peak)});
      send(member.socket,packet);member.socket.member=null
    }
    leave(member)
  }

  function join(client, request) {
    if (request.version !== ONLINE_PROTOCOL) {
      error(client, 'This build is out of date. Reload the game.', 'version');
      return;
    }

    if(arena&&results.has(request.resume))return send(client,results.get(request.resume).packet);
    const old = typeof request.resume === 'string' && sessions.get(request.resume);
    if (old && (old.socket || old.expires > clock)) {
      if (client.member && client.member !== old) leave(client.member);
      const replaced = old.socket;
      old.socket = client;
      old.expires = 0;
      old.controls = idle;
      client.member = old;
      if (replaced && replaced !== client) replaced.close(4001, 'Session moved');
      enter(old);
      return;
    }
    if (request.resume) {
      error(client, 'Your reconnect window expired. Find a new match.', 'expired');
      return;
    }

    const kind = request.kind;
    if (!['match','create','join'].includes(kind)) return error(client, 'Choose a room or matchmaking.');
    let room;
    if (kind === 'join') {
      room = rooms.get(roomCode(request.room));
      if (!room) return error(client, 'That room has closed or the code is incorrect.');
    } else if (kind === 'match') {
      room = [...rooms.values()].filter(candidate =>
        !candidate.private && (arena || candidate.phase === 'lobby') && candidate.members.size < capacity)
        .sort((a,b) => b.members.size-a.members.size)[0] ?? createRoom(false);
    } else room = createRoom(true);
    if (!room) return error(client, 'The server is at capacity. Try again in a moment.');
    if (client.member?.room === room) return enter(client.member);
    if (room.members.size >= capacity) return error(client, 'That room is full.');
    leave(client.member);
    const base = playerName(request.name);
    const priorNames = new Set([...room.members.values()].map(member => member.name.toLowerCase()));
    let name = base;
    for (let suffix = 2; priorNames.has(name.toLowerCase()); suffix++) name = base.slice(0, 16) + ' #' + suffix;

    const member = {key:token(), name, outfit:racerOutfit(request.outfit), room, socket:client, expires:0,
      slot:null, ready:!room.private && room.phase==='lobby', controls:idle, lastInput:0, sequence:-1};
    client.member = member;
    room.members.set(member.key,member);
    sessions.set(member.key,member);
    if(arena){
      if(!room.run){
        room.round=randomBytes(10).toString('hex');
        room.phase='playing';room.debt=0;
        room.run=new Arena(room.round,[],e=>room.events.push(e));
      }
      let id=0;while(room.slots.has(id))id++;
      member.slot=id;room.slots.set(id,member);
      member.run=randomBytes(8).toString('hex');
      room.emptyUntil=0;
      room.run.join(id,name,request.wear);
      return enter(member);
    }
    if (!room.private && room.phase === 'lobby') {
      room.at ||= clock + queueMs;
      if (room.members.size >= capacity) room.at = Math.min(room.at, clock + 450);
    }
    enter(member);
  }

  function enter(member) {
    send(member.socket, {type:'joined', token:member.key, name:member.name});
    status(member.room);
    if (member.room.run && ['countdown','playing','results'].includes(member.room.phase)) sendRound(member);
    if (member.room.phase === 'results') sendResult(member);
  }

  function ready(member) {
    const room = member.room;
    if (!['lobby','results'].includes(room.phase)) return;
    member.ready = true;
    room.at ||= clock + queueMs;
    if (members(room).every(player => player.ready)) room.at = Math.min(room.at, clock + 400);
    status(room);
  }

  function startRound(room) {
    const entrants=members(room).filter(member => member.ready);
    if (!entrants.length) {
      room.at=0;
      for (const member of room.members.values()) member.ready=false;
      return status(room);
    }
    room.ticks=0;
    room.round = randomBytes(10).toString('hex');
    room.phase='countdown';
    room.at=clock + countdownMs;
    room.world.clear();
    room.dirty.clear();
    room.events.length=0;
    room.slots.clear();
    room.results=null;
    for (const member of room.members.values()) {
      member.slot=null;
      member.resetPending=false;
    }
    if (arena) {
      room.run=new Arena('arena/'+room.round,entrants.map(member=>member.name),event=>room.events.push(event));
      entrants.forEach((member,id)=>{
        member.slot=id;
        member.sequence=-1;
        member.controls=idle;
        member.lastInput=clock;
        room.slots.set(id,member);
      });
      for(const member of room.members.values())member.ready=false;
      status(room);
      for(const member of members(room))sendRound(member);
      return;
    }
    room.run = new Run('online/' + room.round, entrants[0].name, (event) => {
      const {ball,type,object,detail} = event;
      if (type !== 'powder') room.events.push({id:ball.id,type,object:type==='eat' || type==='dodge' || type==='recover'
        ? {name:object?.name} : object ? {kind:object.kind,id:object.id,x:object.x,z:object.z} : undefined,detail:typeof detail === 'string' ? detail : undefined});
    }, {mode:'online',objectChanged(object) {
      room.dirty.set(object.id,object);
      room.world.set(object.id,object);
    }});
    // Spread the human slots across the starting grid before filling it with bots.
    const order = [0,2,1,4,3,6,5,7,9,8,11,10,13,12,14,16,15,18,17,19];
    for (const ball of room.run.balls) {
      ball.x = [0,-12,12,-21,21,-30,30][ball.id % 7];
      ball.z = -Math.floor(ball.id / 7) * 6.7;
      ball.mass = 24;
      ball.lane = ball.x;
    }
    const usedNames = new Set(entrants.map(member => member.name.toLowerCase()));
    for (const ball of room.run.balls) if (usedNames.has(ball.name.toLowerCase())) ball.name += ' •';
    entrants.forEach((member,index) => {
      const slot = order[index];
      member.slot=slot;
      member.sequence=-1;
      member.controls=IDLE;
      member.lastInput=clock;
      room.slots.set(slot,member);
      room.run.balls[slot].name=member.name;
    });
    for (const member of room.members.values()) member.ready=false;
    status(room);
    for (const member of members(room)) sendRound(member);
  }

  function sendRound(member) {
    const room = member.room;
    const run = room.run;
    if(arena){
      send(member.socket,{type:'round',run:member.run,round:room.round,own:member.slot,phase:room.phase,timeLeft:Math.max(0,room.at-clock),
        players:run.riders.map(({name,human})=>({name,human})),tick:room.ticks,snap:run.snapshot(member.slot)});
      return;
    }
    send(member.socket,{type:'round',round:room.round, seed:run.seed, own:member.slot,
      players:run.balls.map(ball=>({name:ball.name,human:room.slots.has(ball.id),outfit:room.slots.get(ball.id)?.outfit})),
      phase:room.phase, timeLeft:Math.max(0,room.at-clock), world:[...room.world.values()].map(objectState),
      tick:room.ticks, snap:snap(room),
    });
  }

  function snap(room) {
    const run=room.run;
    if(arena)return run.snapshot();
    return {time:run.time,avalanche:run.avalanche, balls:run.balls.map(ballState)};
  }

  function finish(room) {
    room.phase='results';
    room.at=0;
    room.results=new Map();
    if(arena){
      room.leaders=room.run.podium();
      room.results=new Map(room.leaders.map(player=>[player.id,player]));
      status(room);
      snapshot(room);
      for(const member of members(room))sendResult(member);
      return;
    }
    for (const [slot] of room.slots) {
      const ball=room.run.balls[slot];
      room.results.set(slot,{...ballState(ball),score:room.run.score(ball),rank:room.run.rank(ball)});
    }
    const leaders=room.run.balls.map(ball=>({name:ball.name,human:room.slots.has(ball.id),rank:room.run.rank(ball),score:room.run.score(ball)}))
      .sort((a,b)=>a.rank-b.rank).slice(0,5);
    room.leaders=leaders;
    status(room);
    snapshot(room);
    for (const member of members(room)) sendResult(member);
  }

  function sendResult(member) {
    const {room,slot}=member;
    send(member.socket,{type:'result',round:room.round,result:room.results?.get(slot) ?? null, leaders:room.leaders});
  }

  function snapshot(room) {
    if(arena){
      for(const member of members(room)){
        const me=room.run.riders[member.slot];
        const full=room.ticks%12===0;
        const snap=room.run.snapshot(member.slot,true,full);
        if(!room.private&&scoreKey.length===32&&me.peak>(member.submitted||0)&&room.ticks%600===0){
          member.submitted=me.peak;
          send(member.socket,{type:'score',round:room.round,score:me.peak,encryptedScore:encodeRecord(me.peak)});
        }
        const events=room.events.filter(e=>e.id===member.slot||e.type!=='powder'&&Math.abs(e.x-me.x)<45&&Math.abs(e.y-me.y)<36);
        send(member.socket,{type:'snapshot',round:room.round,tick:room.ticks,...snap,events});
      }
      room.events=[];
      return;
    }
    const payload={type:'snapshot',round:room.round,tick:room.ticks,...snap(room),
      world:[...room.dirty.values()].map(objectState), events:room.events};
    sendRoom(room,payload);
    room.events=[];
    room.dirty.clear();
  }

  function tick() {
    const now=performance.now();
    const elapsed=Math.min(.15,(now-clock)/1000);
    clock=now;
    for(const [key,v] of results)if(clock>=v.until)results.delete(key);
    for (const room of rooms.values()) {
      for (const member of room.members.values()) if (member.expires && clock >= member.expires) leave(member);
      if (!room.members.size){
        if(arena&&clock>=room.emptyUntil)rooms.delete(room.code);
        continue
      }
      if (room.at && clock >= room.at) {
        if (room.phase==='lobby' || room.phase==='results') startRound(room);
        else if (room.phase==='countdown') {
          room.at=0;
          room.phase='playing';
          room.debt=0;
          status(room);
        }
      }
      if (room.phase!=='playing') continue;
      room.debt+=elapsed;
      while (room.debt+1e-8>=DT) {
        room.debt-=DT;
        room.ticks++;
        room.run.step(DT, ball => {
          const member=room.slots.get(ball.id);
          if(member){
            if(!member.socket||clock-member.lastInput>=900)return idle;
            const input=member.controls;
            if(arena&&(input.fire||input.dash||input.repair))member.controls={...input,fire:false,dash:false,repair:false};
            return input;
          }
          return null;
        });
        if(arena){
          for(const member of room.slots.values()){
            const p=room.run.riders[member.slot];
            if(p.defeat)finishPlayer(member,p.defeat)
          }
          if(!room.members.size)break;
          if(room.run.done){finish(room);break;}
          if(room.ticks%3===0)snapshot(room);
          continue;
        }
        const rolling=[...room.slots.keys()].filter(slot=>room.run.balls[slot].state==='rolling');
        if (!rolling.length || room.run.time>=205) {
          for (const slot of rolling) room.run.end(room.run.balls[slot],'buried');
          finish(room);
          break;
        }
        if (room.ticks%4===0) snapshot(room);
      }
    }
  }

  function message(client, raw, binary) {
    if (binary) return client.close(1003,'JSON only');
    if (clock - client.rateAt > 1000) {client.rateAt=clock; client.rate=0;}
    if (++client.rate > 80) return client.close(1008,'Rate limit');
    let request;
    try {request=JSON.parse(raw);} catch {return error(client,'Invalid request.');}
    if (!request || typeof request!=='object') return;
    if (request.type==='join') return join(client,request);
    const member=client.member;
    if (!member || member.socket!==client) return;
    if (request.type==='leave') {leave(member);client.member=null;return;}
    if(arena&&request.type==='retire'&&request.run===member.run)return finishPlayer(member,'Retired');
    if(arena&&(arenaPath==='/arena-v3'||request.run!==undefined)&&request.run!==member.run)return;
    if (request.type==='ready') return ready(member);
    if (request.type!=='input' || member.room.phase!=='playing' || member.slot===null || request.round!==member.room.round) return;
    if (!Number.isSafeInteger(request.sequence) || request.sequence<=member.sequence || (!arena&&!Number.isFinite(request.steer))) return;
    member.sequence=request.sequence;
    member.lastInput=clock;
    if(arena){
      const input=cleanInput(request);
      input.repair ||= !!member.controls.repair;
      input.fire ||= !!member.controls.fire;
      input.dash ||= !!member.controls.dash;
      member.controls=input;
    }else member.controls={steer:clamp(request.steer,-1,1),boost:request.boost===true};
  }

  server.on('upgrade',(request,socket,head)=>{
    if(request.url!==path)return;
    if (!originAllowed(request) || sockets.clients.size>=maxRooms*capacity+30) {
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      return;
    }
    sockets.handleUpgrade(request,socket,head,client=>sockets.emit('connection',client,request));
  });
  sockets.on('connection',client=>{
    client.alive=true;
    client.rateAt=clock;
    client.rate=0;
    const loginTimer=setTimeout(()=>{if (!client.member) client.close(1008,'Join timed out');},10000);
    loginTimer.unref();
    client.on('pong',()=>{client.alive=true;});
    client.on('error',()=>{});
    client.on('message',(raw,binary)=>message(client,raw,binary));
    client.on('close',()=>{
      clearTimeout(loginTimer);
      const member=client.member;
      if (!member || member.socket!==client) return;
      member.socket=null;
      member.controls=idle;
      member.expires=clock+RESUME_MS;
      status(member.room);
    });
  });
  const loop=setInterval(tick,1000/60);
  const heartbeat=setInterval(()=>{
    for (const client of sockets.clients) {
      if (!client.alive) client.terminate();
      else {client.alive=false;client.ping();}
    }
  },10000);
  loop.unref();
  heartbeat.unref();

  return {
    stats:()=>({rooms:rooms.size,connections:sockets.clients.size}),
    close() {
      clearInterval(loop);
      clearInterval(heartbeat);
      for (const client of sockets.clients) client.terminate();
      sockets.close();
    },
  };
}

