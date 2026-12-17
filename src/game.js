export const RULESET = '2';
export const CHUNK = 120;
export const FINISH = 4440;
export const VILLAGE = 3600;
export const HALF_WIDTH = 40;
export const TIERS = ['Pebble', 'Snowball', 'Boulder', 'Giant', 'Colossus', 'Mountain'];
export const THRESHOLDS = [0, 50, 150, 400, 1000, 3000];
export const TARGETS = ['Snowmen', 'Pines', 'Chalets', 'Clock towers', 'Festival gates'];
export const ZONES = ['Powder Peak', 'Timber Falls', 'Crystal Glacier', 'Thunder Canyon', 'Summit Springs', 'Alpine City'];
export const MODES = {
  online: {label:'Online Race', description:'Match with real players in a 20-racer field.', distance:FINISH, rivals:19},
  classic: {label:'Classic', description:'A summit-to-village race against 19 rivals.', distance:FINISH, rivals:19},
  daily: {label:'Daily Mountain', description:'A shared course and a personal ghost.', distance:FINISH, rivals:19},
  endless: {label:'Endless Avalanche', description:'Stay ahead as the mountain keeps going.', distance:Infinity, rivals:7},
  derby: {label:'Destruction Derby', description:'90 seconds of street-smashing combos.', distance:Infinity, rivals:0},
};
export const MODIFIERS = [
  {id:'powder', name:'Fresh Powder', copy:'Snow pickups give 25% more mass.'},
  {id:'timber', name:'Timber Day', copy:'Domino chains reach farther.'},
  {id:'air', name:'Big Air', copy:'Ramps launch you higher.'},
];
export const TYPES = {
  snow:{radius:1.3, gain:8}, drift:{radius:2.2, gain:13}, bank:{radius:3.1, gain:22},
  bush:{radius:1.4, tier:0, gain:9, points:15},
  fence:{radius:1.65, tier:0, gain:5, points:12},
  snowman:{radius:1.65, tier:1, gain:19, points:30, chain:8.5, attachment:'shield'},
  hay:{radius:2.1, tier:1, gain:20, points:28, attachment:'cushion'},
  skis:{radius:1.4, tier:1, gain:9, points:22, attachment:'grip'},
  pine:{radius:2.25, tier:2, gain:24, points:52, chain:9, attachment:'reach'},
  rock:{radius:2.7, tier:2, gain:14, points:42},
  iceArch:{radius:3, tier:2, gain:29, points:66, chain:11},
  cannon:{radius:2.1, tier:2, gain:24, points:78, chain:13},
  cabin:{radius:3.8, tier:3, gain:51, points:118, attachment:'armor'},
  lift:{radius:3.25, tier:3, gain:38, points:102, attachment:'slam'},
  plow:{radius:3, tier:3, gain:39, points:105, attachment:'armor'},
  lodge:{radius:5.2, tier:4, gain:75, points:190},
  tower:{radius:4.3, tier:4, gain:76, points:210, chain:22},
  gate:{radius:5, tier:5, gain:100, points:265, chain:24},
  ice:{radius:6.5}, ramp:{radius:3.1}, crack:{radius:4}, wind:{radius:7},
  shortcut:{radius:3.7}, medal:{radius:1.1},
  rocket:{radius:1.6, label:'Rocket Snow', color:0xff784c, glyph:'↑', seconds:6},
  magnet:{radius:1.6, label:'Magnet', color:0xe989ef, glyph:'U', seconds:8},
  iron:{radius:1.6, label:'Iron Core', color:0xf8c864, glyph:'◆', seconds:5},
  frost:{radius:1.6, label:'Frost Burst', color:0x62e2ff, glyph:'✦', seconds:3},
  clone:{radius:1.6, label:'Snow Clone', color:0xe6eaff, glyph:'Ⅱ', seconds:6},
  spring:{radius:1.6, label:'Spring Core', color:0xb7ff82, glyph:'↟', seconds:8},
  glove:{radius:1.6, label:'Giant Glove', color:0xff9fb9, glyph:'✊', seconds:9},
  bomb:{radius:1.6, label:'Powder Bomb', color:0xffa969, glyph:'✹', seconds:0},
};

