// WorldBridge landmark models: The Peak and The Bridge.
// Modelled from the developer renders. Units: 1 = roughly 4 storeys.
import * as T from 'three';

export interface Landmark {
  model: T.Group;
  mats: T.ShaderMaterial[];
  /** Local-space point where the floating label is anchored. */
  label: T.Vector3;
}

const VS = `varying vec3 vW;varying vec3 vN;varying vec3 vL;varying vec3 vNl;
void main(){vL=position;vNl=normal;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`;

const FS = `uniform vec3 uCol;uniform vec3 uSky;uniform vec3 uHorizon;uniform vec3 uLine;uniform vec3 uPatCol;uniform vec3 uRoof;uniform vec3 uWarm;
uniform float uFloor;uniform float uMull;uniform float uPat;uniform float uPatS;uniform float uLit;uniform float uTime;uniform float uFog;uniform float uLineA;uniform vec3 uFogCol;
varying vec3 vW;varying vec3 vN;varying vec3 vL;varying vec3 vNl;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){
  vec3 N=normalize(vN),V=normalize(cameraPosition-vW),R=reflect(-V,N);
  float fres=pow(1.-max(dot(N,V),0.),3.);
  vec3 env=mix(uHorizon,uSky,clamp(R.y*1.6+.25,0.,1.));
  vec3 sunD=normalize(vec3(-.55,.45,.6));
  float sun=max(dot(N,sunD),0.);
  vec3 col=uCol*(.55+.55*sun)*(.8+.4*smoothstep(0.,14.,vL.y))+env*(.32+.75*fres)*(.85+.3*h(vec2(floor(vL.y/uFloor*.5),floor(vL.x*2.+vL.z*2.))));
  float roof=step(.7,abs(vNl.y));
  float u=abs(vNl.x)>abs(vNl.z)?vL.z:vL.x;
  vec2 q=vec2(u,vL.y);
  if(uPat>1.5&&uPat<2.5){ // large triangular facets
    vec2 s=q*uPatS;float a=s.y,b=s.x+s.y*.6,c=s.x-s.y*.6;
    vec3 id=floor(vec3(a,b,c));float sh=h(id.xy+id.z*7.13);
    col*=.62+.7*sh;
    float edge=1.-smoothstep(0.,.035,.5-max(max(abs(fract(a)-.5),abs(fract(b)-.5)),abs(fract(c)-.5)));
    col=mix(col,uPatCol,edge*.55);
  }
  // floor slabs and mullions
  float fy=fract(q.y/uFloor),mx=fract(q.x/uMull);
  float fl=step(fy,.16),ml=step(mx,.07);
  vec2 cid=floor(vec2(q.x/uMull,q.y/uFloor));
  float lit=step(1.-uLit,h(cid))*(1.-fl)*(1.-ml);
  col=mix(col,uLine,fl*uLineA+ml*uLineA*.5);
  col+=uWarm*lit*(.55+.25*sin(uTime*1.3+h(cid)*30.));
  if(uPat>.5&&uPat<1.5){ // diamond lattice
    vec2 s=q*uPatS;float a=abs(fract(s.x+s.y*.5)-.5),b=abs(fract(s.x-s.y*.5)-.5);
    col=mix(col,uPatCol,(1.-smoothstep(.0,.06,min(a,b)))*.9);
  }
  if(uPat>2.5){ // LED screen
    vec3 c1=vec3(.95,.25,.55),c2=vec3(.2,.6,1.),c3=vec3(1.,.75,.3);
    float t=uTime*.25;
    vec3 led=mix(mix(c1,c2,.5+.5*sin(q.x*.9+t*3.)),c3,.5+.5*sin(q.y*1.3-t*2.+q.x*.4));
    led*=.75+.25*step(.5,fract(q.y*14.));
    col=mix(col,led*1.1,.9);
  }
  col=mix(col,uRoof,roof);
  float depth=gl_FragCoord.z/gl_FragCoord.w;
  float fg=1.-exp(-uFog*uFog*depth*depth);
  gl_FragColor=vec4(mix(col,uFogCol,fg),1.);
}`;

interface GlassOpts {
  col?: number;
  sky?: number;
  horizon?: number;
  line?: number;
  patCol?: number;
  roof?: number;
  warm?: number;
  floor?: number;
  mull?: number;
  pat?: number;
  patS?: number;
  lit?: number;
  lineA?: number;
  fog?: number;
}

function glass(o: GlassOpts) {
  const C = (c: number) => new T.Color(c);
  return new T.ShaderMaterial({
    vertexShader: VS,
    fragmentShader: FS,
    uniforms: {
      uCol: { value: C(o.col ?? 0x1b3a66) },
      uSky: { value: C(o.sky ?? 0x1c3a72) },
      uHorizon: { value: C(o.horizon ?? 0xe09a5a) },
      uLine: { value: C(o.line ?? 0x0a1428) },
      uPatCol: { value: C(o.patCol ?? 0xffffff) },
      uRoof: { value: C(o.roof ?? 0x1a2230) },
      uWarm: { value: C(o.warm ?? 0xffcf8a) },
      uFloor: { value: o.floor ?? 0.24 },
      uMull: { value: o.mull ?? 0.45 },
      uPat: { value: o.pat ?? 0 },
      uPatS: { value: o.patS ?? 0.3 },
      uLit: { value: o.lit ?? 0.12 },
      uLineA: { value: o.lineA ?? 0.55 },
      uTime: { value: 0 },
      uFog: { value: o.fog ?? 0 },
      uFogCol: { value: C(0x040b1c) },
    },
  });
}

