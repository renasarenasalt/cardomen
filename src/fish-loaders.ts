/** One fish of the shoal, drawn three ways: for Lite, for the custom mode and for the maximum one. */

export type Fish = { el: HTMLCanvasElement; stop: () => void };

// The fish of the logo, split so the tail can wag on its own. Head at +x.
const BODY = 'M-44-6C-34-11-26-15-16-17L-12-27C-2-27 6-23 12-19C38-18 56-10 67 0C54 12 32 19 8 19L-6 29L-13 18C-27 16-36 11-44 6Z';
const TAIL = 'M-44-6L-73-21C-66-11-63-5-63 0C-63 5-66 11-73 21L-44 6Z';
const body = new Path2D(BODY), tail = new Path2D(TAIL);
const TAU = Math.PI * 2;

/** Runs `draw(seconds)` at `fps` (or every frame when 0) until stopped; stops by itself when the canvas leaves the page. */
function run(canvas: HTMLCanvasElement, fps: number, draw: (t: number) => void): () => void {
  let on = true, last = 0, id = 0;
  const start = performance.now();
  const frame = (now: number) => {
    if (!on) return;
    if (!canvas.isConnected && now - start > 500) { on = false; return; }
    if (!fps || now - last >= 1000 / fps - 1) { last = now; draw((now - start) / 1000); }
    id = requestAnimationFrame(frame);
  };
  draw(0);
  id = requestAnimationFrame(frame);
  return () => { on = false; cancelAnimationFrame(id); };
}

// ---------------------------------------------------------------- Lite: black and white pixels, hopping with no water

/** A fish with no water, flailing like a Magikarp on dry land: small quick hops, one big flip every fourth. Twelve frames a second. */
export function fishLite(): Fish {
  const GW = 64, GH = 40;
  const el = document.createElement('canvas');
  el.width = GW; el.height = GH;
  el.className = 'fish-pixel';
  el.style.cssText = 'width:256px;height:160px;image-rendering:pixelated';
  const g = el.getContext('2d')!;
  const mask = document.createElement('canvas');
  mask.width = GW; mask.height = GH;
  const m = mask.getContext('2d', { willReadFrequently: true })!;
  const HOPS = [{ d: .36, h: 9 }, { d: .36, h: 11 }, { d: .34, h: 8 }, { d: .62, h: 19 }]; // three small, one big
  const CYCLE = HOPS.reduce((n, hop) => n + hop.d, 0);

  const pose = (t: number) => {
    const turn = Math.floor(t / CYCLE);
    let c = t - turn * CYCLE, i = 0;
    while (c >= HOPS[i].d) c -= HOPS[i++].d;
    const hop = HOPS[i], u = c / hop.d;
    const n = turn * HOPS.length + i, dir = n % 2 ? -1 : 1; // it swings one way, then the other
    const big = hop.h > 15;
    return {
      x: 32 + dir * (u - .5) * (big ? 14 : 8),
      y: 30 - hop.h * 4 * u * (1 - u),
      a: dir * (big ? (u - .5) * 5.4 : (u - .5) * 1.25 + .1),
      face: dir,
      flap: Math.sin(t * 46) * .75,
      s: .27,
    };
  };

  const draw = (t: number) => {
    const p = pose(Math.floor(t * 12) / 12);
    m.clearRect(0, 0, GW, GH);
    m.fillStyle = '#fff';
    m.save();
    m.translate(p.x, p.y); m.rotate(p.a); m.scale(p.face * p.s, p.s);
    m.fill(body);
    m.save(); m.translate(-44, 0); m.rotate(p.flap); m.translate(44, 0); m.fill(tail); m.restore();
    m.restore();
    const px = m.getImageData(0, 0, GW, GH).data;
    const on = (x: number, y: number) => x >= 0 && y >= 0 && x < GW && y < GH && px[(y * GW + x) * 4 + 3] > 110;
    const img = g.createImageData(GW, GH);
    const put = (x: number, y: number, v: number) => { const i = (y * GW + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; };
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
      if (on(x, y)) put(x, y, 255);
      else if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)) put(x, y, 0);
    }
    // The eye: one black pixel where the head is.
    const lx = 40 * p.face * p.s, ly = -5 * p.s;
    const ex = Math.round(p.x + Math.cos(p.a) * lx - Math.sin(p.a) * ly), ey = Math.round(p.y + Math.sin(p.a) * lx + Math.cos(p.a) * ly);
    if (ex >= 0 && ey >= 0 && ex < GW && ey < GH) put(ex, ey, 0);
    g.putImageData(img, 0, 0);
  };
  return { el, stop: run(el, 12, draw) };
}