const POWERUPS = ['rocket','magnet','iron','frost','clone','spring','glove','bomb'];
const NAMES = ['Sir Flakes','Slush Puppy','Big Yeti','Frost Toast','Ice Debt','Piste Wizard','Snow Problem','Chilly Bean','Flake News','Lil Blizzard','Slope Nope','Snow B. Gone','Powder Puff','Crash Chalet','Driftwood','Brrrito','Pinecone CEO','Melt Gibson','Waffle Cone'];
export const PERSONALITIES = ['Bully','Hoarder','Daredevil','Drifter','Wrecker','Coward','Rival'];
export const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
export const tierOf = mass => mass >= 3000 ? 5 : mass >= 1000 ? 4 : mass >= 400 ? 3 : mass >= 150 ? 2 : mass >= 50 ? 1 : 0;
export const radiusOf = mass => Math.min(9.7, 1.1 + Math.sqrt(mass) * .193);
export const zoneOf = z => Math.max(0, z < VILLAGE ? Math.min(4, Math.floor((z + 120) / 720)) : 5);
export const height = (x, z) => -z * .245 + Math.sin(x * .075 + z * .021) * .64 + Math.sin(z * .026) * .84;
export const utcDay = () => new Date().toISOString().slice(0, 10);

export function random(seed) {
  let state = 2166136261;
  for (const char of String(seed)) state = Math.imul(state ^ char.charCodeAt(0), 16777619);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let n = Math.imul(state ^ state >>> 15, state | 1);
    n ^= n + Math.imul(n ^ n >>> 7, n | 61);
    return ((n ^ n >>> 14) >>> 0) / 4294967296;
  };
}

export const dailyModifier = day => MODIFIERS[Math.floor(random('modifier/' + day)() * MODIFIERS.length)];

const encounters = [
  [['fence','snowman','snowman','ramp','hay'], ['skis','fence','snowman','snowman','shortcut']],
  [['pine','pine','pine','pine','cabin'], ['pine','pine','cannon','pine','cabin']],
  [['ice','iceArch','ice','shortcut','bank'], ['ice','ramp','iceArch','bank','shortcut']],
  [['wind','ramp','crack','rock','shortcut'], ['rock','wind','ramp','bank','crack']],
  [['cannon','plow','lift','cabin','cabin'], ['cabin','lift','ramp','cannon','plow']],
  [['cabin','tower','lodge','cabin','gate'], ['cannon','cabin','lodge','tower','ramp']],
];

function populate(seed, index, zone, derby, online) {
  const rng = random(seed + '/' + index);
  const objects = [];
  const start = index * CHUNK;
  const put = (kind, x, z, direction = 1) => objects.push({
    id:index * 1000 + objects.length, kind, x, z:start + z, baseX:x, direction, variant:rng(), spin:rng() * 6.283,
  });
  if (index < 0) return objects;
  if (index === 0 && !derby) {
    [[5,'snow'],[13,'drift'],[23,'snow'],[33,'fence'],[41,'snowman'],[48,'fence'],[54,'fence'],[60,'hay'],
      [70,'bank'],[82,'ramp'],[103,'bank']].forEach(([z, kind]) => put(kind, 0, z));
    put('rocket', -13, 79);
    put('skis', 14, 64);
    if (online) for (const x of [-30,-21,-12,12,21,30]) {
      for (const z of [7,19,32,46,59,76,94]) put(z%2?'snow':'drift',x,z);
    }
    return objects;
  }

  // The powder trail always reaches both ends. Its outside line can be abandoned at any time.
  const side = rng() < .5 ? -1 : 1;
  const pattern = encounters[zone][rng() < .5 ? 0 : 1];
  for (let row = 0; row < 8; row++) {
    const z = 6 + row * 14;
    const curve = Math.sin(row / 7 * Math.PI) * side;
    put(row % 3 === 2 ? 'bank' : 'drift', -curve * 8, z);
    put(row % 2 ? 'snow' : 'drift', side * (18 + Math.sin(row) * 4), z + 4);
    put(row % 2 ? 'drift' : 'snow', -side * (20 + Math.cos(row) * 5), z + 5);
  }

  // Every section has a deliberately paced line of related set pieces.
  for (let i = 0; i < pattern.length; i++) {
    const x = side * (12 + Math.sin(i * .64) * 6);
    const z = 22 + i * (zone === 1 ? 7.2 : 13);
    put(pattern[i], x, z, side);
    if (zone === 1 && i < 4) put('pine', x + side * 6, z + 4, side);
    if (zone === 5 || derby) put(i % 2 && !derby ? 'lodge' : 'cabin', -side * (11 + i * 1.8), z + 3, -side);
  }
  const rivalObstacle = ['snowman','pine','ice','wind','hay','cabin'][zone];
  put(rivalObstacle, -side * 25, 36);
  put(zone === 2 || zone === 3 ? 'shortcut' : 'ramp', -side * 20, 76);
  // The middle route has lighter props so a missed fork still offers recovery and a combo.
  put(zone === 0 ? 'snowman' : 'fence', side * 4, 73);
  put(zone === 0 ? 'snowman' : 'hay', side * 7, 82);
  if (zone >= 1) put(zone === 2 ? 'iceArch' : zone >= 4 ? 'cannon' : 'pine', side * 7, 91);
  put(POWERUPS[(index + Math.floor(rng() * 4)) % POWERUPS.length], -side * 11, 54);
  put('medal', side * 29, 96);
  if (zone === 5 || derby) {
    put('cannon', 1, 72);
    put(derby ? 'hay' : 'tower', side * 11, 97);
  }
  return objects;
}

