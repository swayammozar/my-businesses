import * as THREE from "three";

/* ---------- springs you can see ---------- */

const X = new THREE.Vector3(1, 0, 0);
const c = new THREE.Vector3();
const T = new THREE.Vector3();
const N = new THREE.Vector3();
const B = new THREE.Vector3();
const e1 = new THREE.Vector3();
const p1 = new THREE.Vector3();
const p2 = new THREE.Vector3();

/** A coil whose vertices are re-laid every frame along a bending centre line. */
export class Coil {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  private segs: number;
  private readonly sides = 8;
  constructor(
    private turns: number,
    private R: number,
    private r: number,
    mat: THREE.Material,
    perTurn = 22,
  ) {
    this.segs = Math.round(turns * perTurn);
    const n = (this.segs + 1) * (this.sides + 1);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const idx: number[] = [];
    const w = this.sides + 1;
    for (let i = 0; i < this.segs; i++)
      for (let j = 0; j < this.sides; j++) {
        const a = i * w + j;
        idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
      }
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
  }
  /** from a (leaving along da) to b (arriving along db) */
  lay(a: THREE.Vector3, da: THREE.Vector3, b: THREE.Vector3, db: THREE.Vector3, scale = 1) {
    const L = a.distanceTo(b) / 3;
    p1.copy(a).addScaledVector(da, L);
    p2.copy(b).addScaledVector(db, -L);
    const pos = this.mesh.geometry.attributes.position as THREE.BufferAttribute;
    const nor = this.mesh.geometry.attributes.normal as THREE.BufferAttribute;
    let k = 0;
    for (let i = 0; i <= this.segs; i++) {
      const t = i / this.segs;
      const s = 1 - t;
      c.set(0, 0, 0).addScaledVector(a, s * s * s).addScaledVector(p1, 3 * s * s * t).addScaledVector(p2, 3 * s * t * t).addScaledVector(b, t * t * t);
      T.set(0, 0, 0).addScaledVector(a, -3 * s * s).addScaledVector(p1, 3 * s * s - 6 * s * t).addScaledVector(p2, 6 * s * t - 3 * t * t).addScaledVector(b, 3 * t * t);
      if (T.lengthSq() < 1e-8) T.copy(da);
      T.normalize();
      N.copy(X).addScaledVector(T, -T.x);
      if (N.lengthSq() < 0.02) N.set(0, 0, 1).addScaledVector(T, -T.z);
      N.normalize();
      B.crossVectors(T, N);
      const th = t * this.turns * Math.PI * 2;
      e1.set(0, 0, 0).addScaledVector(N, Math.cos(th)).addScaledVector(B, Math.sin(th));
      for (let j = 0; j <= this.sides; j++, k++) {
        const f = (j / this.sides) * Math.PI * 2;
        const cf = Math.cos(f);
        const sf = Math.sin(f);
        const nx = e1.x * cf + T.x * sf;
        const ny = e1.y * cf + T.y * sf;
        const nz = e1.z * cf + T.z * sf;
        const R = this.R * scale;
        const r = this.r * scale;
        pos.setXYZ(k, c.x + e1.x * R + nx * r, c.y + e1.y * R + ny * r, c.z + e1.z * R + nz * r);
        nor.setXYZ(k, nx, ny, nz);
      }
    }
    pos.needsUpdate = nor.needsUpdate = true;
  }
}

/** damped spring in 1–3 dimensions */
export class Spring {
  v = new THREE.Vector3();
  constructor(
    public x: THREE.Vector3,
    public k: number,
    public d: number,
  ) {}
  step(target: THREE.Vector3, dt: number) {
    this.v.x += ((target.x - this.x.x) * this.k - this.v.x * this.d) * dt;
    this.v.y += ((target.y - this.x.y) * this.k - this.v.y * this.d) * dt;
    this.v.z += ((target.z - this.x.z) * this.k - this.v.z * this.d) * dt;
    this.x.addScaledVector(this.v, dt);
  }
}

const UP = new THREE.Vector3(0, 1, 0);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/* ---------- Jack ---------- */

export type Pose = "shut" | "peek" | "wind" | "out";

export class JackRig {
  root = new THREE.Group();
  pose: Pose = "shut";
  withBox = true;
  crankTurns = 0;
  look = new THREE.Vector2();
  /** scroll speed, makes him lag behind the page */
  drag = 0;