// ---------------------------------------------------------------- Custom: an anime fish jumping out of a puddle

/** The same body as the GPU fish, drawn as a flat illustration with soft shading: between the pixels and the shader. */
const spineAt = (x: number, t: number) => (.012 + .085 * smooth(.35, -1, x)) * Math.sin(4.6 * x - t * 5.6);
const halfWidth = (x: number) => {
  const u = Math.min(1, Math.max(0, (x + .72) / 1.6));
  return .27 * Math.pow(Math.max(Math.sin(Math.PI * Math.pow(u, 1.35)), 0), .8) + .03 * u * (1 - smooth(.9, 1, u)) + .022;
};
function smooth(a: number, b: number, x: number) { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); }

export function fishCustom(): Fish {
  const W = 320, H = 240, ratio = Math.min(2, devicePixelRatio || 1);
  const el = document.createElement('canvas');
  el.width = W * ratio; el.height = H * ratio;
  el.className = 'fish-custom';
  el.style.cssText = `width:${W}px;height:${H}px;filter:grayscale(1)`; // no colour yet: the greys decide first
  const g = el.getContext('2d')!;
  const S = 150, CX = W / 2 + 8, CY = H / 2;

  const draw = (t: number) => {
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, W, H);
    const bob = Math.sin(t * 1.1) * 5, tilt = Math.sin(t * .55) * .05;
    g.save();
    g.translate(CX, CY + bob); g.rotate(-tilt);
    const X = (x: number) => x * S;
    const Y = (x: number, off: number) => -(spineAt(x, t) + off) * S;
    const line = (pts: [number, number][]) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); };
    const xs: number[] = []; for (let x = -.72; x <= .9; x += .02) xs.push(x);
    xs.push(.9);

    // Fins behind the body.
    const finFill = (pts: [number, number][], a: string, b: string, ay: number, by: number) => {
      const gr = g.createLinearGradient(0, ay, 0, by); gr.addColorStop(0, a); gr.addColorStop(1, b);
      line(pts); g.closePath(); g.fillStyle = gr; g.fill();
      g.strokeStyle = '#1b3a44aa'; g.lineWidth = 1.4; g.lineJoin = 'round'; g.stroke();
    };
    const tailTop: [number, number][] = [], tailBot: [number, number][] = [];
    for (let i = 0; i <= 12; i++) {
      const x = -.6 - .42 * (i / 12), hf = .035 + .285 * smooth(-.58, -1.02, x);
      const end = -.80 - .24 * smooth(0, .3, hf);
      tailTop.push([X(Math.max(x, end - .0)), Y(x, hf)]); tailBot.push([X(Math.max(x, end - .0)), Y(x, -hf)]);
    }
    const tailPts: [number, number][] = [...tailTop, [X(-.84), Y(-.84, 0)], ...tailBot.reverse()];
    finFill(tailPts, '#f2a58a', '#f9cfa8', -S * .3, S * .3);
    g.save(); line(tailPts); g.closePath(); g.clip();
    g.strokeStyle = '#ffffff40'; g.lineWidth = 1;
    for (let k = -6; k <= 6; k++) { g.beginPath(); g.moveTo(X(-.6), Y(-.6, k * .008)); g.lineTo(X(-1.04), Y(-1.04, k * .05)); g.stroke(); }
    g.restore();
    const dorsal: [number, number][] = [], pelvic: [number, number][] = [];
    for (const x of xs) if (x > -.32 && x < .42) { const d = x < .1 ? smooth(-.32, .1, x) : smooth(.4, .1, x); dorsal.push([X(x), Y(x, halfWidth(x) + .23 * Math.pow(d, 1.5) - .01)]); }
    for (const x of xs) if (x > -.2 && x < .26) { const d = x < .04 ? smooth(-.2, .04, x) : smooth(.26, .04, x); pelvic.push([X(x), Y(x, -(halfWidth(x) + .14 * Math.pow(d, 1.4) - .01))]); }
    finFill([...dorsal, [X(.4), Y(.4, halfWidth(.4)-.02)], [X(-.3), Y(-.3, halfWidth(-.3)-.02)]], '#7fb8b4', '#c9ece6', -S * .35, 0);
    finFill([...pelvic, [X(.24), Y(.24, -halfWidth(.24)+.02)], [X(-.18), Y(-.18, -halfWidth(-.18)+.02)]], '#f2a58a', '#f9cfa8', 0, S * .3);

    // Body: back dark teal, flank teal, belly cream.
    const top = xs.map(x => [X(x), Y(x, halfWidth(x))] as [number, number]);
    const bottom = xs.map(x => [X(x), Y(x, -halfWidth(x))] as [number, number]).reverse();
    const body = [...top, ...bottom];
    const gr = g.createLinearGradient(0, -S * .27, 0, S * .27);
    gr.addColorStop(0, '#154f5e'); gr.addColorStop(.28, '#2c8f94'); gr.addColorStop(.6, '#7cc5c1'); gr.addColorStop(.82, '#dcebe8'); gr.addColorStop(1, '#f7f1e6');
    line(body); g.closePath(); g.fillStyle = gr; g.fill();
    g.save(); line(body); g.closePath(); g.clip();
    // A pink lateral band and a soft light along the back.
    g.lineCap = 'round';
    const stripe = (off: number, color: string, wd: number) => { line(xs.filter(x => x > -.6 && x < .5).map(x => [X(x), Y(x, off * halfWidth(x))] as [number, number])); g.strokeStyle = color; g.lineWidth = wd; g.stroke(); };
    stripe(.05, '#f0899a66', 9); stripe(.62, '#ffffff33', 5);
    // Scales: flat arcs, only a hint.
    g.strokeStyle = '#0d3b4733'; g.lineWidth = 1;
    for (let row = -5; row <= 5; row++) for (let col = -11; col <= 15; col++) {
      const x = col * .052 + (row % 2 ? .026 : 0), off = row * .046;
      if (Math.abs(off) >= halfWidth(x)) continue;
      g.beginPath(); g.arc(X(x), Y(x, off), 5.2, Math.PI * .1, Math.PI * .9); g.stroke();
    }
    g.restore();
    line(body); g.closePath(); g.strokeStyle = '#123a44'; g.lineWidth = 2.2; g.lineJoin = 'round'; g.stroke();
    // Gill, mouth and eye.
    g.strokeStyle = '#123a4488'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(X(.5), Y(.5, halfWidth(.5) * .8)); g.quadraticCurveTo(X(.43), Y(.43, 0), X(.5), Y(.5, -halfWidth(.5) * .8)); g.stroke();
    const ex = X(.66), ey = Y(.66, .05);
    g.fillStyle = '#e8b64a'; g.beginPath(); g.arc(ex, ey, 7.4, 0, TAU); g.fill();
    g.fillStyle = '#10222b'; g.beginPath(); g.arc(ex, ey, 4.2, 0, TAU); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(ex - 1.6, ey - 2, 1.6, 0, TAU); g.fill();
    // Pectoral fin, fluttering.
    g.save(); g.translate(X(.38), Y(.38, -.05)); g.rotate(.6 + Math.sin(t * 3) * .15);
    g.beginPath(); g.ellipse(-12, 0, 20, 6.5, 0, 0, TAU); g.fillStyle = '#f2a58acc'; g.fill(); g.strokeStyle = '#1b3a4488'; g.lineWidth = 1.2; g.stroke(); g.restore();
    g.restore();
  };
  return { el, stop: run(el, 0, draw) };
}