function makeBall(name, id, rng, derby) {
  const row = Math.floor((id - 1) / 6);
  return {name, id, x:id ? ((id - 1) % 6 - 2.5) * 11.5 : 0, z:id ? 9 - row * 9 : 0,
    mass:derby ? 210 : id ? 20 + rng() * 21 : 24, vx:0, speed:0, lift:0, jump:0, slow:0, ice:0, frozen:0,
    edge:0, hit:0, rocket:0, magnet:0, iron:0, clone:0, spring:0, glove:0, springCount:0, gloveHits:0,
    mayhem:0, mayhemCooldown:0, charge:0, combo:0, comboTime:0, maxCombo:0, drift:0, surge:0, trick:0, landing:0,
    points:0, crushed:0, trees:0, eaten:0, medals:0, jumps:0, slams:0, chains:0, boosted:false, bestTier:derby ? 2 : 0,
    attachments:[], escape:0, nearCooldown:0, recovered:false, minGap:Infinity, state:'rolling',
    personality:PERSONALITIES[(id - 1 + PERSONALITIES.length) % PERSONALITIES.length], lane:((id - 1) % 6 - 2.5) * 12,
  };
}

export class Run {
  constructor(seed, name, notify = () => {}, options = {}) {
    this.seed = seed;
    this.notify = notify;
    this.mode = options.mode || 'classic';
    this.config = MODES[this.mode];
    this.modifier = options.modifier;
    this.endless = this.mode === 'endless';
    this.derby = this.mode === 'derby';
    this.finish = this.config.distance;
    this.time = 0;
    this.avalanche = this.derby ? -10000 : -59;
    this.chunks = new Map();
    this.neighborhoods = new Map();
    this.reactions = [];
    this.objectChanged = options.objectChanged;
    const rng = random(seed + '/bots');
    this.player = makeBall(name, 0, rng, this.derby);
    this.balls = [this.player, ...NAMES.slice(0, this.config.rivals).map((bot, i) => makeBall(bot, i + 1, rng, false))];
  }

  zone(z) {
    if (this.derby) return 5;
    return zoneOf(this.endless ? Math.max(0, z) % FINISH : z);
  }

  chunk(index) {
    if (!this.chunks.has(index)) {
      const z = index * CHUNK;
      this.chunks.set(index, z >= this.finish ? [] : populate(this.seed, index, this.zone(z), this.derby, this.mode==='online'));
    }
    return this.chunks.get(index);
  }

  nearby(z) {
    const index = Math.floor(z / CHUNK);
    if (!this.neighborhoods.has(index)) this.neighborhoods.set(index, [...this.chunk(index - 1), ...this.chunk(index), ...this.chunk(index + 1)]);
    return this.neighborhoods.get(index);
  }

