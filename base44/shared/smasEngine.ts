import { completeCouncilRound } from './councilRotation.ts';
export { selectLineup, shouldRotate, rotateCouncil } from './councilRotation.ts';
export const SMAS_CONFIG = { gates: { ship: 0.87, caveats: 0.58 }, dopa_drop: 0.15, stagnation_eps: 0.03, rotate_default_n: 3, qs_std_penalty: 0.10, gc_weights: { QS: 0.34, SMRCE: 0.22, ARS: 0.22, CA: 0.12, TBI: 0.10 }, t_weights: { a: 0.30, m: 0.40, w: 0.30 }, locked: ['DODITZ_AI'], atypical: ['PUNK_FACE','ATYP_COMPOSER','CRIT_LYRIC','BOUNDARY_PUSH','GAUNTLET'], modules_disabled: ['BRONAS','QRONAS','D2'] };
const clamp = (v,lo=0,hi=1) => Math.min(hi,Math.max(lo,v));
const num = (v,fallback) => typeof v === 'number' && Number.isFinite(v) ? v : fallback;
const last = arr => Array.isArray(arr) && arr.length ? arr[arr.length-1] : null;
export function defaultState() {
  return { mode:'ROUND_TABLE', tier:'MINI', T:0.5, pass_type:'foundation', round_index:0, max_passes:2, messages_since_rotate:0, missing_footer_streak:0, locked:['DODITZ_AI'], lineup:[], bench:[], recently_benched:[], gc_history:[], ars_history:[], smrce_history:[], tension_last:null, last_pass:null, foundation_done:false, challenge_done:false, force_rotate:null, next_action:'continue', rotation_log:[], minority_archive:[], swap_log:[], last_telemetry:null, seat_tenure:{}, service_rounds:{}, last_benched_round:{} };
}
export function scoreComplexity(state,text='') {
  const t=String(text); let A=0.3, M=0.5, W=0.35;
  if(t.length<80) A+=0.3;
  if(/\?/.test(t)) A+=0.15;
  if(/(maybe|not sure|pas s[uû]r|sais pas|peut-?[eê]tre|quelque chose)/i.test(t)) A+=0.2;
  if(/(vs|versus|d[ée]bat|debate|challenge|argue|tension|compare)/i.test(t)) M+=0.35;
  if(/(odd meter|7\/8|5\/4|9\/8|orchestral|symphon|album|concept|suite|movement|epic|through.?composed)/i.test(t)) W=0.85;
  const T=clamp(0.30*clamp(A)+0.40*clamp(M)+0.30*clamp(W));
  let tier=T<0.40?'SOLO':T<0.70?'MINI':T<0.90?'FULL':'DEEP';
  const gc=last(state.gc_history);
  if((/(deep dive|go deep|orchestral|odd meter|7\/8|5\/4|album canon)/i.test(t)||(gc!=null&&gc<0.58))&&['SOLO','MINI'].includes(tier)) tier='FULL';
  if(/\bdeep\b/i.test(t)&&tier==='FULL') tier='DEEP';
  state.T=Math.round(T*100)/100; state.tier=tier; state.max_passes={SOLO:1,MINI:2,FULL:3,DEEP:5}[tier];
}
export function pickPass(state,userText='') {
  const t=String(userText).toLowerCase(); let pass;
  if(/force[_ ]?converge|donne.?moi le prompt|give me the prompt|\bship\b/.test(t)) pass='converge';
  else if(/rechallenge/.test(t)) pass='rechallenge';
  else if(!state.foundation_done) pass='foundation';
  else if(!state.challenge_done) pass='challenge';
  else pass=state.last_pass==='converge'&&last(state.gc_history)!=null&&last(state.gc_history)<0.58?'rechallenge':'converge';
  state.pass_type=pass; return pass;
}
export function buildStatusHeader(state) {
  const tel=state.last_telemetry || {};
  return `[STATE: ROUND_TABLE_ACTIVE\n | PASS: ${state.pass_type}\n | ROUND_INDEX: ${state.round_index || 0}\n | TIER: ${state.tier} T=${state.T}\n | GC: ${tel.GC_ts ?? 'n/a'}\n | LINEUP_LOCKED: DODITZ_AI\n | LINEUP: ${(state.lineup||[]).join(',')}\n | COMPLETED_REPLY_CADENCE: 3\n | ROTATION_THIS_TURN: ${JSON.stringify(state.rotation_this_turn||[])}\n | ROTATION_BLOCKED: ${state.rotation_blocked || 'none'}\n | NEXT: ${state.next_action || 'continue'}\n | EXCLUSION_LAW: third_code_block_titled_exclusions_comma_separated_no_hyphens\n]`;
}
export function buildPassScript(pass) {
  return ({ foundation:'STRUCTURE and FEEL each state CLAIM / EVIDENCE / ASSUMPTIONS / OPEN_Q independently. GATE states success criteria.', challenge:'Each side challenges a concrete decision variable: bpm, meter, form, hook, lyric_claim, instrument_set or vocal_anchor. Every critique supplies an improvement. Report tension honestly. Active members perform instrument-swap checks without impersonating absent engines.', converge:'DODITZ_AI states one decision_principle selecting a winning axis, not an average. State accepted/rejected choices and preserve one rejected-gold minority idea. Active members propose the quality vector; these are estimates, not measurements.', rechallenge:'Attack the last failure_point only, preserving approved material. The most recently rotated-in member leads; DODITZ_AI moderates.' })[pass] || 'Begin independent positions.';
}
export const TELEMETRY_CONTRACT = `The runtime header is authoritative for pass, completed round count, tier and lineup. Speak only as assigned IDs; DODITZ_AI always moderates. Do not invent swaps: announce only ROTATION_THIS_TURN. Unseated engines have no speaking turn; active members perform their checks. Never close this continuous table unless the operator asks. Generate Suno blocks only on explicit request. Each critique must deliver a concrete improvement. Show concise decision rationales, not private reasoning. End every reply with this footer; all evaluative numbers are model estimates which the runtime weights, not measured agreement:
[[HAF_TELEMETRY]]
pass_type: <foundation|challenge|converge|rechallenge>
round_index: <runtime round_index>
tier: <runtime tier>
T: <runtime T>
lineup: <runtime ids comma separated>
tension: <true|false>
cov: <0-1>
echo_rate: <0-1>
fake_agreement: <true|false>
agents: semantic=<0-1> musical_coherence=<0-1> joual_authenticity=<0-1> uniqueness=<0-1> safety=<0|1>
QS: <0-1>
SMRCE: <0-1>
ARS: <0-1>
CA: <0-1>
TBI: <0-1>
H: <0-1>
H_fit: <0-1>
GC: <0-1>
delta_gc: <-1 to 1>
decision_principle: <one sentence or n/a>
failure_point: <SYSTEM_ID:VARIABLE_ID:CONSTRAINT_STATE or n/a>
minority: <rejected gold or n/a>
swaps: <instrument->instrument;... or none>
next_action: <continue|rotate|converge|rechallenge|ship|ship_caveats|halt>
[[/HAF_TELEMETRY]]`;
export function parseTelemetry(text) {
  const m=String(text||'').replace(/<think>[\s\S]*?(?:<\/think>|$)/g,'').match(/\[\[HAF_TELEMETRY\]\]([\s\S]*?)\[\[\/HAF_TELEMETRY\]\]/);
  if(!m) return null;
  const tel={};
  m[1].split('\n').forEach(line=>{
    const idx=line.indexOf(':'); if(idx<0) return;
    const key=line.slice(0,idx).trim(); let val=line.slice(idx+1).trim(); if(!key) return;
    if(key==='agents') { tel.agents={}; for(const am of val.matchAll(/([a-z_]+)=([\d.]+)/g)) tel.agents[am[1]]=parseFloat(am[2]); return; }
    if(key==='lineup') { tel.lineup=val.split(',').map(s=>s.trim()).filter(Boolean); return; }
    val=val.replace(/^"|"$/g,''); tel[key]=val==='true'?true:val==='false'?false:/^-?\d+(\.\d+)?$/.test(val)?parseFloat(val):val;
  }); return tel;
}
export function recomputeGC(tel,state,personaTeams={}) {
  const agents=tel.agents||{}, vec=['semantic','musical_coherence','joual_authenticity','uniqueness','safety'].map(k=>num(agents[k],null)).filter(v=>v!=null);
  const halted=num(agents.safety,1)===0; let qs;
  if(vec.length>=3) {
    const sorted=[...vec].sort((a,b)=>a-b), med=sorted.length%2?sorted[(sorted.length-1)/2]:(sorted[sorted.length/2-1]+sorted[sorted.length/2])/2;
    const mean=vec.reduce((a,b)=>a+b,0)/vec.length, std=Math.sqrt(vec.reduce((a,b)=>a+(b-mean)**2,0)/vec.length);
    qs=clamp(med-0.10*std);
  } else qs=num(tel.QS,0.5);
  let tbi=num(tel.TBI,0.5);
  // Assigned seats, never the model's claimed lineup, determine team balance.
  const ids=state.lineup?.length?state.lineup:(tel.lineup||[]);
  if(ids.length&&Object.keys(personaTeams).length) {
    const counts={STRUCTURE:0,FEEL:0,GATE:0}; ids.forEach(id=>counts[personaTeams[id]||'GATE']++);
    const n=ids.length, ideal=n/3;
    tbi=clamp(1-Object.values(counts).reduce((s,v)=>s+Math.abs(v-ideal),0)/(2*n));
    if(['FULL','DEEP'].includes(state.tier)&&(!counts.STRUCTURE||!counts.FEEL)) tbi=0;
  }
  const w=SMAS_CONFIG.gc_weights, core=w.QS*qs+w.SMRCE*num(tel.SMRCE,0.5)+w.ARS*num(tel.ARS,0.5)+w.CA*num(tel.CA,0.5)+w.TBI*tbi;
  const cov=num(tel.cov,null), fake=tel.fake_agreement===true||(tel.pass_type==='challenge'&&tel.tension===false)||(tel.pass_type==='challenge'&&cov!=null&&cov<0.20);
  const P_dopa=fake?0.15:0, P_echo=0.08*num(tel.echo_rate,0), g=state.gc_history||[];
  let P_stagn=g.length>=2&&Math.abs(core-g.at(-1))<0.03&&Math.abs(g.at(-1)-g.at(-2))<0.03?0.10:0;
  if((state.missing_footer_streak||0)>0) P_stagn=Math.max(P_stagn,0.10);
  const gc=halted?0:clamp(core-P_dopa-P_echo-P_stagn);
  const next_action=halted?'halt':tel.pass_type==='converge'?(gc>=0.87?'ship':gc>=0.58?'ship_caveats':'rechallenge'):(fake||P_stagn>0?'rotate':'continue');
  let fp=typeof tel.failure_point==='string'?tel.failure_point:'';
  if(fp&&fp!=='n/a'&&fp.split(':').length!==3) fp='RECONVERGE:GENERAL:AUTO_REPAIR';
  tel.failure_point=fp||'n/a';
  return {gc:Math.round(gc*1000)/1000,qs:Math.round(qs*1000)/1000,halted,next_action,penalties:{P_dopa,P_echo,P_stagn}};
}
export function applyTelemetry(state,tel,computed) {
  completeCouncilRound(state);
  state.missing_footer_streak=0;
  const gc=computed.gc;
  state.gc_history=[...(state.gc_history||[]),gc].slice(-20);
  if(typeof tel.ARS==='number') state.ars_history=[...(state.ars_history||[]),tel.ARS].slice(-20);
  if(typeof tel.SMRCE==='number') state.smrce_history=[...(state.smrce_history||[]),tel.SMRCE].slice(-20);
  state.tension_last=tel.tension===true; state.last_pass=tel.pass_type||state.pass_type;
  if(tel.pass_type==='foundation') state.foundation_done=true;
  if(['challenge','rechallenge'].includes(tel.pass_type)) state.challenge_done=true;
  if(tel.pass_type==='converge'&&gc>=0.58) state.challenge_done=false;
  if(tel.minority&&tel.minority!=='n/a') state.minority_archive=[...(state.minority_archive||[]),tel.minority].slice(-30);
  if(tel.swaps&&tel.swaps!=='none') state.swap_log=[...(state.swap_log||[]),{at:state.round_index,swaps:tel.swaps}].slice(-30);
  state.force_rotate=null;
  if(computed.penalties.P_dopa>0) state.force_rotate='R3_fake_agreement';
  if(tel.pass_type==='converge'&&gc<0.58) state.force_rotate='R6_low_gc';
  state.next_action=computed.next_action;
  state.last_telemetry={...tel,GC_ts:gc,QS_ts:computed.qs,penalties:computed.penalties,next_action_ts:computed.next_action};
}