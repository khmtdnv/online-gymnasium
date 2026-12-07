export const phases = { before:'До начала', live:'Урок идёт', paused:'На паузе', ended:'Урок завершён' };
export const scenario = (cancelled = false) => ({ phase:cancelled ? 'ended' : 'before', online:true, hasMaterials:true, frame:0 });
export const nextPhase = { start:['before','live'], pause:['live','paused'], resume:['paused','live'], end:['live','ended'] };
export function reduceRoom(state, action) {
  const { type } = action;
  if (type === 'setup') return { ...scenario(action.cancelled), ...action.value };
  if (type === 'network') return { ...state, online:!state.online };
  if (!state.online) return state;
  if (type === 'frame') return { ...state, frame:Math.max(0, Math.min(action.limit - 1, action.index)) };
  if (type === 'end' && state.phase === 'paused') return { ...state, phase:'ended' };
  const transition = nextPhase[type];
  return transition?.[0] === state.phase ? { ...state, phase:transition[1] } : state;
}
export const PEN_BATCH_POINTS = 64;
export const PEN_MAX_BATCHES = 4096;
export const PEN_MAX_POINTS = 20000;
export const PEN_MAX_PENDING = 50;
const id = () => globalThis.crypto?.randomUUID?.() ?? 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, char => {
  const number = globalThis.crypto.getRandomValues(new Uint8Array(1))[0] % 16;
  return (char === 'x' ? number : (number & 3) | 8).toString(16);
});
export function normalizePoint(x, y, {left, top, width, height}) {
  const bounded = coordinate => Math.round(Math.max(0, Math.min(1, coordinate)) * 10000) / 10000;
  return {x:bounded((x-left)/Math.max(1,width)), y:bounded((y-top)/Math.max(1,height))};
}
export function penBatches(points, after = 0) {
  const stroke_id = id();
  return Array.from({length:Math.ceil(points.length / PEN_BATCH_POINTS)}, (_, index) => ({ batch_id:id(), stroke_id, sequence:after + index + 1, points:points.slice(index * PEN_BATCH_POINTS, (index + 1) * PEN_BATCH_POINTS), finished:(index + 1) * PEN_BATCH_POINTS >= points.length }));
}
export function recoverStrokes(batches) {
  const strokes = new Map(), committed = new Set();
  for (const batch of [...batches].sort((a,b) => a.sequence-b.sequence)) {
    if (committed.has(batch.batch_id)) continue;
    committed.add(batch.batch_id);
    if (!strokes.has(batch.stroke_id)) strokes.set(batch.stroke_id, []);
    strokes.get(batch.stroke_id).push(...batch.points);
  }
  return [...strokes];
}
export function acceptBatch(confirmed, batch) {
  const previous = confirmed.find(item => item.batch_id === batch.batch_id);
  if (previous) return previous.sequence===batch.sequence && previous.stroke_id===batch.stroke_id && previous.finished===batch.finished && JSON.stringify(previous.points)===JSON.stringify(batch.points) ? previous : null;
  if (batch.sequence !== (confirmed.at(-1)?.sequence || 0) + 1 || batch.points.length < 1 || batch.points.length > PEN_BATCH_POINTS || batch.points.some(({x,y})=>!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>1||y<0||y>1)) return null;
  return {...batch, id:batch.sequence};
}
const graphPoints = (center, baseline, scale) => Array.from({length:58}, (_,i) => {
  const x = (i-28.5) / 88;
  return {x:center+x, y:baseline - x*x*scale};
});
const line = (x1,y1,x2,y2) => [{x:x1,y:y1},{x:x2,y:y2}];
export const alternateTeacher = [line(.12,.55,.92,.55),line(.42,.14,.42,.90),graphPoints(.60,.72,4.2)];
export const exampleNotebook = [line(.12,.49,.87,.49),line(.49,.12,.49,.85),graphPoints(.49,.69,3.8)];
export const exampleTeacher = [line(.17,.61,.86,.61),line(.39,.17,.39,.87),graphPoints(.54,.77,4.7).filter(p => p.x > .15 && p.x < .87 && p.y > .14)];
export const examplePhysics = [line(.29,.64,.68,.64),line(.29,.64,.29,.45),line(.29,.45,.68,.45),line(.68,.45,.68,.64),line(.68,.545,.87,.545),line(.87,.545,.82,.51),line(.87,.545,.82,.58)];
export const seedPage = strokes => strokes.flatMap((points,index) => [{id:index+1,batch_id:`demo-batch-${index}`,sequence:index+1,stroke_id:`demo-stroke-${index}`,points,finished:true}]);
