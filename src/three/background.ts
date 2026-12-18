import * as THREE from 'three';
import { buildBridge, buildPeak, type Landmark } from './landmarks';
import type { SceneType } from '../data/types';
import { sceneState } from './sceneState';

export interface Background {
  setScene(type: SceneType): void;
  dispose(): void;
}

/** [scroll progress, x offset, y offset, scale] camera keyframes. */
type Key = [number, number, number, number];

interface SceneDef {
  obj: THREE.Object3D;
  keys: Key[];
  update(t: number, p: number, mx: number, my: number): void;
  cam?(t: number, p: number, mx: number, my: number): void;
  yOff?(p: number): number;
  dispose?(): void;
}

const C = { cyan: 0x5cc2ff, gold: 0xe2b866, blue: 0x2b6fd0, light: 0x8fd6ff };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

function disposeTree(obj: THREE.Object3D) {
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    const mat = m.material;
    if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
    else mat?.dispose();
  });
}

export function createBackground(canvas: HTMLCanvasElement): Background | null {
  // The original site ran three r144, which had no colour management; keep that look.
  THREE.ColorManagement.enabled = false;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch {
    canvas.style.display = 'none';
    return null;
  }
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mob = () => innerWidth < 980;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  const scene = new THREE.Scene();
  const fog = new THREE.FogExp2(0x040b1c, 0.03);
  scene.fog = fog;
  const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 200);
  const PR = renderer.getPixelRatio();

  /* ---------- shared: dotted shader points ---------- */
  const dotMaterial = (scale = 3.6) =>
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexColors: true,
      uniforms: { uPR: { value: PR }, uS: { value: scale } },
      vertexShader: `attribute float size;varying vec3 vC;varying float vF;uniform float uPR;uniform float uS;
    void main(){vC=color;vec4 mv=modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*position);
    vF=smoothstep(-0.2,0.6,n.z);gl_PointSize=size*uS*uPR*(14./-mv.z);gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `varying vec3 vC;varying float vF;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;
    gl_FragColor=vec4(vC,(1.-d*2.)*mix(.08,1.,vF));}`,
    });
  const softDot = () =>
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
      uniforms: { uPR: { value: PR } },
      vertexShader: `attribute float size;varying vec3 vC;uniform float uPR;void main(){vC=color;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=size*uPR*(14./-mv.z);gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `varying vec3 vC;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(vC,pow(1.-d*2.,1.6));}`,
    });
  const geo = (pos: Float32Array, col: Float32Array, size: Float32Array) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('size', new THREE.BufferAttribute(size, 1));
    return g;
  };
  const posArray = (g: THREE.BufferGeometry) => (g.getAttribute('position') as THREE.BufferAttribute).array as Float32Array;

  /* ---------- stars (shared by every scene) ---------- */
  const NS = 2500, sp = new Float32Array(NS * 3);
  for (let i = 0; i < NS; i++) sp.set([(Math.random() - 0.5) * 120, (Math.random() - 0.5) * 80, -Math.random() * 80 - 5], i * 3);
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0x9cc4ff, size: 0.08, transparent: true, opacity: 0.7, depthWrite: false }));
  scene.add(stars);

  /* ---------- globe (contact) ---------- */
  function makeGlobe(opts: { keys: Key[]; offset?: number; spin?: number }): SceneDef {
    const R = 4, world = new THREE.Group(), globe = new THREE.Group();
    world.add(globe);
    const N = 9000, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), sz = new Float32Array(N);
    const c1 = new THREE.Color(C.blue), c2 = new THREE.Color(C.light);
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = i * 2.399963, x = Math.cos(th) * r, z = Math.sin(th) * r;
      const n = Math.sin(x * 3.1 + 1.2) * Math.cos(y * 2.7 - 0.4) + Math.sin(z * 4.3 + y * 1.7) * 0.6 + Math.cos(x * 5.2 - z * 2.1) * 0.35;
      const land = n > 0.15;
      pos.set([x * R, y * R, z * R], i * 3);
      const c = land ? c2 : c1;
      col.set([c.r, c.g, c.b], i * 3);
      sz[i] = land ? 1 : 0.45;
    }
    globe.add(new THREE.Points(geo(pos, col, sz), dotMaterial()));
    globe.add(new THREE.Mesh(new THREE.SphereGeometry(R * 0.985, 64, 64), new THREE.MeshBasicMaterial({ color: 0x061330 })));
    world.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(R * 1.12, 64, 64),
        new THREE.ShaderMaterial({
          transparent: true,
          side: THREE.BackSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          vertexShader: `varying vec3 vN;void main(){vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
          fragmentShader: `varying vec3 vN;void main(){float i=pow(max(0.,0.66-dot(vN,vec3(0,0,1.))),4.);gl_FragColor=vec4(0.32,0.66,1.,1.)*i*0.9;}`,
        }),
      ),
    );
    const ll = (lat: number, lon: number, r = R) => {
      const p = ((90 - lat) * Math.PI) / 180, t = ((lon + 180) * Math.PI) / 180;
      return new THREE.Vector3(-r * Math.sin(p) * Math.cos(t), r * Math.cos(p), r * Math.sin(p) * Math.sin(t));
    };
    const PP = ll(11.56, 104.92); // Phnom Penh
    const home = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 16), new THREE.MeshBasicMaterial({ color: C.gold }));
    home.position.copy(PP);
    globe.add(home);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.1, 0.14, 48),
      new THREE.MeshBasicMaterial({ color: C.gold, transparent: true, side: THREE.DoubleSide }),
    );
    ring.position.copy(PP.clone().multiplyScalar(1.002));
    ring.lookAt(PP.clone().multiplyScalar(2));
    globe.add(ring);
    const hubs = [[1.35, 103.82], [13.75, 100.5], [22.32, 114.17], [25.29, 51.53], [25.2, 55.27], [51.5, -0.12], [40.71, -74], [-33.87, 151.2], [35.68, 139.69], [21.03, 105.85], [31.23, 121.47], [55.68, 12.57], [10.63, 103.5]];
    const arcs: { curve: THREE.QuadraticBezierCurve3; pulse: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>; off: number; spd: number }[] = [];
    const hubMat = new THREE.MeshBasicMaterial({ color: C.light });
    hubs.forEach(([a, b], i) => {
      const end = ll(a, b);
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), hubMat);
      m.position.copy(end);
      globe.add(m);
      const mid = PP.clone().add(end).multiplyScalar(0.5), d = PP.distanceTo(end);
      mid.normalize().multiplyScalar(R + d * 0.45);
      const curve = new THREE.QuadraticBezierCurve3(PP, mid, end);
      globe.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(curve.getPoints(80)),
          new THREE.LineBasicMaterial({ color: C.cyan, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending }),
        ),
      );
      const pulse = new THREE.Mesh(
        new THREE.SphereGeometry(0.05, 8, 8),
        new THREE.MeshBasicMaterial({ color: i % 3 ? 0xffffff : C.gold, blending: THREE.AdditiveBlending, transparent: true }),
      );
      globe.add(pulse);
      arcs.push({ curve, pulse, off: Math.random(), spd: 0.12 + Math.random() * 0.12 });
    });
    const orbitGroup = new THREE.Group();
    world.add(orbitGroup);
    const orbits: { sat: THREE.Mesh; r: number; s: number }[] = [];
    ([[5.4, 0.35, C.cyan], [6.1, -0.5, C.gold], [6.9, 0.15, C.blue]] as const).forEach(([r, tilt, c], i) => {
      const o = new THREE.Mesh(new THREE.TorusGeometry(r, 0.008, 8, 240), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.35 }));
      o.rotation.x = Math.PI / 2 + tilt;
      o.rotation.y = i * 0.6;
      orbitGroup.add(o);
      const sat = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 12), new THREE.MeshBasicMaterial({ color: c }));
      o.add(sat);
      orbits.push({ sat, r, s: 0.25 + i * 0.08 });
    });
    const base = Math.atan2(-PP.x, PP.z) - (opts.offset ?? 0.35);
    globe.rotation.y = base;
    globe.rotation.x = 0.2;
    return {
      obj: world,
      keys: opts.keys,
      update(t, p, mx, my) {
        globe.rotation.y = base + (reduce ? 0 : Math.sin(t * 0.15) * 0.3) + p * (opts.spin ?? Math.PI * 1.4) + mx * 0.4;
        globe.rotation.x = 0.2 + my * 0.25;
        orbitGroup.rotation.z = t * 0.03;
        orbitGroup.rotation.x = my * 0.2;
        orbits.forEach((o) => {
          const a = t * o.s;
          o.sat.position.set(Math.cos(a) * o.r, Math.sin(a) * o.r, 0);
        });
        arcs.forEach((a) => {
          const u = (t * a.spd + a.off) % 1;
          a.pulse.position.copy(a.curve.getPoint(u));
          a.pulse.material.opacity = Math.sin(u * Math.PI);
        });
        ring.scale.setScalar(1 + ((t * 1.2) % 1) * 2.2);
        ring.material.opacity = 1 - ((t * 1.2) % 1);
      },
    };
  }

  /* ---------- helix (timeline of growth; kept from the original, currently unused) ---------- */
  function makeHelix(): SceneDef {
    const g = new THREE.Group(), H = 16, turns = 3.2, N = 1400, R = 2.6;
    const pos = new Float32Array(N * 2 * 3), col = new Float32Array(N * 2 * 3), sz = new Float32Array(N * 2);
    const a = new THREE.Color(C.cyan), b = new THREE.Color(C.blue);
    for (let s = 0; s < 2; s++)
      for (let i = 0; i < N; i++) {
        const k = i / N, ang = k * turns * Math.PI * 2 + s * Math.PI, y = (k - 0.5) * H, j = s * N + i;
        pos.set([Math.cos(ang) * R + (Math.random() - 0.5) * 0.12, y, Math.sin(ang) * R + (Math.random() - 0.5) * 0.12], j * 3);
        const c = s ? b : a;
        col.set([c.r, c.g, c.b], j * 3);
        sz[j] = 1.6 + Math.random() * 1.4;
      }
    g.add(new THREE.Points(geo(pos, col, sz), softDot()));
    const rungMat = new THREE.LineBasicMaterial({ color: C.cyan, transparent: true, opacity: 0.18 });
    const nodes: THREE.Mesh[] = [];
    for (let i = 0; i < 40; i++) {
      const k = i / 40, ang = k * turns * Math.PI * 2, y = (k - 0.5) * H;
      const p1 = new THREE.Vector3(Math.cos(ang) * R, y, Math.sin(ang) * R);
      const p2 = new THREE.Vector3(Math.cos(ang + Math.PI) * R, y, Math.sin(ang + Math.PI) * R);
      g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([p1, p2]), rungMat));
      if (i % 3 === 1) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 16), new THREE.MeshBasicMaterial({ color: C.gold }));
        m.position.copy(p1);
        g.add(m);
        nodes.push(m);
      }
    }
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, H, 8), new THREE.MeshBasicMaterial({ color: C.gold, transparent: true, opacity: 0.35 })));
    g.rotation.z = -0.35;
    return {
      obj: g,
      keys: [[0, 4.2, 0, 1], [0.3, -4.5, 0, 0.9], [0.6, 4.5, 0, 0.85], [1, 0, 0, 0.9]],
      update(t, p, mx, my) {
        g.rotation.y = t * 0.12 + p * Math.PI * 3 + mx * 0.6;
        g.rotation.x = my * 0.2;
        nodes.forEach((n, i) => n.scale.setScalar(1 + 0.35 * Math.sin(t * 2 + i)));
      },
      yOff: (p) => (p - 0.5) * 10,
    };
  }

  /* ---------- constellation (business: connected divisions) ---------- */
  function makeConstellation(): SceneDef {
    const g = new THREE.Group(), n = 13, R = 4.2;
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.3, 1), new THREE.MeshBasicMaterial({ color: C.cyan, wireframe: true, transparent: true, opacity: 0.35 }));
    g.add(core);
    const inner = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7, 0), new THREE.MeshBasicMaterial({ color: C.gold, wireframe: true, transparent: true, opacity: 0.6 }));
    g.add(inner);
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < n; i++) {
      const y = 1 - (i / (n - 1)) * 2, r = Math.sqrt(1 - y * y), th = i * 2.399963;
      pts.push(new THREE.Vector3(Math.cos(th) * r * R, y * R * 0.85, Math.sin(th) * r * R));
    }
    const lineMat = new THREE.LineBasicMaterial({ color: C.cyan, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending });
    const nodes: { m: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>; halo: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial> }[] = [];
    pts.forEach((p, i) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 20), new THREE.MeshBasicMaterial({ color: C.light }));
      m.position.copy(p);
      g.add(m);
      const halo = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.28, 40), new THREE.MeshBasicMaterial({ color: C.gold, transparent: true, opacity: 0, side: THREE.DoubleSide }));
      halo.position.copy(p);
      g.add(halo);
      nodes.push({ m, halo });
      g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), p]), lineMat));
      pts.forEach((q, j) => {
        if (j > i && p.distanceTo(q) < 4.2) g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([p, q]), lineMat));
      });
    });
    // drifting dust
    const D = 1200, dp = new Float32Array(D * 3), dc = new Float32Array(D * 3), ds = new Float32Array(D);
    const cc = new THREE.Color(C.cyan);
    for (let i = 0; i < D; i++) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(2 + Math.random() * 5);
      dp.set([v.x, v.y, v.z], i * 3);
      dc.set([cc.r, cc.g, cc.b], i * 3);
      ds[i] = 0.6 + Math.random();
    }
    const dust = new THREE.Points(geo(dp, dc, ds), softDot());
    g.add(dust);
    const tmp = new THREE.Vector3();
    return {
      obj: g,
      keys: [[0, 4.4, 0, 1], [0.15, 4.6, 0, 0.85], [1, 4.6, 0, 0.85]],
      update(t, p, mx, my) {
        g.rotation.y = t * 0.08 + p * Math.PI * 2 + mx * 0.5;
        g.rotation.x = my * 0.3 + 0.15;
        core.rotation.x = t * 0.2;
        core.rotation.y = -t * 0.15;
        inner.rotation.y = t * 0.4;
        dust.rotation.y = -t * 0.02;
        const idx = sceneState.bizIndex;
        nodes.forEach((o, i) => {
          const on = i === idx;
          o.m.material.color.setHex(on ? C.gold : C.light);
          o.m.scale.lerp(tmp.setScalar(on ? 1.9 : 1), 0.1);
          o.halo.material.opacity += ((on ? 0.9 : 0) - o.halo.material.opacity) * 0.1;
          o.halo.lookAt(camera.position);
          o.halo.scale.setScalar(1 + 0.25 * Math.sin(t * 3));
        });
      },
    };
  }

  /* ---------- wave field (content: stream of stories) ---------- */
  function makeWave(): SceneDef {
    const W = 140, Hh = 80, N = W * Hh, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), sz = new Float32Array(N);
    const a = new THREE.Color(C.blue), b = new THREE.Color(C.cyan), gc = new THREE.Color(C.gold);
    for (let i = 0; i < W; i++)
      for (let j = 0; j < Hh; j++) {
        const k = i * Hh + j;
        pos.set([(i / W - 0.5) * 34, 0, (j / Hh - 0.5) * 20], k * 3);
        const gold = Math.random() < 0.03;
        const c = gold ? gc : a.clone().lerp(b, j / Hh);
        col.set([c.r, c.g, c.b], k * 3);
        sz[k] = gold ? 5 : 3.2;
      }
    const g = geo(pos, col, sz);
    const grp = new THREE.Group();
    grp.add(new THREE.Points(g, softDot()));
    grp.rotation.x = 0.55;
    grp.position.z = 2;
    return {
      obj: grp,
      keys: [[0, 0, 0, 1], [1, 0, 2, 1]],
      update(t, p, mx, my) {
        const arr = posArray(g);
        for (let k = 0; k < N; k++) {
          const x = arr[k * 3], z = arr[k * 3 + 2];
          arr[k * 3 + 1] = Math.sin(x * 0.35 + t * 0.8) * 0.6 + Math.cos(z * 0.5 + t * 0.6) * 0.5 + Math.sin((x + z) * 0.2 + t * 0.4 + p * 6) * 0.4;
        }
        g.getAttribute('position').needsUpdate = true;
        grp.rotation.y = mx * 0.25;
        grp.rotation.x = 0.55 + my * 0.1;
      },
    };
  }

  /* ---------- city (home: WorldBridge skyline rising) ---------- */
  function makeCity(): SceneDef {
    const city = new THREE.Group();
    const FOG = 0.02;
    const VS = `uniform float uGrow;varying vec3 vW;varying vec3 vN;varying float vSeed;varying float vG;
    void main(){
    #ifdef USE_INSTANCING
      mat4 im=instanceMatrix;
    #else
      mat4 im=mat4(1.);
    #endif
      vec3 base=(modelMatrix*im*vec4(0.,0.,0.,1.)).xyz;
      float d=length(base.xz);
      float g=clamp((uGrow*46.-d)/7.,0.,1.);g=1.-pow(1.-g,3.);vG=g;
      vec3 p=position;p.y*=max(g,0.002);
      vec4 w=modelMatrix*im*vec4(p,1.);vW=w.xyz;
      vN=normalize(mat3(modelMatrix*im)*normal);
      vSeed=fract(sin(dot(base.xz,vec2(12.9898,78.233)))*43758.5453);
      gl_Position=projectionMatrix*viewMatrix*w;}`;
    const FS = `uniform float uTime;uniform vec3 uTint;uniform float uLit;uniform float uFog;uniform vec3 uWarm;uniform float uPat;uniform vec3 uCool;uniform vec3 uBase;
    varying vec3 vW;varying vec3 vN;varying float vSeed;varying float vG;
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    void main(){
      vec3 col=uBase;
      float roof=step(.6,vN.y);
      float u=abs(vN.x)>abs(vN.z)?vW.z:vW.x;
      vec2 cell=vec2(u*5.,vW.y*4.2);vec2 f=fract(cell);vec2 id=floor(cell);
      float win=step(.28,f.x)*step(f.x,.72)*step(.3,f.y)*step(f.y,.75);
      float lit=step(uLit,h(id+vSeed*91.7));
      float flick=.7+.3*sin(uTime*1.5+h(id)*40.);
      vec3 wc=mix(uCool,uWarm,step(.72,h(id*1.73+3.)));
      col+=wc*win*lit*flick*(1.-roof)*1.05;float band=step(.93,fract(vW.y*.7));col+=uTint*band*(1.-roof)*.18;
      if(uPat>.5&&uPat<1.5){float a=abs(fract(u*.9+vW.y*.45)-.5),b=abs(fract(u*.9-vW.y*.45)-.5);col+=uTint*(1.-smoothstep(.0,.05,min(a,b)))*(1.-roof)*.9;}
      if(uPat>1.5&&uPat<2.5){float a=abs(fract(u*.35+vW.y*.5)-.5),b=abs(fract(u*.35-vW.y*.5)-.5),c=abs(fract(vW.y*.5)-.5);col+=uTint*(1.-smoothstep(.0,.02,min(min(a,b),c)))*(1.-roof)*.45;col+=vec3(.05,.12,.22)*(1.-roof);}
      if(uPat>2.5){float hb=step(.8,fract(vW.y*5.));col+=vec3(.25,.5,.8)*hb*(1.-roof)*.35;}
      float rim=pow(1.-abs(dot(normalize(cameraPosition-vW),vN)),2.5);
      col+=uTint*rim*.55+roof*uTint*.12;
      col+=uTint*(1.-vG)*.8;
      float depth=gl_FragCoord.z/gl_FragCoord.w;
      float fg=1.-exp(-uFog*uFog*depth*depth);
      gl_FragColor=vec4(mix(col,vec3(.016,.043,.11),fg),1.);}`;
    const cityMat = new THREE.ShaderMaterial({
      vertexShader: VS,
      fragmentShader: FS,
      uniforms: {
        uBase: { value: new THREE.Color(0.018, 0.045, 0.11) },
        uCool: { value: new THREE.Color(0.36, 0.72, 1) },
        uPat: { value: 0 },
        uGrow: { value: 0 },
        uTime: { value: 0 },
        uTint: { value: new THREE.Color(0x2b6fd0) },
        uLit: { value: 0.66 },
        uFog: { value: FOG },
        uWarm: { value: new THREE.Color(0xffd28a) },
      },
    });

    // ground + grid
    const ground = new THREE.Mesh(new THREE.CircleGeometry(90, 64), new THREE.MeshBasicMaterial({ color: 0x030a1a }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.01;
    city.add(ground);
    const grid = new THREE.GridHelper(120, 80, 0x5cc2ff, 0x5cc2ff);
    const gridMat = grid.material as THREE.Material;
    gridMat.transparent = true;
    gridMat.opacity = 0.07;
    city.add(grid);

    // landmarks: The Bridge and The Peak
    const landmarks: THREE.Group[] = [];
    const landMats: THREE.ShaderMaterial[] = [];
    const labels: { el: HTMLDivElement; g: THREE.Group; model: THREE.Group; pt: THREE.Vector3 }[] = [];
    function place(name: string, sub: string, lm: Landmark, x: number, z: number, ry: number, sc: number, ox = 0) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = ry;
      g.scale.setScalar(sc);
      lm.model.position.x = ox;
      g.add(lm.model);
      city.add(g);
      g.userData.base = sc;
      g.scale.y = 0.001;
      landmarks.push(g);
      lm.mats.forEach((m) => {
        m.uniforms.uFog.value = FOG * 0.8;
        landMats.push(m);
      });
      const el = document.createElement('div');
      el.className = 'tag3d';
      const b = document.createElement('b');
      b.textContent = name;
      const s = document.createElement('span');
      s.textContent = sub;
      el.append(b, s);
      document.body.appendChild(el);
      labels.push({ el, g, model: lm.model, pt: lm.label });
    }
    place('The Bridge', 'Oxley-WorldBridge', buildBridge(), 2.5, -5, -0.05, 0.72, 6.5);
    place('The Peak', 'Shangri-La · Oxley-WorldBridge', buildPeak(), -7.5, 4, 1.15, 0.8, 0);

    // generic city blocks (instanced)
    const zones = [[2.5, -5, 7.5], [-7.5, 4, 6.2]];
    const spots: [number, number, number][] = [];
    for (let i = -16; i <= 16; i++)
      for (let j = -12; j <= 10; j++) {
        if (i % 4 === 0 || j % 4 === 0) continue; // streets
        const x = i * 1.35 + (Math.random() - 0.5) * 0.3, z = j * 1.35 + (Math.random() - 0.5) * 0.3;
        if (zones.some(([zx, zz, r]) => Math.hypot(x - zx, z - zz) < r)) continue;
        const d = Math.hypot(x, z);
        if (d > 22 || Math.random() < 0.18) continue;
        spots.push([x, z, d]);
      }
    const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), cityMat, spots.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
    spots.forEach(([x, z, d], k) => {
      const hh = 0.5 + Math.pow(Math.random(), 2.2) * 6.5 * Math.max(0.15, 1 - d / 20);
      const w = 0.5 + Math.random() * 0.4, dd = 0.5 + Math.random() * 0.4;
      m4.compose(ps.set(x, 0, z), q.identity(), sc.set(w, hh, dd));
      inst.setMatrixAt(k, m4);
    });
    city.add(inst);

    // street traffic (light trails)
    const T = 320, tp = new Float32Array(T * 3), tc = new Float32Array(T * 3), ts = new Float32Array(T);
    const cars: { ax: boolean; lane: number; o: number; s: number }[] = [];
    const carCols = [new THREE.Color(0xffffff), new THREE.Color(0xe2b866), new THREE.Color(0x5cc2ff)];
    for (let k = 0; k < T; k++) {
      const ax = Math.random() < 0.5;
      const lane = (Math.floor(Math.random() * 9) - 4) * 4 * 1.35 + (Math.random() < 0.5 ? -0.25 : 0.25);
      const c = carCols[k % 3];
      tc.set([c.r, c.g, c.b], k * 3);
      ts[k] = 2.2;
      cars.push({ ax, lane, o: Math.random() * 44 - 22, s: (Math.random() < 0.5 ? -1 : 1) * (1.5 + Math.random() * 2.5) });
    }
    const tg = geo(tp, tc, ts);
    city.add(new THREE.Points(tg, softDot()));

    // river (Tonle Sap / Mekong)
    const river = new THREE.Mesh(
      new THREE.PlaneGeometry(120, 9, 1, 1),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uTime: { value: 0 } },
        vertexShader: `varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `uniform float uTime;varying vec2 vU;void main(){float s=sin(vU.x*300.-uTime*1.2+vU.y*6.)*.5+.5;float e=smoothstep(0.,.15,vU.y)*smoothstep(1.,.85,vU.y);
      gl_FragColor=vec4(vec3(.18,.5,.95)*(.2+.35*pow(s,12.)),.35*e);}`,
      }),
    );
    river.rotation.x = -Math.PI / 2;
    river.rotation.z = 0.12;
    river.position.set(0, 0.02, 15.5);
    city.add(river);

    // floating particles over the city
    const D = 700, dp = new Float32Array(D * 3), dc = new Float32Array(D * 3), ds = new Float32Array(D);
    const cc = new THREE.Color(0x5cc2ff);
    for (let i = 0; i < D; i++) {
      dp.set([(Math.random() - 0.5) * 50, Math.random() * 16, (Math.random() - 0.5) * 40], i * 3);
      dc.set([cc.r, cc.g, cc.b], i * 3);
      ds[i] = 0.5 + Math.random();
    }
    const dust = new THREE.Points(geo(dp, dc, ds), softDot());
    city.add(dust);

    const target = new THREE.Vector3(), v = new THREE.Vector3();
    return {
      obj: city,
      keys: [[0, 0, 0, 1], [1, 0, 0, 1]],
      update(t) {
        cityMat.uniforms.uGrow.value = reduce ? 10 : Math.min(10, t * 0.45);
        cityMat.uniforms.uTime.value = river.material.uniforms.uTime.value = t;
        landMats.forEach((m) => (m.uniforms.uTime.value = t));
        landmarks.forEach((g, i) => {
          const k = Math.min(1, Math.max(0, (t - 0.6 - i * 0.35) / 1.6));
          g.scale.y = g.userData.base * (reduce ? 1 : Math.max(0.001, 1 - Math.pow(1 - k, 3)));
        });
        const a = posArray(tg);
        cars.forEach((c, k) => {
          const s = (((c.o + t * c.s) % 44) + 44) % 44 - 22;
          if (c.ax) a.set([s, 0.08, c.lane], k * 3);
          else a.set([c.lane, 0.08, s], k * 3);
        });
        tg.getAttribute('position').needsUpdate = true;
        dust.rotation.y = t * 0.01;
      },
      cam(t, p, mx, my) {
        const m = mob();
        const ang = 0.55 + (reduce ? 0 : t * 0.025) + p * 2.2 + mx * 0.25;
        const rad = lerp(36, 24, Math.min(1, p * 2.5)) * (m ? 1.35 : 1);
        const hgt = lerp(9, 26, ease(Math.min(1, p * 1.6))) - my * 2;
        camera.position.set(Math.sin(ang) * rad, hgt, Math.cos(ang) * rad);
        target.set(0, lerp(4, 0, Math.min(1, p * 2)), 0);
        camera.lookAt(target);
        // How far right the city sits at the top of the page, as a fraction of the screen width
        // (closer to 0 = further left). Desktop only; on mobile the city is centred.
        const off = m ? 0 : lerp(-0.24, 0, Math.min(1, p * 4));
        camera.setViewOffset(innerWidth, innerHeight, off * innerWidth, 0, innerWidth, innerHeight);
        const show = p < 0.12 && !m;
        labels.forEach(({ el, g, model, pt }) => {
          g.updateMatrixWorld();
          v.copy(pt);
          model.localToWorld(v);
          v.project(camera);
          el.style.transform = `translate(${Math.min((v.x * 0.5 + 0.5) * innerWidth, innerWidth - 300)}px,${(-v.y * 0.5 + 0.5) * innerHeight}px)`;
          el.style.opacity = show && v.z < 1 && g.scale.y > 0.95 * g.userData.base ? '1' : '0';
        });
      },
      dispose() {
        labels.forEach((l) => l.el.remove());
      },
    };
  }

  /* ---------- logo symbol (who we are: WorldBridge mark assembling from particles) ---------- */
  const LOGO_RLE = 
    '||.34b7|.30b12|.28b15|.26b18|.24b20|.22b22|.20b24|.19b25|.18b25|.17b25|.15b26|.14b23|.13b21|.13b18|.12b17|.11b17|.10b16|.9b16|.9b15|.8b15|.8b14|.7b14|.6b14|.6b13|.6b12|.5b13|.5b12|.4b13|.4b12|.4b12|.3b12|.3b12|.3b12|.3b11|.3b11|.2b12|.2b12|.2b12|.2b12|.2b12|.2b12|.2b12|.2b12|.2b12|.2b12|.2b12|.2b12|.3b11|.3b11|.3b12|.3b12|.3b12|.4b12|.4b12|.4b13|.5b12|.5b13|.5b13|.6b13|.6b14|.7b14|.7b14|.8b14|.9b14|.9b15|.10b16|.11b16|.11b18|.12b19|.13b20|.14b22|.15b25|.16b26.10d5|.17b26.7d11|.19b24.6d15|.20b24.5d17|.22b22.5d19|.22b22.4d22|.21b23.5d23|.19b25.5d24|.18b25.6d25|.17b25.8d26|.16b25.10d26|.15b23.16d24|.14b20.24d21|.13b19.29d19|.12b18.33d18|.11b17.36d17|.10b16.40d16|.10b15.42d16|.9b15.45d15|.8b15.47d14|.8b14.49d14|.7b14.51d13|.7b13.52d14|.6b13.54d13|.6b13.55d13|.5b13.56d13|.5b12.58d13|.4b13.59d12|.4b12.60d12|.4b12.61d12|.4b12.61d12|.3b12.62d12|.3b12.63d11|.3b12.63d12|.3b11.64d12|.3b11.64d12|.2b12.65d11|.2b12.65d11|.2b12.65d11|.2b12.65d11|.2b12.65d11|.2b12.65d11|.2b12.65d11|.2b12.65d11|.2b12.65d11|.2b12.65d11|.2b12.64d12|.3b11.64d12|.3b11.64d12|.3b12.63d12|.3b12.63d11|.3b12.62d12|.4b12.61d12|.4b12.60d13|.4b12.60d12|.5b12.58d13|.5b13.57d13|.5b13.56d13|.6b13.55d13|.6b14.53d13|.7b13.52d14|.7b14.50d14|.8b14.48d15|.8b15.46d15|.9b15.44d15|.10b15.42d16|.10b17.39d16|.11b17.36d17|.12b18.32d18|.13b19.28d19|.14b21.22d22|.15b25.13d25|.16b26.9d25|.17b26.7d25|.18b25.6d25|.20b24.5d24|.21b23.5d22|.23b21.4d22|.25b19.5d22|.27b16.6d24|.29b14.6d25|.32b10.8d25|.36b4.11d25|.53d24|.57d21|.60d19|.62d18|.64d17|.66d16|.67d16|.68d15|.69d15|.70d15|.71d14|.72d14|.73d13|.74d13|.74d13|.75d13|.75d13|.76d12|.76d13|.77d12|.77d12|.78d11|.78d12|.78d12|.78d12|.78d12|.79d11|.79d11|.79d11|.79d11|.79d11|.79d11|.79d11|.79d11|.79d11|.79d11|.78d12|.78d12|.78d12|.78d11|.77d12|.77d12|.77d12|.76d12|.76d12|.75d13|.74d13|.74d13|.73d13|.72d14|.72d13|.71d14|.70d14|.69d15|.67d16|.66d16|.65d16|.63d18|.61d19|.58d21|.54d24|.51d26|.50d26|.49d25|.49d24|.49d23|.48d22|.49d19|.49d17|.49d15|.50d11|.52d6|';
  function makeLogo(): SceneDef {
    const g = new THREE.Group(), rows = LOGO_RLE.split('|'), H = rows.length, W = 92, SC = 8.6 / H;
    const cells: [number, number, string][] = [];
    rows.forEach((r, y) => {
      let x = 0;
      for (const [, ch, num] of r.matchAll(/([.bd])(\d+)/g)) {
        const n = +num;
        if (ch !== '.') for (let i = 0; i < n; i++) cells.push([x + i, y, ch]);
        x += n;
      }
    });
    const per = 4, N = cells.length * per;
    const pos = new Float32Array(N * 3), tgt = new Float32Array(N * 3), src = new Float32Array(N * 3), col = new Float32Array(N * 3), sz = new Float32Array(N);
    const cb = new THREE.Color(C.blue), cc = new THREE.Color(C.cyan), cw = new THREE.Color(0xe8eef8), cg = new THREE.Color(C.gold);
    let j = 0;
    cells.forEach(([x, y, ch]) => {
      for (let k = 0; k < per; k++) {
        const px = (x + Math.random() - W / 2) * SC, py = (H / 2 - y - Math.random()) * SC, pz = (Math.random() - 0.5) * 0.7;
        tgt.set([px, py, pz], j * 3);
        const v = new THREE.Vector3().randomDirection().multiplyScalar(6 + Math.random() * 10);
        src.set([v.x, v.y, v.z], j * 3);
        pos.set([v.x, v.y, v.z], j * 3);
        let c = ch === 'b' ? cb.clone().lerp(cc, Math.random() * 0.6) : cw.clone().lerp(cc, Math.random() * 0.15);
        if (Math.random() < 0.015) c = cg;
        col.set([c.r, c.g, c.b], j * 3);
        sz[j] = 1.4 + Math.random() * 1.4;
        j++;
      }
    });
    const pg = geo(pos, col, sz), mark = new THREE.Points(pg, softDot());
    g.add(mark);
    // orbit ring with gold milestone nodes
    const ring = new THREE.Group();
    g.add(ring);
    ring.add(new THREE.Mesh(new THREE.TorusGeometry(4.3, 0.01, 8, 240), new THREE.MeshBasicMaterial({ color: C.cyan, transparent: true, opacity: 0.3 })));
    const nodes: THREE.Mesh[] = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 16), new THREE.MeshBasicMaterial({ color: C.gold }));
      m.position.set(Math.cos(a) * 4.3, Math.sin(a) * 4.3, 0);
      ring.add(m);
      nodes.push(m);
    }
    ring.rotation.x = Math.PI / 2.35;
    // dust halo
    const D = 900, dp = new Float32Array(D * 3), dc = new Float32Array(D * 3), ds = new Float32Array(D);
    for (let i = 0; i < D; i++) {
      const a = Math.random() * Math.PI * 2, r = 4.5 + Math.random() * 2.5;
      dp.set([Math.cos(a) * r, (Math.random() - 0.5) * 1.2, Math.sin(a) * r], i * 3);
      dc.set([cc.r, cc.g, cc.b], i * 3);
      ds[i] = 0.5 + Math.random() * 0.8;
    }
    const dust = new THREE.Points(geo(dp, dc, ds), softDot());
    g.add(dust);
    let built = reduce ? 1 : 0;
    if (reduce) pos.set(tgt);
    return {
      obj: g,
      keys: [[0, 4.2, 0, 1], [0.12, -4.5, 0, 0.9], [0.23, -6.7, -0.7, 0.55], [0.83, -6.7, -0.7, 0.55], [1, 0, 0, 0.9]],
      update(t, p, mx, my) {
        if (built < 1) {
          built = Math.min(1, t / 2.6);
          const e = 1 - Math.pow(1 - built, 3), a = posArray(pg);
          for (let i = 0; i < a.length; i++) a[i] = src[i] + (tgt[i] - src[i]) * e;
          pg.getAttribute('position').needsUpdate = true;
        }
        const u = t / 7, fu = u - Math.floor(u), q = Math.min(1, Math.max(0, (fu - 0.55) / 0.45));
        const spin = Math.floor(u) + (q < 0.5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2);
        mark.rotation.y = (reduce ? 0 : spin * Math.PI * 2) + p * Math.PI * 2 + mx * 0.5;
        mark.rotation.x = my * 0.2;
        ring.rotation.z = t * 0.12;
        dust.rotation.y = -t * 0.05;
        nodes.forEach((n, i) => n.scale.setScalar(1 + 0.4 * Math.sin(t * 2 + i)));
      },
    };
  }

  /* ---------- drift (careers): a calm, dim field of rising lights, kept away from the text ---------- */
  function makeDrift(): SceneDef {
    const g = new THREE.Group(), N = 480, W = 11, H = 16, D = 8;
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), sz = new Float32Array(N), speed = new Float32Array(N);
    const a = new THREE.Color(C.blue), b = new THREE.Color(C.cyan), gc = new THREE.Color(C.gold);
    for (let i = 0; i < N; i++) {
      pos.set([(Math.random() - 0.5) * W, (Math.random() - 0.5) * H, (Math.random() - 0.5) * D], i * 3);
      const c = (Math.random() < 0.05 ? gc.clone() : a.clone().lerp(b, Math.random())).multiplyScalar(0.7);
      col.set([c.r, c.g, c.b], i * 3);
      sz[i] = 1.8 + Math.random() * 3;
      speed[i] = 0.12 + Math.random() * 0.25;
    }
    const pg = geo(pos, col, sz);
    g.add(new THREE.Points(pg, softDot()));
    let last = 0;
    return {
      obj: g,
      // stays on the right and slightly back while the visitor scrolls
      keys: [[0, 7, 0, 1], [1, 7, 0, 1]],
      update(t, _p, mx, my) {
        const dt = Math.min(0.05, t - last);
        last = t;
        if (!reduce) {
          const arr = posArray(pg);
          for (let i = 0; i < N; i++) {
            let y = arr[i * 3 + 1] + speed[i] * dt;
            if (y > H / 2) y -= H;
            arr[i * 3 + 1] = y;
            arr[i * 3] += Math.sin(t * 0.3 + i) * 0.0015;
          }
          pg.getAttribute('position').needsUpdate = true;
        }
        g.rotation.y = mx * 0.15;
        g.rotation.x = my * 0.08;
      },
    };
  }

  function build(type: SceneType): SceneDef {
    switch (type) {
      case 'drift':
        return makeDrift();
      case 'globe':
        return makeGlobe({ keys: [[0, 4.6, 0, 0.95], [0.2, -4.2, 0, 0.85], [0.45, 4.4, 0.2, 0.7], [0.7, 0, -0.5, 1.25], [1, 0, 0, 0.8]] });
      case 'focus':
        return makeGlobe({ offset: 0, spin: 0.6, keys: [[0, 4.2, -0.4, 1.15], [1, 4.4, 0, 1.05]] });
      case 'city':
        return makeCity();
      case 'helix':
        return makeHelix();
      case 'logo':
        return makeLogo();
      case 'constellation':
        return makeConstellation();
      default:
        return makeWave();
    }
  }

  /* ---------- scene switching + render loop ---------- */
  let S: SceneDef | null = null;
  let type: SceneType | null = null;
  let start = performance.now();
  let cur: number[] = [0, 0, 0, 1];
  let mx = 0, my = 0, tmx = 0, tmy = 0;

  function key(p: number): number[] {
    if (!S) return [0, 0, 0, 1];
    let K: Key[] = S.keys;
    if (mob()) K = K.map((k) => [k[0], 0, k[2] - 0.6, k[3] * 0.7]);
    for (let i = 0; i < K.length - 1; i++) {
      if (p <= K[i + 1][0]) {
        const t = ease((p - K[i][0]) / (K[i + 1][0] - K[i][0] || 1));
        return K[i].map((v, j) => lerp(v, K[i + 1][j], t));
      }
    }
    return K[K.length - 1];
  }

  function setScene(next: SceneType) {
    if (next === type) return;
    if (S) {
      scene.remove(S.obj);
      S.dispose?.();
      disposeTree(S.obj);
    }
    type = next;
    S = build(next);
    scene.add(S.obj);
    fog.density = next === 'wave' ? 0.018 : next === 'city' ? 0.02 : 0.03;
    camera.clearViewOffset();
    camera.position.set(0, 0, 14);
    camera.lookAt(0, 0, 0);
    start = performance.now();
    cur = key(0);
  }

  const onMove = (e: MouseEvent) => {
    tmx = e.clientX / innerWidth - 0.5;
    tmy = e.clientY / innerHeight - 0.5;
  };
  const onResize = () => {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  addEventListener('mousemove', onMove);
  addEventListener('resize', onResize);

  let raf = 0;
  const tick = () => {
    raf = requestAnimationFrame(tick);
    if (!S) return;
    const t = (performance.now() - start) / 1000;
    const p = scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const k = key(p);
    cur = cur.map((v, i) => lerp(v, k[i], 0.06));
    S.obj.position.x = cur[1];
    S.obj.position.y = cur[2] + (S.yOff ? S.yOff(p) : 0) + (type === 'wave' ? -3.2 : 0);
    S.obj.scale.setScalar(cur[3]);
    mx = lerp(mx, tmx, 0.05);
    my = lerp(my, tmy, 0.05);
    S.update(t, p, mx, my);
    stars.position.x = -mx * 2;
    stars.position.y = my * 2 + p * 6;
    if (S.cam) S.cam(t, p, mx, my);
    else {
      camera.position.x = mx * 0.8;
      camera.position.y = -my * 0.6;
      camera.lookAt(S.obj.position.x * 0.15, 0, 0);
    }
    renderer.render(scene, camera);
  };
  raf = requestAnimationFrame(tick);

  return {
    setScene,
    dispose() {
      cancelAnimationFrame(raf);
      removeEventListener('mousemove', onMove);
      removeEventListener('resize', onResize);
      if (S) {
        S.dispose?.();
        disposeTree(S.obj);
      }
      disposeTree(stars);
      renderer.dispose();
    },
  };
}
