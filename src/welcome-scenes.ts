/** The animated scenes of the welcome slides, drawn in the app's own colours. Each one loops. */
import { BODY } from './shoal';

type Frame = [number, { x?: number; y?: number; r?: number; s?: number; o?: number; d?: number; f?: string }];
type Scene = { svg: string; run: () => void };

const C={bg:'#1f1e22',panel:'#2b2a30',bar:'#19181c',text:'#f4f1f6',muted:'#b0abb8',tone:'#d99a78',on:'#26141a',teal:'#79b6a7',sky:'#82a8cb',lav:'#a695c9',sand:'#e9c58b',rose:'#d98fa8'};
const PAL=[['#e9c58b','#d98fa8'],['#79b6a7','#82a8cb'],['#a695c9','#d98fa8'],['#d9b88a','#7fa879'],['#d98c72','#6a4a7a'],['#9fd0e0','#79b6a7']];
let uid = 0, DUR = 10;
let rules: string[] = [];
const byId = (id: string) => document.getElementById('sc-' + id) as unknown as SVGGeometryElement;
// move/fade a group over the loop: frames are [percent,{x,y,r,s,o,d,f}]
function T(id: string, frames: Frame[]) {const name='k'+(uid++);let c='@keyframes '+name+'{';
 for(const [p,v] of frames){const tf=[];if(v.x!==undefined||v.y!==undefined)tf.push('translate('+(v.x||0)+'px,'+(v.y||0)+'px)');if(v.r!==undefined)tf.push('rotate('+v.r+'deg)');if(v.s!==undefined)tf.push('scale('+v.s+')');
  c+=p+'%{'+(tf.length?'transform:'+tf.join(' ')+';':'')+(v.o!==undefined?'opacity:'+v.o+';':'')+(v.d!==undefined?'stroke-dashoffset:'+v.d+';':'')+(v.f!==undefined?'filter:'+v.f+';':'')+'animation-timing-function:cubic-bezier(.45,0,.25,1)}'}
 rules.push(c+'}#sc-'+id+'{animation:'+name+' '+DUR+'s infinite;transform-box:fill-box;transform-origin:center}')}
// a cursor that follows a drawn path while it is being drawn
function follow(path: SVGGeometryElement, from: number, to: number, dx = 0, dy = 0, steps = 16): Frame[] {const L=path.getTotalLength(),out: Frame[]=[];for(let i=0;i<=steps;i++){const q=path.getPointAtLength(L*i/steps);out.push([from+(to-from)*i/steps,{x:q.x+dx,y:q.y+dy,o:1}])}return out}
let artN=0;
function art(i: number, w: number, h: number) {const k=artN++,p=PAL[i%PAL.length];
 return `<clipPath id="sc-ac${k}"><rect width="${w}" height="${h}" rx="9"/></clipPath><g clip-path="url(#sc-ac${k})"><rect width="${w}" height="${h}" fill="url(#sc-g${i%PAL.length})"/><circle cx="${w*.72}" cy="${h*.3}" r="${Math.min(w,h)*.11}" fill="#ffffff8c"/><path d="M0 ${h}L${w*.28} ${h*.55}L${w*.46} ${h*.78}L${w*.7} ${h*.46}L${w} ${h*.82}V${h}Z" fill="#00000038"/><path d="M0 ${h}L${w*.18} ${h*.74}L${w*.4} ${h}Z" fill="#00000026"/></g><rect width="${w}" height="${h}" rx="9" fill="none" stroke="#ffffff22"/>`}
const defs=()=>`<defs><pattern id="sc-dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="1.2" cy="1.2" r="1.1" fill="#ffffff14"/></pattern>${PAL.map((p: string[],i: number)=>`<linearGradient id="sc-g${i}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${p[0]}"/><stop offset="1" stop-color="${p[1]}"/></linearGradient>`).join('')}<filter id="sc-soft" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="6"/></filter></defs>`;
const CURSOR='<path d="M0 0L0 17L4.6 13L7.6 20.5L10.4 19.3L7.4 12H13.2Z" fill="#fff" stroke="#111" stroke-width="1.2" stroke-linejoin="round"/>';
const chrome=(extra = '')=>`<rect width="900" height="34" fill="${C.bar}"/><g transform="translate(14 17) scale(.17)" fill="${C.teal}"><path d="${BODY}"/></g>
 <rect x="44" y="8" width="54" height="19" rx="9.5" fill="#ffffff10"/><text x="71" y="21" font-size="10.5" fill="${C.text}" text-anchor="middle">Archivo</text>
 <rect x="232" y="8" width="52" height="19" rx="9.5" fill="${C.tone}33" stroke="${C.tone}" stroke-opacity=".6"/>${extra}
 <text x="258" y="21" font-size="10.5" fill="${C.text}" text-anchor="middle">Vector</text><text x="317" y="21" font-size="10.5" fill="${C.muted}" text-anchor="middle">Píxeles</text>
 <rect x="372" y="7" width="86" height="21" rx="10.5" fill="none" stroke="#ffffff55"/><text x="415" y="21" font-size="10.5" fill="${C.text}" text-anchor="middle">Canvas 1</text><text x="474" y="22" font-size="14" fill="${C.muted}" text-anchor="middle">+</text>`;