// ---------------------------------------------------------------- Maximum: a swimming fish, lit and shaded on the GPU

const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const FRAG = `
precision highp float;
uniform vec2 R; uniform float T;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
vec3 pal(float t){return .5+.5*cos(6.28318*(t+vec3(0.,.33,.67)));}
float spine(float x){return (.012+.085*smoothstep(.35,-1.,x))*sin(4.6*x-T*5.6);}
float width(float x){
  float u=clamp((x+.72)/1.6,0.,1.);
  return .27*pow(max(sin(3.14159*pow(u,1.35)),0.),.8)+.03*u*(1.-smoothstep(.9,1.,u))+.022;
}
void main(){
  vec2 p=(gl_FragCoord.xy*2.-R)/R.y;
  vec2 q=p*1.04;
  float tilt=sin(T*.55)*.05;
  q=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*q;
  q.y-=sin(T*1.1)*.035;
  float x=q.x, sp=spine(x), y=q.y-sp;
  // body
  float w=width(x);
  float inside=step(-.72,x)*step(x,.9);
  float db=max(abs(y)-w,max(-.72-x,x-.9));
  float ab=1.-smoothstep(-.004,.006,db);
  // tail fin
  float tw=-.6;
  float hf=.035+.285*smoothstep(-.58,-1.02,x);
  float endx=-.80-.24*smoothstep(0.,.3,abs(y));
  float dt=max(max(abs(y)-hf,endx-x),x-tw-.05);
  float at=1.-smoothstep(-.004,.006,dt);
  // dorsal and pelvic fins
  float dd=mix(smoothstep(-.32,.10,x),smoothstep(.40,.10,x),step(.10,x));
  float dh=.23*pow(dd,1.5);
  float adorsal=(1.-smoothstep(-.004,.006,max(y-(w+dh)+.02*sin(x*20.+T*2.),-(y-w+.04))))*step(.001,dd);
  float ph=.14*pow(mix(smoothstep(-.2,.04,x),smoothstep(.26,.04,x),step(.04,x)),1.4);
  float apelvic=(1.-smoothstep(-.004,.006,max(-y-(w+ph),-(-y-w+.04))))*step(.001,ph);
  // pectoral fin
  vec2 pf=vec2(x-.36,y+.07);
  pf=mat2(cos(.6+sin(T*3.)*.15),-sin(.6+sin(T*3.)*.15),sin(.6+sin(T*3.)*.15),cos(.6+sin(T*3.)*.15))*pf;
  float apect=1.-smoothstep(-.004,.008,length(pf/vec2(.13,.045))-1.);
  float afin=max(max(at,adorsal),max(apelvic,apect));

  // body shading
  float ny=clamp(y/max(w,.02),-1.,1.);
  float nz=sqrt(1.-ny*ny);
  vec3 n=normalize(vec3(-.2*sin(x*3.),ny,nz+.001));
  vec3 L=normalize(vec3(-.35,.75,.55));
  float diff=max(dot(n,L),0.);
  float sp2=pow(max(dot(reflect(-L,n),vec3(0.,0.,1.)),0.),38.);
  vec3 back=vec3(.04,.22,.27), mid=vec3(.20,.56,.58), belly=vec3(.86,.92,.92);
  float k=smoothstep(-.9,.8,ny);
  vec3 base=mix(belly,mix(mid,back,smoothstep(.0,.9,ny)),smoothstep(-.7,.15,ny));
  // scales: a staggered grid that follows the body
  vec2 sc=vec2(x*24.,y*24.);
  float row=floor(sc.y); sc.x+=mod(row,2.)*.5;
  vec2 cell=fract(sc)-.5; vec2 gid=floor(sc);
  float rim=smoothstep(.34,.7,length(cell*vec2(1.,1.15)));
  float shine=hash(gid+row)*.5+.5;
  base*=1.-.24*rim;
  base+=(1.-rim)*.07*shine;
  // iridescence, strongest at the edges of the body
  float fres=pow(1.-nz,2.2);
  base+=pal(ny*.25+x*.55+T*.04)*(.10+.38*fres)*(.55+.45*shine);
  // pink lateral band
  float band=exp(-pow((ny-.02)*4.2,2.));
  base=mix(base,vec3(.95,.52,.58),band*.34*smoothstep(-.7,-.2,x));
  // caustics from the surface
  float c1=noise(q*vec2(6.,8.)+vec2(T*.5,-T*.35)),c2=noise(q*vec2(9.,7.)-vec2(T*.4,T*.3));
  float caus=1.-smoothstep(0.,.11,abs(c1-c2));
  vec3 col=base*(.38+.85*diff)+vec3(1.)*sp2*.55+vec3(.75,.95,1.)*caus*.30*smoothstep(-.2,.9,ny)+vec3(.35,.7,.8)*fres*.25;
  // gill cover
  float gx=.46-.05*ny*ny;
  col*=1.-.28*(1.-smoothstep(0.,.014,abs(x-gx)))*(1.-smoothstep(.55,.95,abs(ny)));
  col=mix(col,col*.78,smoothstep(.0,.05,x-gx)*.0);
  // mouth and eye
  col*=1.-.5*(1.-smoothstep(0.,.006,abs(y+.015)))*step(.80,x);
  vec2 ep=vec2(x-.66,y-.05);
  float de=length(ep);
  col=mix(col,vec3(.9,.72,.28),1.-smoothstep(.040,.046,de));
  col=mix(col,vec3(.02,.03,.04),1.-smoothstep(.022,.026,de));
  col+=vec3(1.)*(1.-smoothstep(.0,.009,length(ep-vec2(-.012,.014))))*.9;

  // fins: warm and see-through, with rays
  float fy=abs(y)/max(hf,.05);
  float rays=.55+.45*sin(fy*26.);
  vec3 fcol=mix(vec3(.93,.60,.55),vec3(.98,.82,.68),smoothstep(0.,1.,fy))*(.72+.28*rays);
  fcol+=vec3(.55,.9,1.)*caus*.18;
  float dorsalRays=.6+.4*sin((x-y*.8)*52.);
  vec3 f2=vec3(.55,.78,.76)*(.7+.3*dorsalRays)+vec3(.55,.9,1.)*caus*.12;
  vec3 finc=mix(f2,fcol,step(.001,at-adorsal));
  float finA=afin*mix(.62,.42,clamp(fy,0.,1.)*step(.001,at));

  // composite: fins behind, body over them
  vec4 outc=vec4(finc*finA,finA);
  outc=vec4(col*ab,ab)+outc*(1.-ab);
  gl_FragColor=outc;
}`;

