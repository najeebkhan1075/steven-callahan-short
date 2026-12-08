// Steven Callahan (1982): Napoleon Solo holed (probably a whale), 76 days
// in a six-foot raft, solar stills, dorado garden, torn raft fork patch,
// nine ships missed him, birds+fish drew fishermen near Marie-Galante.
// update(id,f,camera) poses all (pure). Bridge look values unchanged.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Batch, boxGeo, tri, V, lam, prop, Kit, kitClone } from "./build";
import { beam, ctex, planksHD, grassHD, cloudHD, roofHD } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, splashFx, sparkFx } from "./cast";
import { FPS, D0, SHOTS, camAt, smooth, clamp01, FOREGROUND, ShotDef } from "./story";

const KENNEY = ["tree_oak", "tree_default", "tree_fat", "tree_cone", "tree-high-round", "plant_bushLarge",
  "plant_bush", "hedge", "flower_redA", "flower_yellowA", "flower_purpleA", "grass_large", "grass"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};
const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 128 - 128, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
const SUN_SHOT: Record<number, { az?: number; el?: number }> = {
  1: { az: 162 }, 2: { az: 162 }, 3: { az: 162 }, 4: { az: 162 }, 5: { az: 162 },
  6: { az: 162 }, 7: { az: 165, el: 18 }, 8: { az: 162 }, 9: { az: 162 }, 10: { az: 162 },
  11: { az: 165, el: 20 }, 12: { az: 162 }, 13: { az: 165, el: 16 }, 14: { az: 162 }, 15: { az: 165, el: 18 },
};
function quadUp(x0: number, x1: number, z0: number, z1: number, u: number, v: number, dy = 0) {
  const y = D0 + dy, g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}
const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
};
const bx = (mat: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
  mesh(boxGeo(V(x0, y0, z0), V(x1, y1, z1), 0), mat);
const sph = (mat: THREE.Material, r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
  const m = mesh(new THREE.SphereGeometry(r, 18, 14), mat, x, y, z); m.scale.set(sx, sy, sz); return m;
};
const cyl = (mat: THREE.Material, r0: number, r1: number, h: number, x: number, y: number, z: number, seg = 16) =>
  mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat, x, y, z);