  step(dt, input) {
    const multiplayer = typeof input === 'function';
    if (!multiplayer && this.player.state !== 'rolling') return;
    this.time += dt;
    if (!this.derby && this.time > 4) {
      const surge = Math.sin(this.avalanche * .008) * 1.45;
      const phase = (this.avalanche + 20) % 720;
      const openingSurge = clamp((this.time-9)/4,0,1) * clamp((56-this.time)/15,0,1) * 6.1;
      this.avalanche += (24.4 + surge + openingSurge + (phase > 490 ? .95 : -.3) + Math.min(this.endless ? 14 : 7, this.time * (this.endless ? .043 : .027))) * dt;
      if (this.time - dt <= 12 && this.time > 12) this.emit(this.player, 'wake');
    }
    this.advanceReactions();
    for (const ball of this.balls) {
      if (ball.state !== 'rolling') continue;
      const objects = this.nearby(ball.z);
      const controls = multiplayer ? input(ball) ?? this.botInput(ball, objects) : ball.id ? this.botInput(ball, objects) : input;
      this.move(ball, controls, dt);
      if (ball.lift <= 1.2) this.touchObjects(ball, objects, dt);
      if (ball.z >= this.finish || (this.derby && this.time >= 90)) this.end(ball, 'finished');
      else if (!this.derby && ball.z - radiusOf(ball.mass) <= this.avalanche) this.end(ball, 'buried');
      if (this.time > 8) ball.minGap = Math.min(ball.minGap, ball.z - this.avalanche);
    }
    this.touchBalls();
    if (this.endless && Math.floor(this.time - dt) !== Math.floor(this.time)) {
      const keep = Math.floor(this.avalanche / CHUNK) - 3;
      for (const index of this.chunks.keys()) if (index < keep) this.chunks.delete(index);
      for (const index of this.neighborhoods.keys()) if (index < keep + 1) this.neighborhoods.delete(index);
    }
  }

  botInput(ball, objects, practice = false) {
    const tier = tierOf(ball.mass);
    let target = clamp(ball.lane + Math.sin(ball.id * 1.9 + ball.z * .014) * 6, -28, 28);
    let quality = 0;
    if (ball.id && ball.z < 111) {
      target = Math.abs(ball.lane) < 10 ? Math.sign(ball.lane) * 12 : ball.lane;
      return {steer:clamp((target - ball.x) / 7, -1, 1), boost:false};
    }
    for (const obj of objects) {
      const dz = obj.z - ball.z;
      const dx = obj.x - ball.x;
      if (obj.gone || dz < 2 || dz > 42 || Math.abs(dx) > 27) continue;
      const type = TYPES[obj.kind];
      const canCrush = type.tier !== undefined && type.tier <= tier + (ball.mayhem > 0 ? 1 : 0);
      let desire = type.tier === undefined ? (type.gain || (type.label ? 34 : 0)) : canCrush ? type.gain * 1.25 : 0;
      if (ball.personality === 'Daredevil' && obj.kind === 'ramp') desire = 83;
      if (ball.personality === 'Wrecker' && canCrush && type.chain) desire += 60;
      if (ball.personality === 'Drifter' && ['ice','shortcut'].includes(obj.kind)) desire = 38;
      if (ball.personality === 'Hoarder' && type.gain && type.tier === undefined) desire *= 1.6;
      const value = desire / (8 + Math.abs(dx) * 1.6 + dz);
      if (value > quality) { quality = value; target = obj.x; }
      if (dz < 15 && Math.abs(dx) < type.radius + radiusOf(ball.mass) * .6 &&
          (type.tier > tier + (ball.mayhem > 0 ? 1 : 0) || obj.kind === 'crack')) {
        const away = dx < 0 ? 1 : -1;
        target = clamp(ball.x + away * 10, -32, 32);
        break;
      }
    }
    if (!practice) for (const rival of this.balls) {
      const dz = rival.z - ball.z;
      const dx = rival.x - ball.x;
      if (rival === ball || rival.state !== 'rolling' || dz < -10 || dz > 15 || Math.abs(dx) > 12) continue;
      const cautious = ball.personality === 'Coward' ? 1.17 : 1.55;
      if (rival.mass > ball.mass * cautious) target = clamp(ball.x + (dx < 0 ? 11 : -11), -34, 34);
      else if (dz > 2 && ball.mass > rival.mass * 1.7 && ['Bully','Rival'].includes(ball.personality)) {
        target = rival.clone ? rival.x + (ball.id % 2 ? -1 : 1) * (radiusOf(rival.mass) + 2.2) : rival.x;
      }
    }
    return {steer:clamp((target - ball.x) / 5.5, -1, 1),
      boost:ball.mass > 34 && !this.derby && ball.z - this.avalanche < 25};
  }