/** The GPU fish. If the machine has no WebGL, the custom fish takes its place. */
export function fishMax(): Fish {
  const W = 320, H = 240, ratio = Math.min(2, devicePixelRatio || 1);
  const el = document.createElement('canvas');
  el.width = W * ratio; el.height = H * ratio;
  el.className = 'fish-max';
  el.style.cssText = `width:${W}px;height:${H}px`;
  const gl = el.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: true });
  if (!gl) return fishCustom();
  const build = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const program = gl.createProgram()!;
  gl.attachShader(program, build(gl.VERTEX_SHADER, VERT));
  const fs = build(gl.FRAGMENT_SHADER, FRAG);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.warn(gl.getShaderInfoLog(fs)); return fishCustom(); }
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(program, 'a');
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const uR = gl.getUniformLocation(program, 'R'), uT = gl.getUniformLocation(program, 'T');
  gl.viewport(0, 0, el.width, el.height);
  gl.clearColor(0, 0, 0, 0);
  const draw = (t: number) => {
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(uR, el.width, el.height);
    gl.uniform1f(uT, t + 1.3);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const stop = run(el, 0, draw);
  return { el, stop: () => { stop(); gl.getExtension('WEBGL_lose_context')?.loseContext(); } };
}

export type FishMode = 'lite' | 'custom' | 'max';
export const fishFor = (mode: FishMode): Fish => (mode === 'lite' ? fishLite() : mode === 'max' ? fishMax() : fishCustom());