type TopFn = (x: number, z: number, w: number, d: number) => number;

/** Box with its base at y=0; optional per-vertex top shaping. */
function box(w: number, h: number, d: number, sx = 1, sy = 1, sz = 1, top?: TopFn) {
  const g = new T.BoxGeometry(w, h, d, sx, sy, sz);
  g.translate(0, h / 2, 0);
  if (top) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) > h - 1e-3) p.setY(i, h + top(p.getX(i), p.getZ(i), w, d));
    }
    g.computeVertexNormals();
  }
  return g;
}

function mesh(g: T.BufferGeometry, m: T.Material, x: number, y: number, z: number, parent: T.Object3D, ry?: number) {
  const o = new T.Mesh(g, m);
  o.position.set(x, y, z);
  if (ry) o.rotation.y = ry;
  parent.add(o);
  return o;
}

function edges(o: T.Mesh, color: number, op = 0.35) {
  const e = new T.LineSegments(
    new T.EdgesGeometry(o.geometry, 30),
    new T.LineBasicMaterial({ color, transparent: true, opacity: op }),
  );
  o.add(e);
  return e;
}

function softDots(n: number, area: [number, number, number], y: number, color: number, size: number) {
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    pos.set([(Math.random() - 0.5) * area[0], y + Math.random() * area[1], (Math.random() - 0.5) * area[2]], i * 3);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  return new T.Points(
    g,
    new T.PointsMaterial({ color, size, transparent: true, opacity: 0.9, depthWrite: false, sizeAttenuation: true }),
  );
}

/* ---------------- THE PEAK ---------------- */
export function buildPeak(fog = 0): Landmark {
  const g = new T.Group();
  const goldGlass = glass({ col: 0x9a6628, sky: 0x6a4a3a, horizon: 0xffb766, line: 0x5a3412, floor: 0.16, mull: 0.38, lit: 0.03, lineA: 0.4, warm: 0xffe2b0, fog });
  const goldFacet = glass({ col: 0xa8742e, sky: 0x7a5a48, horizon: 0xffc27a, line: 0x6a4418, floor: 0.12, mull: 0.24, pat: 2, patS: 0.26, patCol: 0xffe8b8, lit: 0.02, lineA: 0.25, fog });
  const slGlass = glass({ roof: 0xc89450, col: 0x8a5e2a, sky: 0x6a5040, horizon: 0xffbe70, line: 0x4e3014, floor: 0.13, mull: 0.6, pat: 2, patS: 0.1, patCol: 0xffdca0, lit: 0.02, lineA: 0.35, fog });
  const roofM = glass({ col: 0x2a2a22, roof: 0x2b3324, fog });
  const mats = [goldGlass, goldFacet, slGlass, roofM];

  const PW = 11.6, PH = 4.2, PD = 6.4;
  // podium: tall faceted gold glass box
  const pod = mesh(box(PW, PH, PD), goldFacet, 0, 0, 0, g);
  edges(pod, 0xffd28a, 0.25);
  mesh(box(PW + 0.2, 0.18, PD + 0.2), roofM, 0, PH, 0, g);
  g.add(softDots(420, [PW - 1, 0.6, PD - 0.8], PH + 0.2, 0x4f9a55, 0.22)); // roof garden

  // Shangri-La tower at the front-left corner, ground to crown
  const SLW = 2.55, SLH = 15.4;
  const slg = box(SLW, SLH, SLW, 2, 40, 2, (x, z, w) => {
    const t = (x + w / 2) / w;
    let dy = -1.0 + 0.9 * t;
    if (Math.abs(x) < 0.01 && Math.abs(z) < 0.01) dy = 0.7;
    if (x > 0.1 && z > 0.1) dy += 0.3;
    return dy;
  });
  const slx = -PW / 2 + SLW / 2 - 0.3;
  mesh(slg, slGlass, slx, 0, -PD / 2 + 1.6, g); // aligned with the twin towers

  // twin residential towers at the back of the podium: equal height, with a gap between them
  const tw = 3.5, th = 9.0, gap = 0.9, rz = -PD / 2 + 1.6;
  const lx = slx + SLW / 2 + 0.45 + tw / 2, rx = lx + tw + gap;
  [lx, rx].forEach((x) => {
    const t = mesh(box(tw, th, 2.7), goldGlass, x, PH, rz, g);
    edges(t, 0xffd28a, 0.2);
    mesh(box(tw - 0.5, 0.45, 2.4), goldGlass, x, PH + th, rz, g); // crown setback
    mesh(box(tw - 1.2, 0.35, 2.1), goldGlass, x, PH + th + 0.45, rz, g);
  });

  return { model: g, mats, label: new T.Vector3((lx + rx) / 2, PH + th + 1.2, rz) };
}

