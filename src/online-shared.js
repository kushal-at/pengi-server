export const ONLINE_PROTOCOL = 1;
const allowed = {
  skin:['snow','pumpkin','cat','planet','disco','bowling','penguin','lava','melon'],
  hat:['none','beanie','helmet'],
  goggles:['amber','rose','mint'],
  scarf:['red','teal','plum','gold'],
};
export const roomCode = value => typeof value === 'string' && /^[A-F0-9]{8}$/i.test(value.trim()) ? value.trim().toUpperCase() : '';
export function playerName(value) {
  if (typeof value !== 'string') return 'Powder Rookie';
  return value.normalize('NFKC').replace(/[^\p{L}\p{N} ._!-]/gu,'').trim().slice(0,20) || 'Powder Rookie';
}
export function racerOutfit(value) {
  return Object.fromEntries(Object.entries(allowed).map(([key, choices])=>[key,choices.includes(value?.[key]) ? value[key] : choices[0]]));
}