  move(ball, input, dt) {
    for (const timer of ['rocket','magnet','iron','clone','spring','glove','slow','ice','frozen','edge','hit','mayhem','mayhemCooldown','surge','landing','escape','nearCooldown']) {
      ball[timer] = Math.max(0, ball[timer] - dt);
    }
    ball.attachments = ball.attachments.filter(part => part.until > this.time);
    ball.comboTime = Math.max(0, ball.comboTime - dt);
    if (!ball.comboTime) ball.combo = 0;
    const tier = tierOf(ball.mass);
    const airborne = ball.lift > 0;
    const steer = ball.frozen ? 0 : clamp(input.steer, -1, 1);
    const grip = ball.ice ? (this.has(ball, 'grip') ? .76 : .44) : airborne ? .68 : 1;
    if (Math.abs(steer) > .74 && !airborne) ball.drift = Math.min(1.04, ball.drift + dt);
    else if (Math.abs(steer) < .24 && ball.drift >= .62 && !airborne) {
      ball.surge = 1;
      ball.drift = 0;
      this.extendCombo(ball);
      this.emit(ball, 'drift');
    } else ball.drift = Math.max(0, ball.drift - dt * 1.4);
    if (airborne && input.boost) ball.trick = Math.min(1.4, ball.trick + dt);
    if (airborne && !input.boost && ball.trick >= .24 && ball.jump < 2) {
      ball.jump = Math.min(ball.jump, -19);
      ball.slamming = true;
    }
    const free = ball.rocket || ball.mayhem;
    const boost = Boolean(!ball.frozen && (free || (!airborne && input.boost && ball.mass > 14)));
    if (boost && !free) {
      ball.mass = Math.max(14, ball.mass - (4.5 + ball.mass * .018) * dt);
      ball.boosted = true;
    }
    ball.vx += (steer * (22 - tier * 1.22) - ball.vx) * Math.min(1, dt * 8.5 * grip);
    ball.x += ball.vx * dt;
    const desired = (24.8 + tier * .76 + (boost ? ball.mayhem && !ball.rocket ? 6.6 : 10.8 : 0) + (ball.surge ? 6 : 0) + (ball.ice ? 4 : 0)) *
      (ball.frozen ? .59 : ball.slow ? .68 : 1);
    ball.speed += (desired - ball.speed) * Math.min(1, dt * 4);
    ball.z += ball.speed * dt;
    ball.isBoosting = boost;
    if (Math.abs(ball.x) > HALF_WIDTH - 1 && !ball.edge) {
      ball.x = Math.sign(ball.x) * (HALF_WIDTH - 4);
      ball.vx *= -.5;
      this.cliff(ball);
    }
    ball.x = clamp(ball.x, -HALF_WIDTH + 1, HALF_WIDTH - 1);
    if (airborne) {
      ball.jump -= 22 * dt;
      ball.lift = Math.max(0, ball.lift + ball.jump * dt);
      if (!ball.lift) this.land(ball);
    }
  }

  extendCombo(ball) { if (ball.combo) ball.comboTime = Math.max(ball.comboTime, 1.25); }
  has(ball, effect) { return ball.attachments.some(part => part.effect === effect); }

  cliff(ball) {
    ball.mass = Math.max(14, ball.mass * (this.has(ball,'armor') ? .93 : .86));
    ball.edge = 1.2;
    ball.slow = this.has(ball,'cushion') ? .2 : .62;
    this.emit(ball, 'cliff');
  }

