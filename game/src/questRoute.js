// The night's work: five lantern deliveries that force a full crossing of the vale —
// harbor to market, up to the mill, east to the lake, over the bridge to the
// watchtower, and finally the climb to the Ember Shrine before the timer dies.
export const DELIVERIES = [
  { to:'market', parcel:'a crate of festival lanterns', reward:150, say:'Mabel waves from her stall. “Just in time!”' },
  { to:'mill',   parcel:'a sack of glowing flour',     reward:200, say:'Wren dusts off her hands. “The wheel approves.”' },
  { to:'lake',   parcel:'a jar of borrowed moonlight', reward:250, say:'Sable opens the jar. The lake sparkles back.' },
  { to:'tower',  parcel:'the watchtower signal lens',  reward:300, say:'Ivo fits the lens. A beam sweeps the vale.' },
  { to:'shrine', parcel:'the First Lantern itself',    reward:500, say:'You set the First Lantern in its cradle. Dawn breaks early.' },
];
export const SHIFT_SECONDS = 300; // five minutes before full dark

export function questState(stage) {
  if (stage >= DELIVERIES.length) return { done:true, text:'All lanterns delivered. The vale glows.' };
  const d = DELIVERIES[stage];
  return { done:false, delivery:d, text:`Deliver ${d.parcel} → ${d.to === 'shrine' ? 'Ember Shrine' : ''}` };
}
export function distanceLabel(px, py, target) {
  const m = Math.round(Math.hypot(target.x - px, target.y - py) / 10);
  return `${m} m`;
}
export function compassWord(px, py, target) {
  const a = Math.atan2(target.y - py, target.x - px) * 180 / Math.PI;
  const dirs = ['east','south-east','south','south-west','west','north-west','north','north-east'];
  return dirs[Math.round(((a + 360) % 360) / 45) % 8];
}