  private box: THREE.Object3D;
  private lid: THREE.Object3D;
  private crank: THREE.Object3D;
  private jack: THREE.Object3D;
  private head: THREE.Object3D;
  private hat: THREE.Object3D;
  private brows: THREE.Object3D;
  private eyes: THREE.Object3D[];
  private pupils: THREE.Object3D[];
  private pupilHome: THREE.Vector3[];
  private hands: THREE.Object3D[];
  private coil: Coil;
  private arms: Coil[];
  private body = new Spring(new THREE.Vector3(0, 0.2, 0), 62, 3.4);
  private hand = [new Spring(new THREE.Vector3(), 46, 4.2), new Spring(new THREE.Vector3(), 46, 4.2)];
  private hatS = new Spring(new THREE.Vector3(), 90, 5);
  private lidS = new Spring(new THREE.Vector3(), 70, 5.5);
  private size = new Spring(new THREE.Vector3(0.6, 0.3, 0), 110, 13);
  private t = 0;
  private blink = 2;
  private target = new THREE.Vector3();
  private tmp = new THREE.Vector3();
  private tmp2 = new THREE.Vector3();
  private dir = new THREE.Vector3();

  constructor(gltf: THREE.Object3D) {
    const get = (n: string) => {
      const o = gltf.getObjectByName(n);
      if (!o) throw new Error(`jack.glb is missing ${n}`);
      return o;
    };
    this.box = get("BoxRoot");
    this.lid = get("Lid");
    this.crank = get("Crank");
    this.jack = get("Jack");
    this.head = get("Head");
    this.hat = get("Hat");
    this.brows = get("Brows");
    this.eyes = [get("EyeL"), get("EyeR")];
    this.pupils = [get("PupilL"), get("PupilR")];
    this.pupilHome = this.pupils.map((p) => p.position.clone());
    this.hands = [get("HandL"), get("HandR")];
    this.jack.rotation.order = "YXZ";
    this.head.rotation.order = "YXZ";

    const steel = new THREE.MeshStandardMaterial({ color: "#dfe4f2", metalness: 1, roughness: 0.22 });
    this.coil = new Coil(9, 0.33, 0.045, steel);
    this.arms = [new Coil(9, 0.07, 0.016, steel, 12), new Coil(9, 0.07, 0.016, steel, 12)];
    this.root.add(this.box, this.jack, this.coil.mesh, ...this.arms.map((a) => a.mesh));
    this.hands.forEach((h) => this.root.add(h));
  }

  reset(pose: Pose) {
    this.pose = pose;
    this.body.x.set(0, 0.2, 0);
    this.body.v.set(0, 0, 0);
    this.size.x.set(0.6, 0.3, 0);
    this.size.v.set(0, 0, 0);
    this.lidS.x.set(0, 0, 0);
    this.lidS.v.set(0, 0, 0);
    this.hand.forEach((h) => {
      h.x.set(0, 0.6, 0);
      h.v.set(0, 0, 0);
    });
  }
  pop() {
    this.pose = "out";
    this.body.v.y = 19;
    this.lidS.v.x = -16;
  }
  hop(v = 5) {
    if (this.pose === "out") this.body.v.y += v;
  }
  nudge(x: number) {
    this.body.v.x += x;
  }
  /** snap to the resting pose (reduced motion) */
  settle() {
    for (let i = 0; i < 240; i++) this.physics(1 / 60);
  }