  leap(ball, strength) {
    ball.jump = strength + (this.modifier?.id === 'air' ? 3 : 0);
    ball.lift = .12;
    ball.trick = 0;
    ball.slamming = false;
    ball.jumps++;
    this.extendCombo(ball);
    this.emit(ball, 'jump');
  }

  land(ball) {
    ball.jump = 0;
    ball.landing = .28;
    const slam = ball.slamming;
    const trick = ball.trick >= .24;
    ball.trick = 0;
    ball.slamming = false;
    if (trick) ball.points += slam ? 140 : 55;
    if (slam) {
      ball.slams++;
      const radius = 6 + radiusOf(ball.mass) * .7 + (this.has(ball,'slam') ? 4 : 0);
      const limit = tierOf(ball.mass) + 1 + Number(ball.mayhem > 0);
      for (const obj of this.nearby(ball.z)) {
        if (!obj.gone && TYPES[obj.kind].tier <= limit && Math.hypot(obj.x - ball.x, obj.z - ball.z) < radius) this.crush(ball, obj, 'slam');
      }
      for (const rival of this.balls) {
        if (rival !== ball && rival.state === 'rolling' && Math.hypot(rival.x - ball.x, rival.z - ball.z) < radius) {
          rival.mass *= .85;
          rival.slow = .45;
        }
      }
    }
    this.extendCombo(ball);
    this.emit(ball, slam ? 'slam' : trick ? 'trick' : 'land');
    if (ball.spring && ball.springCount > 0) {
      ball.springCount--;
      this.leap(ball, 8.7);
    }
  }

  touchObjects(ball, objects, dt) {
    const tier = tierOf(ball.mass);
    for (const obj of objects) {
      if (obj.gone) continue;
      const type = TYPES[obj.kind];
      const isSnow = type.gain && type.tier === undefined;
      if (obj.kind === 'plow') obj.x = obj.baseX + Math.sin(this.time * 1.6 + obj.variant * 6) * 4.2;
      let dx = obj.x - ball.x;
      let dz = obj.z - ball.z;
      if (Math.abs(dz) > 22 || Math.abs(dx) > 24) continue;
      if ((ball.magnet || ball.mayhem) && isSnow && dx * dx + dz * dz < 200) {
        obj.netChunk ??= Math.floor(obj.z / CHUNK);
        const pull = Math.min(1, dt * 6.5);
        obj.x -= dx * pull;
        obj.z -= dz * pull;
        dx *= 1 - pull;
        dz *= 1 - pull;
        this.objectChanged?.(obj);
      }
      const wide = ball.mayhem ? 1.9 : ball.glove && ball.gloveHits ? 1.7 : this.has(ball,'reach') ? .9 : 0;
      const reach = type.radius + radiusOf(ball.mass) * (isSnow ? .94 : .68) + (type.tier !== undefined ? wide : 0);
      if (dx * dx + dz * dz > reach * reach) continue;
      if (isSnow) {
        this.consume(obj);
        this.grow(ball, type.gain * (this.modifier?.id === 'powder' ? 1.25 : 1), obj);
        this.emit(ball, 'snow', obj);
      } else if (type.tier !== undefined) {
        if (tier + Number(ball.mayhem > 0 || ball.iron > 0 || ball.landing > 0) >= type.tier) {
          this.crush(ball, obj, 'contact');
        } else if (!ball.hit) {
          ball.hit = .65;
          const shield = ball.attachments.findIndex(part => part.effect === 'shield');
          if (shield >= 0) ball.attachments.splice(shield, 1);
          else if (!ball.iron) {
            ball.slow = .48;
            ball.speed *= .73;
          }
          ball.vx += dx < 0 ? 5.5 : -5.5;
          this.emit(ball, 'bump', obj);
        }
      } else if (type.label) this.pickup(ball, obj, objects);
      else if (obj.kind === 'ice') ball.ice = .68;
      else if (obj.kind === 'wind') ball.x += obj.direction * 8 * dt;
      else if (obj.kind === 'ramp' && !ball.landing && !ball.lift && ball.z < obj.z + 1) this.leap(ball, 12.2);
      else if (obj.kind === 'crack' && !ball.edge && !ball.iron) this.cliff(ball);
      else if (obj.kind === 'shortcut' && !ball.lift && !ball.hit) {
        if (tier >= 3 && this.zone(obj.z) === 2) {
          ball.hit = .85;
          ball.slow = .37;
          this.emit(ball, 'tight', obj);
        } else {
          ball.surge = 1.65;
          ball.hit = 1.9;
          ball.points += 50;
          this.emit(ball, 'shortcut', obj);
        }
      } else if (obj.kind === 'medal') {
        this.consume(obj);
        ball.medals++;
        ball.points += 65;
        this.emit(ball, 'medal', obj);
      }
    }
  }