const tile=(id: string,i: number,_x: number,_y: number,label: string)=>`<g id="sc-${id}"><g>${art(i,150,100)}<text x="0" y="118" font-size="11" fill="${C.muted}">${label}</text></g></g>`;

const SCENES: (() => Scene)[]=[
// 1: images fall onto the canvas, one is dragged in, a pen draws, colours appear
()=>{DUR=11;
 const sq='M 92 192 C 140 118 192 222 252 150 S 340 112 402 192';
 const sw=[C.tone,C.sand,C.teal,C.sky,C.lav].map((c: string,k: number)=>`<g id="sc-sw${k}"><rect width="38" height="38" rx="9" fill="${c}"/></g>`).join('');
 return {svg:`<rect y="34" width="900" height="450" fill="${C.bg}"/><rect y="34" width="900" height="450" fill="url(#sc-dots)"/>${chrome()}
 <g id="sc-stage"><g id="sc-ca"><g>${art(0,210,140)}</g></g><g id="sc-cb"><g>${art(1,170,230)}</g></g><g id="sc-cc"><g>${art(2,250,150)}</g></g><g id="sc-cd"><g>${art(3,180,105)}</g></g>
 <path id="sc-sqq" d="${sq}" pathLength="1" fill="none" stroke="${C.tone}" stroke-width="5" stroke-linecap="round" stroke-dasharray="1" stroke-dashoffset="1" style="filter:drop-shadow(0 2px 3px #0008)"/>${sw}</g><g id="sc-cur">${CURSOR}</g>`,
 run() {
  T('stage',[[0,{o:0}],[3,{o:1}],[93,{o:1}],[98,{o:0}],[100,{o:0}]]);
  const fall=(id: string,x: number,y: number,a: number,b: number,rot: number)=>T(id,[[0,{x,y:-260,r:rot,o:0}],[a,{x,y:-260,r:rot,o:0}],[b,{x,y,r:0,o:1}],[100,{x,y,r:0,o:1}]]);
  fall('ca',70,64,5,13,-9);fall('cb',320,54,9,17,7);fall('cc',530,74,13,21,-6);
  T('cd',[[0,{x:735,y:300,o:0,s:.9}],[19,{x:735,y:300,o:0,s:.9}],[24,{x:735,y:300,o:1,s:1}],[28,{x:735,y:300,s:1}],[43,{x:210,y:215,s:1}],[46,{x:210,y:215,s:1.05}],[49,{x:210,y:215,s:1}],[100,{x:210,y:215,s:1}]]);
  const p=byId('sqq');T('sqq',[[0,{d:1}],[58,{d:1}],[74,{d:0}],[100,{d:0}]]);
  T('cur',[[0,{x:880,y:420,o:0}],[22,{x:880,y:420,o:0}],[26,{x:752,y:318,o:1}],[28,{x:752,y:318,o:1}],[43,{x:226,y:236,o:1}],[50,{x:226,y:236,o:1}],[54,{x:92,y:192,o:1}],...follow(p,56,74),[80,{x:420,y:300,o:1}],[84,{x:420,y:300,o:0}],[100,{x:420,y:300,o:0}]]);
  [0,1,2,3,4].forEach(k=>{const x=560+k*46,y=262,a=77+k*2.2;T('sw'+k,[[0,{x,y,s:0,o:0}],[a,{x,y,s:0,o:0}],[a+3,{x,y,s:1.18,o:1}],[a+5,{x,y,s:1,o:1}],[100,{x,y,s:1,o:1}]])})}}},
// 2: drag one thing on top of another to make a folder, then take it to a canvas
()=>{DUR=12;
 const rows=['Inicio','Todo','Canvas','Notas','Imágenes','Paletas'].map((t: string,i: number)=>`${i==1?`<rect x="10" y="${72+i*30}" width="130" height="24" rx="8" fill="#ffffff12"/>`:''}<circle cx="26" cy="${84+i*30}" r="4" fill="${[C.muted,C.tone,C.teal,C.sand,C.sky,C.lav][i]}"/><text x="40" y="${88+i*30}" font-size="11" fill="${i==1?C.text:C.muted}">${t}</text>`).join('');
 const folder=`<rect width="150" height="100" rx="12" fill="${C.panel}" stroke="#ffffff22"/><path d="M0 14a12 12 0 0 1 12-12h40l10 10h76a12 12 0 0 1 12 12" fill="#ffffff0d"/><g transform="translate(20 34)">${art(0,54,38)}</g><g transform="translate(74 42)">${art(1,54,38)}</g><circle cx="132" cy="18" r="11" fill="${C.tone}"/><text x="132" y="22" font-size="11" font-weight="700" fill="${C.on}" text-anchor="middle">2</text><text x="0" y="118" font-size="11" fill="${C.text}">Carpeta nueva</text>`;
 return {svg:`<rect y="34" width="900" height="450" fill="${C.bg}"/>${chrome()}<rect y="34" width="150" height="450" fill="#232227"/>${rows}
 <g id="sc-stage"><text x="190" y="72" font-size="12" font-weight="600" fill="${C.text}">Todo</text>
 ${tile('t3',2,550,90,'Paisaje')}
 <g id="sc-ct"><rect width="170" height="105" rx="12" fill="${C.panel}" stroke="#ffffff1c"/><rect x="1" y="1" width="168" height="103" rx="11" fill="url(#sc-dots)"/><text x="0" y="123" font-size="11" fill="${C.muted}">Canvas 1</text></g>
 <g id="sc-m1"><g>${art(4,56,38)}</g></g><g id="sc-m2"><g>${art(5,56,38)}</g></g>
 <rect id="sc-ring2" x="362" y="82" width="166" height="116" rx="14" fill="${C.tone}1a" stroke="${C.tone}" stroke-width="2" opacity="0"/><rect id="sc-ringc" x="182" y="207" width="186" height="121" rx="16" fill="${C.tone}1a" stroke="${C.tone}" stroke-width="2" opacity="0"/>
 ${tile('t2',1,370,90,'Referencia 2')}${tile('t1',0,190,90,'Referencia 1')}<g id="sc-fo"><g>${folder}</g></g></g><g id="sc-cur">${CURSOR}</g>`,
 run() {
  T('stage',[[0,{o:0}],[3,{o:1}],[93,{o:1}],[98,{o:0}],[100,{o:0}]]);
  T('t3',[[0,{x:550,y:90}],[100,{x:550,y:90}]]);
  T('t1',[[0,{x:190,y:90,o:1,s:1}],[16,{x:190,y:90,s:1}],[20,{x:190,y:90,s:1.06}],[33,{x:372,y:92,s:.9,o:1}],[40,{x:372,y:92,s:.55,o:0}],[100,{x:372,y:92,s:.55,o:0}]]);
  T('t2',[[0,{x:370,y:90,o:1,s:1}],[31,{x:370,y:90,s:1,o:1}],[35,{x:370,y:90,s:1.06}],[40,{x:370,y:90,s:.7,o:0}],[100,{x:370,y:90,s:.7,o:0}]]);
  T('ring2',[[0,{o:0}],[30,{o:0}],[33,{o:1}],[40,{o:0}],[100,{o:0}]]);
  T('fo',[[0,{x:370,y:90,o:0,s:.6}],[39,{x:370,y:90,o:0,s:.6}],[45,{x:370,y:90,o:1,s:1.1}],[48,{x:370,y:90,s:1}],[56,{x:370,y:90,s:1}],[60,{x:370,y:90,s:1.05}],[72,{x:200,y:226,s:.6,o:1}],[77,{x:205,y:232,s:.3,o:0}],[100,{x:205,y:232,s:.3,o:0}]]);
  T('ct',[[0,{x:190,y:215,s:1}],[77,{x:190,y:215,s:1}],[80,{x:190,y:215,s:1.06}],[84,{x:190,y:215,s:1}],[100,{x:190,y:215,s:1}]]);
  T('ringc',[[0,{o:0}],[68,{o:0}],[71,{o:1}],[78,{o:0}],[100,{o:0}]]);
  T('m1',[[0,{x:204,y:232,s:0,o:0}],[79,{x:204,y:232,s:0,o:0}],[83,{x:204,y:232,s:1.15,o:1}],[86,{x:204,y:232,s:1,o:1}],[100,{x:204,y:232,s:1,o:1}]]);
  T('m2',[[0,{x:270,y:250,s:0,o:0}],[81,{x:270,y:250,s:0,o:0}],[85,{x:270,y:250,s:1.15,o:1}],[88,{x:270,y:250,s:1,o:1}],[100,{x:270,y:250,s:1,o:1}]]);
  T('cur',[[0,{x:880,y:300,o:0}],[8,{x:880,y:300,o:0}],[14,{x:262,y:150,o:1}],[18,{x:262,y:150,o:1}],[33,{x:448,y:152,o:1}],[44,{x:448,y:152,o:1}],[56,{x:470,y:160,o:1}],[59,{x:448,y:150,o:1}],[72,{x:268,y:268,o:1}],[80,{x:268,y:268,o:1}],[86,{x:560,y:330,o:0}],[100,{x:560,y:330,o:0}]])}}},
// 3: layers: hide, lock, monochrome, group
()=>{DUR=13;
 const names=['Triángulo','Cuadro','Círculo'],cols=[C.teal,C.lav,C.tone];
 const row=(i: number)=>`<g transform="translate(600 ${88+i*58})"><rect width="270" height="50" rx="11" fill="#ffffff0d"/><rect id="sc-rh${i}" width="270" height="50" rx="11" fill="${C.tone}" opacity="0"/><rect x="12" y="11" width="28" height="28" rx="8" fill="${cols[i]}"/><text x="52" y="30" font-size="12" fill="${C.text}">${names[i]}</text>
  <g transform="translate(206 25)" fill="none" stroke="${C.text}" stroke-width="1.6" stroke-linecap="round"><path d="M-9 0Q0-8 9 0Q0 8-9 0Z"/><circle r="2.4" fill="${C.text}"/></g></g>`;
 return {svg:`<rect y="34" width="900" height="450" fill="${C.bg}"/><rect y="34" width="900" height="450" fill="url(#sc-dots)"/>${chrome()}
 <g id="sc-stage"><g id="sc-shc"><circle cx="190" cy="200" r="82" fill="${C.tone}"/></g><g id="sc-shs"><rect x="230" y="96" width="170" height="170" rx="24" fill="${C.lav}" opacity=".94"/></g><g id="sc-sht"><polygon points="410,112 508,290 312,290" fill="${C.teal}" opacity=".95"/></g>
 <rect x="586" y="50" width="298" height="268" rx="16" fill="${C.panel}" stroke="#ffffff16"/><text x="606" y="78" font-size="12" font-weight="650" fill="${C.text}">Capas</text>
 ${row(0)}${row(1)}${row(2)}
 <line id="sc-slash" x1="798" y1="167" x2="816" y2="181" stroke="${C.tone}" stroke-width="2.2" stroke-linecap="round" opacity="0"/>
 <g id="sc-lo" transform="translate(842 113)" fill="none" stroke="${C.muted}" stroke-width="1.6" stroke-linecap="round"><rect x="-6" y="-2" width="12" height="9" rx="2.5"/><path d="M-3-2V-6A3 3 0 0 1 3-6"/></g>
 <g id="sc-lc" transform="translate(842 113)" fill="none" stroke="${C.tone}" stroke-width="1.8" stroke-linecap="round" opacity="0"><rect x="-6" y="-2" width="12" height="9" rx="2.5" fill="${C.tone}55"/><path d="M-3-2V-4.5A3 3 0 0 1 3-4.5V-2"/></g>
 <rect x="748" y="215" width="40" height="20" rx="10" fill="#ffffff16"/><rect id="sc-chip" x="748" y="215" width="40" height="20" rx="10" fill="${C.tone}" opacity="0"/><text x="768" y="229" font-size="10.5" fill="${C.text}" text-anchor="middle">B/N</text>
 <path id="sc-grp" d="M 594 112 q-12 0 -12 12 v52 q0 12 12 12" pathLength="1" fill="none" stroke="${C.tone}" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="1" stroke-dashoffset="1"/>
 <g id="sc-gl"><rect width="58" height="22" rx="11" fill="${C.tone}"/><text x="29" y="15" font-size="11" font-weight="650" fill="${C.on}" text-anchor="middle">Grupo</text></g></g><g id="sc-cur">${CURSOR}</g>`,
 run() {
  T('stage',[[0,{o:0}],[3,{o:1}],[94,{o:1}],[98,{o:0}],[100,{o:0}]]);
  T('shs',[[0,{o:1,s:1,y:0}],[15,{o:1,s:1,y:0}],[19,{o:0,s:.92,y:0}],[33,{o:0,s:.92,y:0}],[37,{o:1,s:1,y:0}],[80,{o:1,s:1,y:0}],[83,{o:1,y:-12,s:1}],[86,{o:1,y:0,s:1}],[100,{o:1,y:0,s:1}]]);
  T('sht',[[0,{y:0}],[80,{y:0}],[83,{y:-12}],[86,{y:0}],[100,{y:0}]]);
  T('slash',[[0,{o:0}],[15,{o:0}],[17,{o:1}],[35,{o:1}],[37,{o:0}],[100,{o:0}]]);
  T('lo',[[0,{o:1}],[48,{o:1}],[50,{o:0}],[100,{o:0}]]);T('lc',[[0,{o:0}],[48,{o:0}],[50,{o:1}],[100,{o:1}]]);
  T('rh0',[[0,{o:0}],[48,{o:0}],[51,{o:.2}],[100,{o:.2}]]);
  T('chip',[[0,{o:0}],[64,{o:0}],[66,{o:1}],[100,{o:1}]]);
  T('shc',[[0,{f:'grayscale(0)'}],[64,{f:'grayscale(0)'}],[70,{f:'grayscale(1)'}],[100,{f:'grayscale(1)'}]]);
  T('grp',[[0,{d:1}],[76,{d:1}],[81,{d:0}],[100,{d:0}]]);
  T('gl',[[0,{x:520,y:62,s:0,o:0}],[78,{x:520,y:62,s:0,o:0}],[82,{x:520,y:62,s:1.15,o:1}],[85,{x:520,y:62,s:1,o:1}],[100,{x:520,y:62,s:1,o:1}]]);
  T('cur',[[0,{x:760,y:300,o:0}],[8,{x:760,y:300,o:0}],[12,{x:804,y:172,o:1}],[15,{x:804,y:172,s:1}],[16,{x:804,y:172,s:.8}],[17,{x:804,y:172,s:1}],[32,{x:804,y:172}],[35,{x:804,y:172,s:.8}],[36,{x:804,y:172,s:1}],[44,{x:844,y:118}],[48,{x:844,y:118,s:1}],[49,{x:844,y:118,s:.8}],[50,{x:844,y:118,s:1}],[60,{x:768,y:232}],[65,{x:768,y:232,s:1}],[66,{x:768,y:232,s:.8}],[67,{x:768,y:232,s:1}],[76,{x:640,y:112}],[82,{x:640,y:168}],[90,{x:640,y:168}],[94,{x:700,y:300,o:0}],[100,{x:700,y:300,o:0}]])}}},
// 4: vector strokes stay crisp when scaled, pixels paint soft
()=>{DUR=14;
 const w='M 120 232 C 190 100 260 330 340 200 S 470 110 540 214';
 const w2='M 150 168 C 230 100 330 232 430 140 S 540 130 560 168';
 const pillX=`<rect id="sc-hl" x="232" y="8" width="52" height="19" rx="9.5" fill="${C.tone}33" stroke="${C.tone}" stroke-opacity=".6"/>`;
 return {svg:`<rect y="34" width="900" height="450" fill="${C.bg}"/><rect y="34" width="900" height="450" fill="url(#sc-dots)"/>${chrome().replace(/<rect x="232"[^>]*\/>/,pillX).replace('fill="'+C.text+'" text-anchor="middle">Vector','fill="'+C.text+'" text-anchor="middle">Vector').replace('fill="'+C.muted+'" text-anchor="middle">Píxeles','fill="'+C.text+'" text-anchor="middle">Píxeles')}
 <g id="sc-stage"><g id="sc-vec"><path id="sc-wv" d="${w}" pathLength="1" fill="none" stroke="${C.tone}" stroke-width="6" stroke-linecap="round" stroke-dasharray="1" stroke-dashoffset="1"/>
  <g id="sc-sel" fill="none"><rect x="106" y="94" width="448" height="156" rx="3" stroke="${C.sky}" stroke-width="1.5" stroke-dasharray="5 4"/><g fill="#fff" stroke="${C.sky}"><rect x="101" y="89" width="10" height="10"/><rect x="549" y="89" width="10" height="10"/><rect x="101" y="245" width="10" height="10"/><rect x="549" y="245" width="10" height="10"/></g></g></g>
  <g id="sc-pix"><path id="sc-wp" d="${w2}" pathLength="1" fill="none" stroke="${C.teal}" stroke-width="30" stroke-linecap="round" stroke-dasharray="1" stroke-dashoffset="1" filter="url(#sc-soft)" opacity=".95"/><path id="sc-wp2" d="M 170 250 C 260 196 360 296 470 220" pathLength="1" fill="none" stroke="${C.sand}" stroke-width="20" stroke-linecap="round" stroke-dasharray="1" stroke-dashoffset="1" filter="url(#sc-soft)" opacity=".9"/></g>
  <g id="sc-lv"><rect width="140" height="26" rx="13" fill="${C.panel}" stroke="#ffffff1c"/><circle cx="16" cy="13" r="5" fill="${C.tone}"/><text x="30" y="17" font-size="11" fill="${C.text}">Capa de vector</text></g>
  <g id="sc-lp"><rect width="140" height="26" rx="13" fill="${C.panel}" stroke="#ffffff1c"/><circle cx="16" cy="13" r="5" fill="${C.teal}"/><text x="30" y="17" font-size="11" fill="${C.text}">Capa de píxeles</text></g></g><g id="sc-cur">${CURSOR}</g>`,
 run() {
  T('stage',[[0,{o:0}],[3,{o:1}],[94,{o:1}],[98,{o:0}],[100,{o:0}]]);
  const wv = byId('wv'), wp = byId('wp'), wp2 = byId('wp2');
  T('wv',[[0,{d:1}],[6,{d:1}],[22,{d:0}],[100,{d:0}]]);
  T('sel',[[0,{o:0}],[24,{o:0}],[27,{o:1}],[48,{o:1}],[52,{o:0}],[100,{o:0}]]);
  T('vec',[[0,{x:0,y:0,s:1,o:1}],[28,{x:0,y:0,s:1,o:1}],[40,{x:0,y:12,s:1.12,o:1}],[44,{x:0,y:12,s:1.12,o:1}],[52,{x:0,y:0,s:1,o:.5}],[100,{x:0,y:0,s:1,o:.5}]]);
  T('hl',[[0,{x:0}],[46,{x:0}],[51,{x:60}],[100,{x:60}]]);
  T('wp',[[0,{d:1}],[56,{d:1}],[72,{d:0}],[100,{d:0}]]);T('wp2',[[0,{d:1}],[72,{d:1}],[84,{d:0}],[100,{d:0}]]);
  T('lv',[[0,{x:700,y:84,o:0,s:.6}],[8,{x:700,y:84,o:0,s:.6}],[12,{x:700,y:84,o:1,s:1}],[100,{x:700,y:84,o:1,s:1}]]);
  T('lp',[[0,{x:700,y:120,o:0,s:.6}],[56,{x:700,y:120,o:0,s:.6}],[60,{x:700,y:120,o:1,s:1}],[100,{x:700,y:120,o:1,s:1}]]);
  T('cur',[[0,{x:700,y:330,o:0}],[3,{x:700,y:330,o:0}],[5,{x:120,y:232,o:1}],...follow(wv,6,22),[26,{x:540,y:214,o:1}],[44,{x:552,y:92,o:1}],[48,{x:552,y:92,o:1}],[52,{x:315,y:10,o:1}],[54,{x:300,y:12,o:1}],[56,{x:150,y:168,o:1}],...follow(wp,56,72),...follow(wp2,72,84,0,0,10),[88,{x:520,y:300,o:0}],[100,{x:520,y:300,o:0}]])}}}
];

/** Draws slide `i` into `svg`. The motion is CSS keyframes, so it costs nothing while the slide is not on screen. */
export function mountScene(svg: SVGElement, i: number, still = false) {
  rules = []; uid = 0; artN = 0;
  const a = SCENES[i]();
  svg.innerHTML = defs() + a.svg;
  a.run();
  const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
  // Without motion the scene holds one frame from the middle of its loop, where everything is in place.
  style.textContent = rules.join('') + (still ? '[id^="sc-"]{animation-play-state:paused!important;animation-delay:-6s!important}' : '');
  svg.append(style);
}

export const SCENE_COUNT = SCENES.length;