  private physics(dt: number) {
    const out = this.pose === "out";
    const t = this.t;
    if (out) this.target.set(this.look.x * 0.22 + Math.sin(t * 0.9) * 0.04, (this.withBox ? 3.12 : 1.5) + Math.sin(t * 1.7) * 0.03, 0.1);
    else if (this.pose === "peek") this.target.set(this.look.x * 0.1, 1.66, 0.3);
    else this.target.set(0, 0.25, 0);
    this.body.k = out ? 62 : 120;
    this.body.d = out ? 3.6 : 16;
    this.body.v.y += clamp(this.drag, -14, 14) * dt * 5;
    this.body.step(this.target, dt);
    if (this.withBox && this.body.x.y < 0.2) {
      this.body.x.y = 0.2;
      this.body.v.y = Math.abs(this.body.v.y) * 0.3;
    }
    this.tmp.set(out ? 1 : 0.62, out ? 1 : 0.3, 0);
    this.size.step(this.tmp, dt);
    this.tmp.set(out ? -1.95 : this.pose === "peek" ? -0.62 : 0, 0, 0);
    this.lidS.step(this.tmp, dt);
    if (this.lidS.x.x > 0) {
      this.lidS.x.x = 0;
      this.lidS.v.x *= -0.25;
    }
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1;
      const wave = i && out ? Math.sin(t * 5.2) * 0.12 * (Math.sin(t * 0.55) > 0.1 ? 1 : 0.15) : 0;
      this.tmp.copy(this.body.x);
      if (out) this.tmp.add(this.tmp2.set(s * 1.28 + wave, 0.18 + (i ? 0.28 : -0.1) + Math.sin(t * 1.3 + i * 2) * 0.05, 0.25));
      this.hand[i].step(this.tmp, dt);
    }
    this.tmp.set(clamp(-this.body.v.y * 0.012, -0.3, 0.3), 0, clamp(this.body.v.x * 0.05, -0.4, 0.4));
    this.hatS.step(this.tmp, dt);
  }

  update(dt: number) {
    this.t += dt;
    const n = Math.max(1, Math.ceil(dt / 0.008));
    for (let i = 0; i < n; i++) this.physics(dt / n);

    const b = this.body;
    const out = this.pose === "out";
    this.box.visible = this.withBox;
    this.lid.rotation.x = this.lidS.x.x;
    this.crank.rotation.x = this.crankTurns * Math.PI * 2;
    if (this.pose === "wind") {
      // the box can barely hold him
      const q = Math.sin(this.t * 46) * 0.012;
      this.box.rotation.z = q;
      this.lid.rotation.x = Math.min(0, -Math.abs(Math.sin(this.t * 23)) * 0.05);
    } else this.box.rotation.z *= 0.8;

    const hidden = this.withBox && !out && b.x.y < 0.5;
    this.jack.visible = !hidden;
    const stretch = out ? clamp(b.v.y * 0.016, -0.2, 0.22) : 0;
    const s = this.size.x.x;
    this.jack.position.copy(b.x);
    this.jack.scale.set(s * (1 - stretch * 0.5), s * (1 + stretch), s * (1 - stretch * 0.5));
    this.jack.rotation.set(clamp(b.v.y * -0.008, -0.2, 0.2), 0, clamp(-b.x.x * 0.42 - b.v.x * 0.03, -0.6, 0.6));
    this.head.rotation.set(-this.look.y * 0.22, this.look.x * 0.5, clamp(-b.v.x * 0.05, -0.3, 0.3));
    this.hat.scale.set(1, this.size.x.y, 1);
    this.hat.rotation.set(this.hatS.x.x, 0, this.hatS.x.z);
    this.brows.position.y = out ? clamp(Math.abs(b.v.y) * 0.012, 0, 0.09) : 0.03;

    this.blink -= dt;
    if (this.blink < -0.14) this.blink = 2.2 + Math.random() * 3;
    const lidY = this.blink < 0 ? 0.08 : 1;
    this.eyes.forEach((e) => (e.scale.y = lidY));
    this.pupils.forEach((p, i) => {
      p.position.x = this.pupilHome[i].x + clamp(this.look.x, -1, 1) * 0.055;
      p.position.y = this.pupilHome[i].y + clamp(this.look.y, -1, 1) * 0.06;
    });

    // springs
    this.coil.mesh.visible = !hidden;
    this.tmp.set(0, this.withBox ? 0.1 : -1.6, 0);
    this.dir.set(Math.sin(-this.jack.rotation.z), Math.cos(this.jack.rotation.z), 0);
    this.tmp2.copy(b.x).addScaledVector(this.dir, -0.14 * s);
    this.coil.lay(this.tmp, UP, this.tmp2, this.dir, lerp(0.8, 1, (s - 0.6) / 0.4));
    for (let i = 0; i < 2; i++) {
      const sgn = i ? 1 : -1;
      const h = this.hand[i].x;
      const show = out && s > 0.75;
      this.hands[i].visible = this.arms[i].mesh.visible = show;
      this.hands[i].position.copy(h);
      this.hands[i].scale.setScalar(s * 0.92);
      this.hands[i].rotation.set(0, sgn * -0.2, (h.x - b.x.x) * -0.5 + sgn * 0.55 + this.hand[i].v.x * 0.03);
      if (!show) continue;
      this.tmp.copy(b.x).add(this.tmp2.set(sgn * 0.5, 0.12, 0));
      this.dir.set(sgn, -0.5, 0.1).normalize();
      this.arms[i].lay(this.tmp, this.dir, this.tmp2.copy(h), UP, 1);
    }
  }
}