  pickup(ball, obj, objects) {
    this.consume(obj);
    const kind = obj.kind;
    if (kind === 'frost') {
      for (const rival of this.balls) {
        if (rival !== ball && rival.state === 'rolling' && Math.hypot(rival.x - ball.x, rival.z - ball.z) < 29) rival.frozen = 3;
      }
    } else if (kind === 'bomb') {
      for (const item of objects) {
        if (!item.gone && TYPES[item.kind].tier <= tierOf(ball.mass) + 1 && Math.hypot(item.x - ball.x, item.z - ball.z) <= 13) {
          this.crush(ball, item, 'chain');
        }
      }
      this.releasePowder(ball, obj);
    } else {
      ball[kind] = TYPES[kind].seconds;
      if (kind === 'spring') {
        ball.springCount = 2;
        this.leap(ball, 9.5);
      }
      if (kind === 'glove') ball.gloveHits = 3;
    }
    this.emit(ball, 'power', obj);
  }

  crush(ball, obj, source) {
    if (obj.gone) return;
    this.consume(obj);
    const type = TYPES[obj.kind];
    if (obj.kind === 'pine') ball.trees++;
    if (source === 'chain') ball.chains++;
    ball.crushed++;
    ball.combo++;
    ball.comboTime = 2.5;
    ball.maxCombo = Math.max(ball.maxCombo, ball.combo);
    const multiplier = ball.combo >= 20 ? 5 : ball.combo >= 12 ? 3 : ball.combo >= 6 ? 2 : ball.combo >= 3 ? 1.5 : 1;
    ball.points += Math.round(type.points * multiplier);
    this.grow(ball, type.gain, obj);
    if (type.attachment && source === 'contact') {
      ball.attachments = ball.attachments.filter(part => part.effect !== type.attachment).slice(-5);
      ball.attachments.push({effect:type.attachment, kind:obj.kind, until:this.time + 6});
    }
    if (ball.glove && ball.gloveHits && source === 'contact') ball.gloveHits--;
    if (!ball.mayhemCooldown) {
      ball.charge += source === 'chain' ? 11 : source === 'slam' ? 12 : 8;
      if (ball.charge >= 100) {
        ball.charge = 0;
        ball.mayhem = 7;
        ball.mayhemCooldown = 12;
        this.emit(ball, 'mayhem');
      }
    }
    this.emit(ball, 'crush', obj, source);
    if (type.chain) this.reactions.push({ball, obj, time:this.time + (obj.kind === 'tower' ? .24 : .16), radius:type.chain});
    if (['cannon','iceArch'].includes(obj.kind)) this.releasePowder(ball, obj);
  }

  releasePowder(ball, origin) {
    const index = Math.floor(origin.z / CHUNK);
    const chunk = this.chunk(index);
    const spawn = [];
    for (let i = 0; i < 4; i++) {
      const x = clamp(origin.x + (i - 1.5) * 2.8, -34, 34);
      const z = origin.z + 10 + i * 4;
      const obj = {id:'drop/' + origin.id + '/' + i, kind:'drift', x, z, variant:i / 4, spin:i, netChunk:index};
      chunk.push(obj);
      spawn.push(obj);
      this.objectChanged?.(obj);
    }
    for (const [index, neighborhood] of this.neighborhoods) {
      if (Math.abs(index - Math.floor(origin.z / CHUNK)) <= 1) neighborhood.push(...spawn);
    }
    this.emit(ball, 'powder', origin, spawn);
  }