const cableBetween = (mat: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, r = 0.045) => {
  const d = b.clone().sub(a), len = d.length();
  const m = mesh(new THREE.CylinderGeometry(r, r, len, 8), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
};

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private fgs: { o: THREE.Object3D; a: number; b: number }[] = [];
  private surface = new THREE.Group(); private coast = new THREE.Group();
  private underwater = new THREE.Group();
  private raft = new THREE.Group(); private boat = new THREE.Group();
  private whale = new THREE.Group(); private ship = new THREE.Group();
  private fishing = new THREE.Group(); private stills = new THREE.Group();
  private spear = new THREE.Group(); private flare = new THREE.Group();
  private patchG = new THREE.Group(); private tearG = new THREE.Group();
  private fish: THREE.Group[] = []; private birds: THREE.Group[] = [];
  private caps: THREE.Mesh[] = []; private islandLights: THREE.Mesh[] = [];
  private bubbles: THREE.Mesh[] = []; private kelp: THREE.Mesh[] = [];
  private confetti: THREE.Mesh[] = []; private rays: THREE.Mesh[] = [];
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph2 = new THREE.Sphere();

  constructor(kit: Kit) {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    this.fill = new THREE.DirectionalLight("#9fb8ff", 0.35);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 120 + (i % 4) * 38, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK); this.clouds.push(m); R.add(m);
    }
    const M = (key: string, color: string) => lam(key, () => ({ color }));
    const cream = M("cream", "#f2e3c2"), white = M("white", "#f7f2e4"), stone = M("stoneGrey", "#b8ab94");
    const steelD = M("steelDark", "#3d444c"), black = M("nearBlack", "#23262e");
    const steel = twoTone(new THREE.MeshPhongMaterial({ color: "#7e8894", specular: "#d8dde2", shininess: 45 }), 0.15);
    const wood = lam("woodBeam", () => ({ map: beam() }));
    const planks = lam("planksHD", () => ({ map: planksHD() }));
    const glassSolid = M("glassSolid", "#7fb6c9");
    const red = M("signalRed", "#c0353a"), yellow = M("ochre", "#e8b93a"), gold = M("medalGold", "#e8b93a");
    const navyHull = M("navyHull", "#38506b"), navyHull2 = M("navyHull2", "#2e435c");
    const teal = M("seaTeal", "#2f7fa3"), seaDeep = M("seaDeep", "#1d5a7a"), sandM = M("seabed", "#c9b183");
    const brass = M("brass", "#b07a3a"), rubber = M("rubber", "#2a2a30");
    const chamberPaint = M("chamberYellow", "#e8a13a"), chamberTrim = M("chamberRed", "#c0353a");


    const orange = M("raftOrange", "#e8762a"), orangeD = M("raftOrangeD", "#c85a1e");
    const sailM = M("sailCloth", "#f7f2e4"), hullM = M("sloopHull", "#2c6aa8");
    const whaleM = M("whaleBlue", "#3d5a78"), doradoM = M("dorado", "#7ab648"), goldFish = M("goldFish", "#e8b93a");

    // ---------- ocean ----------
    {
      const G = this.surface;
      const sea = mesh(new THREE.PlaneGeometry(360, 200), teal, 0, -0.95, -45);
      sea.rotation.x = -Math.PI / 2; sea.castShadow = false; G.add(sea);
      const sea2 = mesh(new THREE.PlaneGeometry(360, 60), seaDeep, 0, -0.98, 28);
      sea2.rotation.x = -Math.PI / 2; sea2.castShadow = false; G.add(sea2);
      for (let i = 0; i < 22; i++) {
        const wcap = sph(white, 1, -40 + ((i * 53) % 80), -0.82, -6 - ((i * 29) % 34), 2.4, 0.16, 0.75);
        wcap.castShadow = false; this.caps.push(wcap); G.add(wcap);
      }
      R.add(G);
    }
    // ---------- coast / island (Canaries, then Marie-Galante) ----------
    {
      const G = this.coast;
      for (let i = 0; i < 5; i++) {
        const hill = sph(M("hill" + (i % 3), ["#7d8c5a", "#8a9668", "#6e7f52"][i % 3]), 14, -42 + i * 21, -4.5, -36 - (i % 2) * 7, 1.3, 0.45, 0.7);
        hill.castShadow = false; G.add(hill);
      }
      const cols = ["#e8d9b8", "#d9b48f", "#c9d4dc", "#e3c2a8", "#d8cfae"];
      for (let i = 0; i < 7; i++) {
        const x = -24 + i * 7.5, hh = 4.5 + ((i * 41) % 3);
        const hg = new THREE.Group(); hg.position.set(x, -0.9, -28 - (i % 2) * 3);
        hg.add(bx(M("coastHouse" + (i % 5), cols[i % 5]), -2.6, 0, -2.2, 2.6, hh, 2.2));
        const rf = mesh(new THREE.ConeGeometry(3.8, 2.2, 4), lam("coastRoof" + (i % 2), () => ({ map: roofHD(i % 2 ? "#8f97a8" : "#a34a3a", i % 2 === 1) })), 0, hh + 1.1, 0);
        rf.rotation.y = Math.PI / 4; rf.scale.set(1.12, 1, 0.85); hg.add(rf);
        for (const wx of [-1.3, 1.3]) {
          hg.add(bx(glassSolid, wx - 0.5, hh * 0.42, 2.2, wx + 0.5, hh * 0.42 + 1.3, 2.32));
          const lamp = sph(new THREE.MeshBasicMaterial({ color: "#ffe2a8" }), 0.34, wx, hh * 0.42 + 0.65, 2.45);
          lamp.castShadow = false; lamp.visible = false; this.islandLights.push(lamp); hg.add(lamp);
        }
        G.add(hg);
      }
      const b = new Batch();
      for (let i = 0; i < 12; i++) prop(b, kit, i % 3 ? "tree_oak" : "tree_cone", -34 + i * 6.2, -0.9, -22 - (i % 3) * 2.5, 6 + (i % 4));
      b.build(G, false);
      R.add(G);
    }
    // ---------- the six-foot raft (Rubber Ducky) ----------
    {
      const G = this.raft;
      const tube = mesh(new THREE.TorusGeometry(2.25, 0.58, 14, 32), orange, 0, 0.1, 0);
      tube.rotation.x = Math.PI / 2; G.add(tube);
      const tube2 = mesh(new THREE.TorusGeometry(2.25, 0.34, 12, 32), orangeD, 0, 0.62, 0);
      tube2.rotation.x = Math.PI / 2; G.add(tube2);
      G.add(cyl(M("raftFloor", "#8c9bab"), 2.15, 2.15, 0.22, 0, -0.05, 0, 28));
      // canopy arch at the back
      const canopy = mesh(new THREE.SphereGeometry(1.65, 20, 12, 0, Math.PI, 0, Math.PI / 2), orange, 0.55, 0.55, -1.25);
      canopy.scale.set(0.95, 0.62, 0.7); canopy.rotation.y = Math.PI / 2; G.add(canopy);
      G.add(bx(cream, -1.5, 0.12, -1.5, -0.4, 0.55, -0.5)); // cushion
      const bag = sph(M("sleepBag", "#2c6aa8"), 0.75, 1.15, 0.35, -0.9, 1.5, 0.55, 0.8); G.add(bag);
      G.add(bx(M("supplyBox", "#a97c50"), 0.9, 0.1, 0.7, 1.8, 0.75, 1.5)); // emergency kit
      G.add(bx(red, 1.0, 0.75, 0.85, 1.7, 0.95, 1.35));
      const coil = mesh(new THREE.TorusGeometry(0.55, 0.18, 10, 22), M("rope", "#b3a078"), -1.35, 0.35, 0.9);
      coil.rotation.x = Math.PI / 2; G.add(coil);
      // tear (shot 10) + fork patch (shot 11) on the front tube
      this.tearG.add(bx(black, -0.55, 0.28, 2.62, 0.55, 0.52, 2.86));
      this.tearG.visible = false; G.add(this.tearG);
      const P = this.patchG;
      P.add(bx(M("patchCloth", "#f2e3c2"), -0.5, 0.25, 2.6, 0.5, 0.62, 2.84));
      const forkH = cyl(steel, 0.05, 0.05, 0.8, 0, 0.85, 2.8, 8); P.add(forkH);
      for (let i = 0; i < 4; i++) P.add(cyl(steel, 0.035, 0.035, 0.5, -0.18 + i * 0.12, 0.45, 2.8, 6));
      P.visible = false; G.add(P);
      G.traverse((o) => { o.frustumCulled = false; });
      R.add(G);
    }
    // ---------- Napoleon Solo, the little sloop ----------
    {
      const G = this.boat;
      G.add(bx(hullM, -4.6, -0.7, -1.15, 3.4, 0.75, 1.15));
      G.add(sph(hullM, 1.15, 3.9, 0.05, 0, 1.7, 0.68, 1)); // bow
      G.add(sph(hullM, 1.1, -4.7, 0.05, 0, 0.8, 0.68, 1.02)); // stern
      G.add(bx(red, -5.2, -0.78, -1.18, 4.6, -0.42, 1.18)); // waterline stripe
      G.add(bx(planks, -4.7, 0.75, -1.05, 4.2, 0.98, 1.05)); // deck
      G.add(bx(white, -2.6, 0.98, -0.85, 0.6, 1.85, 0.85)); // cabin
      G.add(bx(glassSolid, -2.2, 1.35, 0.85, -0.2, 1.7, 0.93));
      G.add(bx(M("cabinRoof", "#a34a3a"), -2.8, 1.85, -0.95, 0.8, 2.05, 0.95));
      const mast = cyl(wood, 0.09, 0.13, 8.6, 1.2, 5.2, 0, 10); G.add(mast);
      const boom = cyl(wood, 0.07, 0.07, 4.6, -0.9, 2.5, 0, 8); boom.rotation.z = Math.PI / 2 - 0.06; G.add(boom);
      const main = mesh(tri(V(1.15, 9.3, 0), V(1.15, 2.65, 0), V(-3.1, 2.75, 0)),
        lam("sailMain", () => ({ color: "#f7f2e4", side: THREE.DoubleSide })));
      G.add(main);
      const jib = mesh(tri(V(1.3, 8.9, 0), V(4.9, 1.15, 0), V(1.3, 2.4, 0)),
        lam("sailJib", () => ({ color: "#f2e3c2", side: THREE.DoubleSide })));
      G.add(jib);
      G.add(bx(orange, -4.4, 1.0, -0.7, -3.4, 1.55, 0.7)); // raft canister on stern
      for (let i = 0; i < 4; i++) {
        const ring = mesh(new THREE.TorusGeometry(0.2, 0.055, 8, 16), brass, -3.6 + i * 1.9, 0.25, 1.16);
        G.add(ring);
      }
      G.traverse((o) => { o.frustumCulled = false; });
      R.add(G);
    }
    // ---------- whale (suspected, never certain) ----------
    {
      const G = this.whale;
      G.add(sph(whaleM, 1.6, 0, 0, 0, 2.6, 1, 1.05));
      G.add(sph(M("whaleBelly", "#b8c9d4"), 1.45, 0.4, -0.55, 0, 2.3, 0.8, 0.95));
      const tail = bx(whaleM, -5.3, 0.55, -1.5, -4.1, 0.85, 1.5); tail.rotation.z = 0.35; G.add(tail);
      G.add(bx(whaleM, -4.5, -0.1, -0.22, -3.7, 0.75, 0.22));
      const fin = mesh(new THREE.ConeGeometry(0.55, 1.7, 8), whaleM, 0.6, -0.9, 1.35);
      fin.rotation.x = 0.9; G.add(fin);
      G.add(sph(white, 0.2, 3.35, 0.35, 1.05));
      G.add(sph(black, 0.11, 3.42, 0.35, 1.2));
      G.traverse((o) => { o.frustumCulled = false; });
      R.add(G);
    }
    // ---------- solar stills + rain catcher ----------
    {
      const G = this.stills;
      for (let i = 0; i < 3; i++) {
        const st = new THREE.Group(); st.position.set(0.35 + i * 1.05, 0.5, 1.55 - i * 0.3); st.scale.setScalar(0.82);
        st.add(bx(white, -0.55, -0.35, -0.45, 0.55, 0.35, 0.45));
        st.add(bx(glassSolid, -0.5, 0.35, -0.4, 0.5, 0.52, 0.4));
        st.add(cyl(brass, 0.09, 0.09, 0.5, 0.65, -0.1, 0, 8));
        G.add(st);
      }
      const funnel = mesh(new THREE.ConeGeometry(0.95, 0.9, 16, 1, true),
        lam("rainFunnel", () => ({ color: "#e8b93a", side: THREE.DoubleSide })), -2.5, 1.5, 1.6);
      funnel.rotation.x = Math.PI; G.add(funnel);
      G.add(cyl(steelD, 0.05, 0.05, 1.6, -2.5, 0.7, 1.6, 8));
      G.add(cyl(M("bucket", "#c0353a"), 0.42, 0.34, 0.7, -2.5, 0.35, 1.6, 14));
      G.traverse((o) => { o.frustumCulled = false; });
      R.add(G);
    }
    // ---------- speargun ----------
    {
      const G = this.spear;
      const shaft = cyl(wood, 0.055, 0.055, 3.4, 0, 0, 0, 8); shaft.rotation.z = Math.PI / 2; G.add(shaft);
      const tip = mesh(new THREE.ConeGeometry(0.14, 0.6, 8), steel, 1.95, 0, 0);
      tip.rotation.z = -Math.PI / 2; G.add(tip);
      G.add(bx(black, -1.05, -0.28, -0.09, -0.65, 0.09, 0.09));
      G.add(bx(red, -0.4, 0.09, -0.1, 0.25, 0.24, 0.1));
      G.traverse((o) => { o.frustumCulled = false; });
      R.add(G);
    }
    // ---------- flare ----------
    {
      const G = this.flare;
      const ball = sph(new THREE.MeshBasicMaterial({ color: "#ffcf9e" }), 0.34, 0, 0, 0);
      ball.castShadow = false; G.add(ball);
      const trail = mesh(new THREE.ConeGeometry(0.3, 2.4, 10),
        new THREE.MeshBasicMaterial({ color: "#e8762a", transparent: true, opacity: 0.55 }), 0, -1.4, 0);
      trail.castShadow = false; trail.layers.set(NOINK); G.add(trail);
      G.visible = false; R.add(G);
    }
    // ---------- dorado school ----------
    for (let i = 0; i < 14; i++) {
      const F = new THREE.Group();
      F.add(sph(i % 3 ? doradoM : goldFish, 0.55, 0, 0, 0, 1.9, 0.85, 0.5));
      const tail = mesh(new THREE.ConeGeometry(0.5, 0.9, 6), i % 3 ? doradoM : goldFish, -1.25, 0, 0);
      tail.rotation.z = Math.PI / 2; tail.scale.z = 0.25; F.add(tail);
      const fin = mesh(new THREE.ConeGeometry(0.32, 0.8, 6), goldFish, -0.1, 0.55, 0);
      fin.scale.z = 0.25; F.add(fin);
      F.add(sph(black, 0.09, 0.78, 0.16, 0.24));
      F.traverse((o) => { o.frustumCulled = false; });
      this.fish.push(F); R.add(F);
    }
    // ---------- frigate birds ----------
    for (let i = 0; i < 9; i++) {
      const B = new THREE.Group();
      B.add(sph(M("birdBody", "#3d444c"), 0.34, 0, 0, 0, 1.7, 0.8, 0.8));
      B.add(sph(white, 0.2, 0.55, 0.12, 0));
      const beak = mesh(new THREE.ConeGeometry(0.09, 0.45, 6), goldFish, 0.9, 0.1, 0);
      beak.rotation.z = -Math.PI / 2; B.add(beak);
      for (const sz of [-1, 1]) {
        const wing = bx(M("birdWing", "#2a2f38"), -0.42, 0.08, sz > 0 ? 0.15 : -1.45, 0.42, 0.22, sz > 0 ? 1.45 : -0.15);
        B.add(wing);
      }
      B.traverse((o) => { o.frustumCulled = false; });
      this.birds.push(B); R.add(B);
    }
    // ---------- cargo ship (the nine that passed) ----------
    {
      const G = this.ship;
      G.add(bx(M("shipHull", "#3d444c"), -13, -1.4, -2.2, 11, 1.6, 2.2));
      G.add(sph(M("shipHull2", "#3d444c"), 2.2, 12.2, 0.1, 0, 1.4, 0.75, 1));
      G.add(bx(red, -13, -1.6, -2.25, 12.5, -0.9, 2.25));
      const contCols = ["#c0353a", "#2c6aa8", "#3e7d4a", "#e8a13a", "#7b5ac9"];
      for (let i = 0; i < 5; i++) for (let lvl = 0; lvl < 2; lvl++)
        G.add(bx(M("cont" + ((i + lvl) % 5), contCols[(i + lvl) % 5]), -11 + i * 4.1, 1.6 + lvl * 2.1, -1.9, -7.4 + i * 4.1, 3.7 + lvl * 2.1, 1.9));
      G.add(bx(white, 7.6, 1.6, -1.9, 10.8, 7.4, 1.9));
      G.add(bx(glassSolid, 7.7, 6.2, 1.9, 10.7, 7.1, 2.0));
      G.add(cyl(black, 0.9, 1.05, 3.4, 9.2, 9.0, 0, 14));
      G.traverse((o) => { o.frustumCulled = false; });
      R.add(G);
    }
    // ---------- fishing boat ----------
    {
      const G = this.fishing;
      G.add(bx(M("fishHull", "#2f7d6a"), -4.4, -0.8, -1.3, 3.2, 0.8, 1.3));
      G.add(sph(M("fishHull2", "#2f7d6a"), 1.3, 3.8, 0, 0, 1.5, 0.65, 1));
      G.add(bx(white, -4.5, 0.8, -1.35, 4.4, 1.05, 1.35));
      G.add(bx(planks, -4.4, 1.05, -1.2, 4.2, 1.3, 1.2));
      G.add(bx(cream, -3.6, 1.3, -1.0, -1.2, 3.1, 1.0)); // wheelhouse
      G.add(bx(glassSolid, -3.4, 2.3, 1.0, -1.4, 2.9, 1.08));
      G.add(bx(M("fishRoof", "#c0353a"), -3.8, 3.1, -1.15, -1.0, 3.35, 1.15));
      const mast = cyl(wood, 0.08, 0.12, 6.4, 0.8, 4.4, 0, 10); G.add(mast);
      G.add(bx(wood, -0.6, 6.6, -0.08, 2.2, 6.82, 0.08));
      for (let i = 0; i < 3; i++) G.add(bx(M("fishCrate" + i, ["#a97c50", "#8a6a44", "#7d8c46"][i]), 1.6 + i * 0.05, 1.3 + i * 0.72, -0.9, 3.1, 2.0 + i * 0.72, 0.5));
      const net = mesh(new THREE.TorusGeometry(0.8, 0.28, 10, 22), M("net", "#5d7a3a"), -0.4, 1.65, 0.9);
      net.rotation.x = Math.PI / 2; G.add(net);
      for (const rx of [-2.4, 0.4, 2.8]) {
        const ring = mesh(new THREE.TorusGeometry(0.45, 0.14, 10, 20), white, rx, 2.0, 1.38); G.add(ring);
        const seg = mesh(new THREE.TorusGeometry(0.45, 0.15, 10, 8, 1.5), red, rx, 2.0, 1.38); G.add(seg);
      }
      G.traverse((o) => { o.frustumCulled = false; });
      R.add(G);
    }
    // ---------- underwater garden ----------
    {
      const G = this.underwater;
      const back = bx(seaDeep, -60, -6, -26, 60, 30, -25); back.castShadow = false; G.add(back);
      const back2 = bx(M("seaMid", "#276a8c"), -60, 6, -25.8, 60, 30, -25.2); back2.castShadow = false; G.add(back2);
      const bed = mesh(new THREE.PlaneGeometry(160, 90), sandM, 0, -0.6, -12);
      bed.rotation.x = -Math.PI / 2; bed.castShadow = false; G.add(bed);
      for (let i = 0; i < 16; i++) {
        const kx = -19 + i * 2.55 + ((i * 31) % 10) / 8, kz = -7.5 - ((i * 29) % 7);
        const strand = mesh(new THREE.ConeGeometry(0.34, 5.2 + (i % 4), 7), M("kelp" + (i % 3), ["#3e7d4a", "#4c8c52", "#35705e"][i % 3]), kx, 1.8, kz);
        strand.castShadow = false; this.kelp.push(strand); G.add(strand);
      }
      for (let i = 0; i < 5; i++) {
        const ray = mesh(new THREE.PlaneGeometry(2.6, 26),
          new THREE.MeshBasicMaterial({ color: "#bfe3f2", transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }),
          -13 + i * 6.5, 9, -13);
        ray.rotation.z = 0.32; ray.castShadow = false; ray.layers.set(NOINK);
        this.rays.push(ray); G.add(ray);
      }
      for (let i = 0; i < 34; i++) {
        const bub = sph(new THREE.MeshBasicMaterial({ color: "#dff2fa", transparent: true, opacity: 0.385 }),
          0.1 + ((i * 37) % 10) / 55, 0, 0, 0);
        bub.castShadow = false; bub.layers.set(NOINK);
        this.bubbles.push(bub); R.add(bub);
      }
      for (let i = 0; i < 24; i++) {
        const cf = mesh(new THREE.PlaneGeometry(0.34, 0.22),
          new THREE.MeshBasicMaterial({ color: ["#c0353a", "#f7f2e4", "#2c6aa8", "#e8b93a"][i % 4], side: THREE.DoubleSide }));
        cf.castShadow = false; cf.visible = false; cf.layers.set(NOINK);
        this.confetti.push(cf); R.add(cf);
      }
      R.add(G);
    }
    for (const fg of FOREGROUND) {
      const o = kitClone(kit, fg.kit, fg.s ?? 1);
      if (!o) continue;
      o.position.set(...fg.pos); o.rotation.y = fg.yaw ?? 0; o.visible = false;
      this.fgs.push({ o, a: fg.a, b: fg.b }); R.add(o);
    }
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(SUN_SHOT[id]?.az ?? L.az), el = THREE.MathUtils.degToRad(SUN_SHOT[id]?.el ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], tau = s.tau(t), L = LIGHTS[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
      m.visible = id !== 9;
    }
    for (const g of this.fgs) g.o.visible = f >= g.a && f < g.b && g.a < s.b && g.b > s.a;

    // ---- sets per shot ----
    this.surface.visible = id !== 9;
    this.coast.visible = id === 2 || id === 13 || id === 15;
    this.underwater.visible = id === 9;
    this.raft.visible = id !== 2 && id !== 3;
    this.boat.visible = id === 2 || id === 3 || id === 4;
    this.whale.visible = id === 3;
    this.ship.visible = id === 12;
    this.fishing.visible = id === 14 || id === 15;
    this.stills.visible = id === 5 || id === 6 || id === 7;
    for (let i = 3; i < 6; i++) this.stills.children[i].visible = id === 7;
    this.spear.visible = id === 5 || id === 8 || id === 10;
    this.tearG.visible = id === 10 && tau >= 41.574;
    this.patchG.visible = id === 11 && tau >= 44.0;
    this.flare.visible = id === 12 && tau >= 47.6;
    for (const lamp of this.islandLights) lamp.visible = id === 13 || id === 15;
    const bob = Math.sin(t * 1.4) * 0.12;
    const rock = Math.sin(t * 1.1) * 0.035;

    // raft is the hero in most shots; bobbing + rocking, never frozen
    this.raft.position.set(id === 14 || id === 15 ? -2.2 : 0, bob, -0.4);
    this.raft.rotation.set(rock, Math.sin(t * 0.4) * 0.08, Math.cos(t * 0.9) * 0.03);
    if (id === 9) { this.raft.position.set(0, 3.3, -0.4); this.raft.rotation.set(0.06, 0.2, 0.04); }
    if (id === 10) this.raft.position.y = bob - smooth((tau - 41.574) / 1.2) * 0.3;
    if (id === 11) this.raft.position.y = bob - (1 - smooth((tau - 44.31) / 1.2)) * 0.3;
    this.stills.position.set(0, bob, -0.4); this.stills.rotation.z = Math.cos(t * 0.9) * 0.03;
    if (id === 6) { // one still cut open to learn how it works
      const cut = smooth((tau - 26.5) / 1.2);
      this.stills.children[2].position.x = 2.45 + cut * 0.9;
      this.stills.children[2].rotation.z = cut * 0.7;
    } else { this.stills.children[2].position.x = 2.45; this.stills.children[2].rotation.z = 0; }

    if (id === 2) { // sailing from the Canaries
      const sail = smooth((tau - 4.108) / 6.0);
      this.boat.position.set(-2.4 + sail * 4.2, 0.35 + bob, -0.8);
      this.boat.rotation.set(rock, 0.05, Math.sin(t * 1.2) * 0.045);
    } else if (id === 3) { // gale, whale smash at "smashed"
      const hit = smooth((tau - 12.389) / 0.8);
      this.boat.position.set(0, 0.35 + bob * 1.8 - hit * 0.55, -0.8);
      this.boat.rotation.set(rock * 2.2, 0.05, Math.sin(t * 2.1) * 0.09 + hit * 0.16);
      const rise = smooth((tau - 11.4) / 1.6);
      this.whale.position.set(2.55, -2.3 + rise * 2.0 + Math.sin(t * 1.8) * 0.12, 0.9);
      this.whale.rotation.set(0, 0.55, -0.18 + rise * 0.1); this.whale.scale.setScalar(0.62);
    } else if (id === 4) { // sinking boat behind, raft in front
      const sink = smooth((tau - 15.282) / 4.0);
      this.boat.position.set(3.4, 0.1 - sink * 1.7, -3.2);
      this.boat.rotation.set(0.08, 0.4, 0.14 + sink * 0.3);
      this.raft.position.set(-2.4, bob, 0.6);
    }
    if (id === 5) { this.spear.position.set(2.6, 1.15 + bob, 1.2); this.spear.rotation.set(0, -0.5, 0.5); }
    if (id === 8) { // spearing dorado
      const jab = Math.max(0, Math.sin((tau - 31.274) * 2.6)) ** 3;
      this.spear.position.set(0.6 + jab * 1.5, 1.7 + bob - jab * 0.8, 1.3);
      this.spear.rotation.set(0, -0.25, -0.35 - jab * 0.4);
    }
    if (id === 10) { // spear jammed into the raft tube
      const jam = smooth((tau - 40.6) / 1.0);
      this.spear.position.set(1.8 - jam * 0.7, 1.9 - jam * 1.0 + bob, 1.9);
      this.spear.rotation.set(0, -0.3, -0.7 + jam * 0.35);
    }
    if (id === 12) { // cargo ship passes, flare arcs and fades
      const pass = smooth((tau - 45.86) / 2.8);
      this.ship.position.set(-16 + pass * 30, -0.4 + Math.sin(t * 0.8) * 0.08, -19);
      this.ship.rotation.y = 0.04;
      const fu = Math.min(1, Math.max(0, (tau - 47.6) / 1.1));
      this.flare.position.set(-0.5 + fu * 2.2, 1.8 + Math.sin(fu * Math.PI) * 4.6, 0.6);
      this.flare.scale.setScalar(1 - fu * 0.45);
    }
    if (id === 14 || id === 15) { // fishing boat drawn in by birds/fish
      const arrive = id === 15 ? 1 : smooth((tau - 51.737) / 2.8);
      this.fishing.position.set(11 - arrive * 7.3, 0.15 + bob, -1.2);
      this.fishing.rotation.set(rock, -0.12, Math.cos(t * 1.0) * 0.03);
    }

    // ---- fish school: circles the raft, jumps for the spear ----
    this.fish.forEach((F, i) => {
      const show = id === 1 || id === 8 || id === 9 || id === 10 || id === 14 || id === 15;
      F.visible = show; if (!show) return;
      const a = t * (0.55 + (i % 4) * 0.09) + i * 2.4;
      const cx = id === 14 || id === 15 ? -2.2 : 0;
      const cy = id === 9 ? 1.15 + Math.sin(t * 1.7 + i) * 0.45 : -0.72 + Math.max(0, Math.sin(t * 2.2 + i * 1.9)) ** 6 * (id === 8 ? 1.5 : 0.75);
      const rr = 4.3 + (i % 5) * 0.6;
      F.position.set(cx + Math.cos(a) * rr, cy, -0.4 + Math.sin(a) * rr * 0.62);
      F.rotation.set(0, -a - Math.PI / 2 + (Math.cos(a) > 0 ? 0 : 0), Math.sin(t * 6 + i) * 0.14);
      F.scale.setScalar(0.52 + (i % 3) * 0.13);
    });
    // ---- birds circling ----
    this.birds.forEach((B, i) => {
      const show = id === 1 || id === 13 || id === 14 || id === 15;
      B.visible = show; if (!show) return;
      const a = t * 0.5 + i * 0.85;
      const cx = id === 14 || id === 15 ? -1 : 0;
      B.position.set(cx + Math.cos(a) * (5.6 + (i % 3) * 1.2), 6.4 + Math.sin(t * 1.3 + i * 2) * 0.7, -2.2 + Math.sin(a) * 3.0); B.scale.setScalar(0.55);
      B.rotation.y = -a;
      const flap = Math.sin(t * 7 + i * 1.7) * 0.5;
      B.children[3].rotation.x = flap; B.children[4].rotation.x = -flap;
    });
    this.caps.forEach((cap, i) => {
      cap.position.x += Math.sin(t * 0.7 + i) * 0.004;
      cap.position.y = -0.82 + Math.sin(t * 1.6 + i * 1.3) * (id === 3 ? 0.22 : 0.07);
    });
    this.bubbles.forEach((bub, i) => {
      bub.visible = id === 9; if (!bub.visible) return;
      const cyc = ((t * 0.14 + i / 34) % 1);
      bub.position.set(-4 + ((i * 61) % 80) / 10 + Math.sin(i * 2.3 + t * 2.4) * 0.22, 0.2 + cyc * 5.6, -1.4 + ((i * 37) % 30) / 12);
      bub.scale.setScalar(0.7 + cyc * 0.9);
      (bub.material as THREE.MeshBasicMaterial).opacity = 0.55 * Math.sin(cyc * Math.PI);
    });
    this.kelp.forEach((k, i) => { k.rotation.z = Math.sin(t * 1.1 + i * 1.7) * 0.09; });
    this.confetti.forEach((cf, i) => {
      cf.visible = id === 15 && tau >= 56.797; if (!cf.visible) return;
      const cyc = ((t * 0.16 + i / 24) % 1);
      cf.position.set(-7 + ((i * 61) % 150) / 10, 7.4 - cyc * 7.0, -3 + ((i * 37) % 70) / 10);
      cf.rotation.set(t * (2 + (i % 5)), t * 3 + i, i);
    });

    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right }, 0);
    splashFx(tau, st); sparkFx(tau, st, 0);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft);
      e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e2 of fused) e2.bind();
    return focus;
  }
}