/* ---------------- THE BRIDGE ---------------- */
export function buildBridge(fog = 0): Landmark {
  const g = new T.Group();
  const podM = glass({ col: 0x4a5a70, sky: 0x6a8ab8, horizon: 0xd0a070, line: 0x1a2433, floor: 0.36, mull: 1.6, lit: 0.25, lineA: 0.75, warm: 0xffd8a0, fog });
  const whiteM = glass({ col: 0xc9ccd2, sky: 0x9ab0d0, horizon: 0xe8c8a0, line: 0x6a7280, floor: 0.2, mull: 0.3, lit: 0.04, lineA: 0.5, fog });
  const greyM = glass({ col: 0x5a6a80, sky: 0x8aa6cc, horizon: 0xd8b080, line: 0x2a3444, floor: 0.2, mull: 0.28, lit: 0.12, fog });
  const darkM = glass({ col: 0x26374f, sky: 0x5a7aa8, horizon: 0xc89a6a, line: 0x101a28, floor: 0.2, mull: 0.38, lit: 0.1, fog });
  const latM = glass({ col: 0x3a5478, sky: 0x7a9cc8, horizon: 0xd8a878, line: 0x1a2a40, floor: 0.2, mull: 0.34, pat: 1, patS: 1.3, patCol: 0xe8eef8, lit: 0.08, fog });
  const ledM = glass({ col: 0x222222, pat: 3, floor: 9, mull: 9, lit: 0, fog });
  const roofM = glass({ col: 0x333a44, roof: 0x3a4250, fog });
  const mats = [podM, whiteM, greyM, darkM, latM, ledM, roofM];

  const PL = 13.2, PH = 3.6, PD = 5.6, DR = 2.1; // podium ends in line with the first tower
  // long podium along the street, its right end rounded into a corner
  mesh(box(PL, PH, PD), podM, -PL / 2, 0, 0, g);
  mesh(box(PL + 0.3, 0.2, PD + 0.2), roofM, -PL / 2, PH, 0, g);
  const cz = PD / 2 - DR; // corner centre (front-right)
  const lowC = new T.CylinderGeometry(DR, DR, 1.3, 40, 1, false, 0, Math.PI / 2);
  lowC.translate(0, 0.65, 0);
  mesh(lowC, latM, 0, 0, cz, g); // lattice shopfront at street level
  const ledC = new T.CylinderGeometry(DR + 0.04, DR + 0.04, PH - 1.1, 40, 1, false, 0, Math.PI / 2);
  ledC.translate(0, (PH - 1.1) / 2, 0);
  mesh(ledC, ledM, 0, 1.3, cz, g); // curved LED screen wrapping the corner
  mesh(box(DR, PH, PD - DR), podM, DR / 2, 0, -DR / 2, g); // fill behind the curve
  mesh(box(3.6, PH - 1.3, 0.12), ledM, -1.8, 1.3, PD / 2 + 0.04, g); // LED continues along the front
  mesh(box(3.6, 1.3, 0.12), latM, -1.8, 0, PD / 2 + 0.04, g);
  const cap = new T.CylinderGeometry(DR + 0.1, DR + 0.1, 0.2, 40, 1, false, 0, Math.PI / 2);
  cap.translate(0, PH + 0.1, 0);
  mesh(cap, roofM, 0, 0, cz, g);

  // rooftop infinity pool and garden along the front of the podium roof
  const pool = new T.Mesh(new T.PlaneGeometry(7, 0.9), new T.MeshBasicMaterial({ color: 0x5fd0ff }));
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(-7.5, PH + 0.22, 1.8);
  g.add(pool);
  const gd = softDots(200, [PL - 2, 0.5, 1.2], PH + 0.2, 0x4f9a55, 0.22);
  gd.position.set(-PL / 2, 0, 2.2);
  g.add(gd);

  // four equal towers (same height and footprint), sky bridges between the middle pair
  const tz = -0.9, y0 = PH + 0.2;
  const TW = 3.2, TH = 10.6, TD = 2.4, xs = [-11.4, -7.7, -3.4, 0.3], tm = [whiteM, greyM, darkM, latM];
  xs.forEach((x, i) => {
    const t = mesh(box(TW, TH, TD), tm[i], x, y0, tz, g);
    edges(t, 0xdfe8f5, 0.25);
  });
  [3.4, 8.4].forEach((y) => {
    mesh(box(1.4, 0.75, 1.7), whiteM, (xs[1] + xs[2]) / 2, y0 + y, tz, g);
    const tr = softDots(20, [1, 0.3, 1.4], y0 + y + 0.75, 0x4f9a55, 0.18);
    tr.position.x = (xs[1] + xs[2]) / 2;
    tr.position.z = tz;
    g.add(tr);
  });

  return { model: g, mats, label: new T.Vector3(-5.5, y0 + TH + 1, tz) };
}