  consume(object) {
    object.gone = true;
    this.objectChanged?.(object);
  }

  advanceReactions() {
    if (!this.reactions.length) return;
    const due = this.reactions.filter(item => item.time <= this.time);
    this.reactions = this.reactions.filter(item => item.time > this.time);
    for (const {ball, obj, radius} of due) {
      if (ball.state !== 'rolling') continue;
      const reach = radius * (this.modifier?.id === 'timber' ? 1.25 : 1);
      // A falling tree can take out soft props and other trees. Landmarks have heavier fragments.
      const maxTier = obj.kind === 'tower' || obj.kind === 'gate' ? 4 : TYPES[obj.kind].tier;
      let targets = 0;
      for (const other of this.nearby(obj.z)) {
        if (other.gone || !(TYPES[other.kind].tier <= maxTier) || other.z < obj.z - 5) continue;
        if (Math.hypot(other.x - obj.x, other.z - obj.z) > reach) continue;
        this.crush(ball, other, 'chain');
        if (++targets >= 5) break;
      }
    }
  }

  touchBalls() {
    for (let i = 0; i < this.balls.length; i++) {
      const a = this.balls[i];
      for (let j = i + 1; j < this.balls.length; j++) {
        const b = this.balls[j];
        if (a.state !== 'rolling' || b.state !== 'rolling' || Math.abs(a.lift - b.lift) > 2.2) continue;
        const dx = a.x - b.x;
        const dz = a.z - b.z;
        const reach = (radiusOf(a.mass) + radiusOf(b.mass)) * .81;
        if (Math.abs(dz) > reach + 3 || Math.abs(dx) > reach + 3) continue;
        const distance = Math.hypot(dx, dz);
        const [large, small] = a.mass >= b.mass ? [a,b] : [b,a];
        const threat = large.mass > small.mass * 1.53 && !large.frozen;
        if (distance > reach) {
          if (threat && distance < reach + 1.4 && !small.nearCooldown && this.time > 12) {
            small.nearCooldown = 4;
            small.surge = .72;
            small.points += 40;
            this.extendCombo(small);
            this.emit(small, 'dodge', large);
          }
          continue;
        }
        if (threat && this.time > (small.id ? 12 : 19) && !small.iron && !small.escape && !small.mayhem) {
          if (!small.recovered || small.clone) {
            small.recovered = true;
            small.escape = 4;
            small.surge = 1.55;
            small.mass = Math.max(14, small.mass * .76);
            small.x = clamp(small.x + (small.x > large.x ? 4 : -4), -37, 37);
            small.clone = 0;
            this.emit(small, 'recover', large);
          } else {
            this.end(small, 'absorbed');
            large.eaten++;
            large.points += 130;
            this.grow(large, small.mass * .3);
            this.extendCombo(large);
            this.emit(large, 'eat', small);
          }
        } else {
          const push = (dx >= 0 ? 1 : -1) * .4;
          a.x += push;
          b.x -= push;
        }
      }
    }
  }

  grow(ball, amount, object) {
    const growth = this.derby ? 1 : this.zone(ball.z) === 0 ? .77 : ball.mass > 1200 ? .57 : .88;
    ball.mass += amount * growth;
    const tier = tierOf(ball.mass);
    if (tier > ball.bestTier) {
      ball.bestTier = tier;
      this.emit(ball, 'tier', object);
    }
  }

  emit(ball, type, object, detail) { this.notify({ball, type, object, detail}); }
  end(ball, state) { ball.state = state; this.emit(ball, state); }
  score(ball) { return Math.max(0, Math.floor(ball.mass + ball.points + ball.z * .15 + (ball.state === 'finished' ? 500 : 0))); }
  rank(player = this.player) {
    const group = ball => ball.state === 'finished' ? 2 : ball.state === 'rolling' ? 1 : 0;
    const compare = ball => group(ball)-group(player) || ball.mass-player.mass || ball.points-player.points || player.id-ball.id;
    return 1 + this.balls.filter(ball => compare(ball)>0).length;
  }
}
