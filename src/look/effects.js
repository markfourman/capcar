// Fire, sparks, dust, spray, tyre marks, vapour trails and flying blocks.
import * as THREE from 'three';
import { dotTexture, rng } from './textures.js';

const R = rng(99);
const rnd = (a, b) => a + R() * (b - a);

class Points {
  constructor(scene, max, blending, map) {
    this.max = max;
    this.next = 0;
    this.items = Array.from({ length: max }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), c: new THREE.Color(), max: 1, s0: 1, s1: 1, a: 1, g: 0, drag: 0 }));
    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3); this.size = new Float32Array(max); this.alpha = new Float32Array(max);
    for (const [name, arr, n] of [['position', this.pos, 3], ['color', this.col, 3], ['size', this.size, 1], ['alpha', this.alpha, 1]]) {
      geo.setAttribute(name, new THREE.BufferAttribute(arr, n).setUsage(THREE.DynamicDrawUsage));
    }
    this.uniforms = { map: { value: map }, scale: { value: 500 } };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, blending,
      vertexShader: `attribute float size, alpha; attribute vec3 color; varying vec3 vC; varying float vA; uniform float scale;
        void main(){ vC=color; vec4 mv=modelViewMatrix*vec4(position,1.); vA=alpha*smoothstep(.3,1.6,-mv.z); gl_PointSize=min(220., size*scale/max(.3,-mv.z)); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform sampler2D map; varying vec3 vC; varying float vA;
        void main(){ float a=texture2D(map, gl_PointCoord).a*vA; if(a<.004) discard; gl_FragColor=vec4(vC,a); }`,
    });
    this.mesh = new THREE.Points(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
    scene.add(this.mesh);
  }
  emit(p, v, color, { life = 0.6, size = 0.3, end = size, alpha = 1, gravity = 0, drag = 0 } = {}) {
    const it = this.items[this.next];
    this.next = (this.next + 1) % this.max;
    it.p.copy(p); it.v.copy(v); it.c.copy(color);
    it.life = it.max = life; it.s0 = size; it.s1 = end; it.a = alpha; it.g = gravity; it.drag = drag;
  }
  update(dt) {
    this.items.forEach((it, i) => {
      if (it.life <= 0) { this.alpha[i] = 0; this.size[i] = 0; return; }
      it.life -= dt;
      it.v.y -= it.g * dt;
      if (it.drag) it.v.multiplyScalar(Math.max(0, 1 - it.drag * dt));
      it.p.addScaledVector(it.v, dt);
      const k = Math.max(0, it.life / it.max);
      this.pos.set([it.p.x, it.p.y, it.p.z], i * 3);
      this.col.set([it.c.r, it.c.g, it.c.b], i * 3);
      this.size[i] = it.s1 + (it.s0 - it.s1) * k;
      this.alpha[i] = it.a * Math.min(1, k * 2.2);
    });
    for (const a of Object.values(this.mesh.geometry.attributes)) a.needsUpdate = true;
  }
  clear() { for (const it of this.items) it.life = 0; this.update(0); }
}

/** A ribbon that trails behind a moving point. */
class Trail {
  constructor(scene, { length, width, color, opacity, blending = THREE.NormalBlending, flat = false }) {
    this.n = length;
    this.width = width;
    this.flat = flat;
    this.list = [];
    this.pos = new Float32Array(length * 6);
    this.alpha = new Float32Array(length * 2);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    const idx = [];
    for (let i = 0; i < length - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    geo.setIndex(idx);
    this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: { color: { value: color }, opacity: { value: opacity } },
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending, polygonOffset: true, polygonOffsetFactor: -4,
      vertexShader: `attribute float alpha; varying float vA; void main(){ vA=alpha; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform vec3 color; uniform float opacity; varying float vA; void main(){ gl_FragColor=vec4(color, vA*opacity); }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    scene.add(this.mesh);
  }
  /** point: where; side: unit vector across the ribbon; on: draw or leave a break */
  push(point, side, on) {
    this.list.unshift({ p: point.clone(), s: side.clone(), a: on ? 1 : 0 });
    if (this.list.length > this.n) this.list.pop();
  }
  update() {
    for (let i = 0; i < this.n; i++) {
      const it = this.list[i] || this.list[this.list.length - 1];
      if (!it) { this.alpha.fill(0); break; }
      const fade = this.list[i] ? 1 - i / this.n : 0;
      const w = this.width * (this.flat ? 1 : 0.4 + i / this.n * 1.8);
      this.pos.set([it.p.x - it.s.x * w, it.p.y - it.s.y * w, it.p.z - it.s.z * w, it.p.x + it.s.x * w, it.p.y + it.s.y * w, it.p.z + it.s.z * w], i * 6);
      this.alpha[i * 2] = this.alpha[i * 2 + 1] = it.a * (this.flat ? Math.min(1, fade * 2) : fade);
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.alpha.needsUpdate = true;
  }
  clear() { this.list.length = 0; this.alpha.fill(0); this.mesh.geometry.attributes.alpha.needsUpdate = true; }
}

class Blocks {
  constructor(scene, max = 140) {
    this.items = Array.from({ length: max }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), spin: new THREE.Vector3(), size: 1 }));
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), max);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.next = 0;
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.s = new THREE.Vector3();
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < max; i++) { this.mesh.setMatrixAt(i, zero); this.mesh.setColorAt(i, new THREE.Color(1, 1, 1)); }
    scene.add(this.mesh);
  }
  emit(p, v, color, size, life) {
    const it = this.items[this.next];
    it.p.copy(p); it.v.copy(v); it.size = size; it.life = it.max = life;
    it.spin.set(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9));
    this.mesh.setColorAt(this.next, color);
    this.mesh.instanceColor.needsUpdate = true;
    this.next = (this.next + 1) % this.items.length;
  }
  update(dt) {
    this.items.forEach((it, i) => {
      if (it.life <= 0) { this.m.makeScale(0, 0, 0); } else {
        it.life -= dt;
        it.v.y -= 24 * dt;
        it.p.addScaledVector(it.v, dt);
        const t = it.max - it.life;
        this.q.setFromEuler(this.e.set(it.spin.x * t, it.spin.y * t, it.spin.z * t));
        this.m.compose(it.p, this.q, this.s.setScalar(it.size * Math.max(0, Math.min(1, it.life * 3))));
      }
      this.mesh.setMatrixAt(i, this.m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  clear() { for (const it of this.items) it.life = 0; this.update(0); }
}

/** Rings that spread over a surface and fade. */
class Hoops {
  constructor(scene, n = 5) {
    this.list = Array.from({ length: n }, () => {
      const mesh = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 48), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -7 }));
      mesh.visible = false; mesh.renderOrder = 5; scene.add(mesh);
      return { mesh, t: 9, r: 1, a: 1 };
    });
    this.next = 0;
  }
  start(at, up, hex, radius, alpha) {
    const h = this.list[this.next]; this.next = (this.next + 1) % this.list.length;
    h.mesh.position.copy(at).addScaledVector(up, 0.06);
    h.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), up);
    h.mesh.material.color.setHex(hex).multiplyScalar(1.5);
    h.t = 0; h.r = radius; h.a = alpha; h.mesh.visible = true;
  }
  update(dt) {
    for (const h of this.list) {
      if (!h.mesh.visible) continue;
      h.t += dt / 0.38;
      if (h.t >= 1) { h.mesh.visible = false; continue; }
      h.mesh.scale.setScalar(0.8 + (h.r - 0.8) * (1 - (1 - h.t) ** 3));
      h.mesh.material.opacity = h.a * (1 - h.t) ** 1.4;
    }
  }
  clear() { for (const h of this.list) h.mesh.visible = false; }
}

/**
 * The solid part of a splash, drawn by small shaders: a crown of water that rises, curls out and tears into fingers,
 * and foam that spreads and breaks up on the surface.
 */
class Water {
  constructor(scene, n = 2) {
    const noise = `float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }`;
    this.items = Array.from({ length: n }, () => {
      const u = { t: { value: 1 }, k: { value: 1 }, seed: { value: 0 } };
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 72, 14, true), new THREE.ShaderMaterial({
        uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: `uniform float t,k,seed; varying vec2 vU; varying float vF; ${noise}
          void main(){ vU=vec2(uv.x, uv.y); float y=uv.y;
            float a=atan(position.z, position.x);
            float ring=n2(vec2(cos(a)*3.+seed, sin(a)*3.-seed)); vF=ring;
            float rise=t*(1.-t)*4.;                                        // up, then back down
            float tall=(2.3+2.6*ring)*rise*k;
            float r=(1.0+3.1*sqrt(t))*k + y*y*(1.1+1.5*t)*k;               // flares outwards at the lip
            vec3 q=vec3(cos(a)*r, y*tall-.15, sin(a)*r);
            gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.); }`,
        fragmentShader: `uniform float t,seed; varying vec2 vU; varying float vF; ${noise}
          void main(){ float a=vU.x*6.2831;
            vec2 p=vec2(cos(a),sin(a))*5.+seed;
            float streak=n2(p*2.6+vec2(0.,vU.y*1.3-t*2.))*.65+n2(p*7.+vec2(vU.y*4.,-t*5.))*.35;
            float tear=smoothstep(.12,.42, streak + (1.-vU.y)*.9 - t*.85);  // the lip rips first
            float foam=smoothstep(.55,.95, streak + vU.y*.45);
            vec3 col=mix(vec3(.42,.80,.88), vec3(1.), clamp(foam+.25*vU.y,0.,1.));
            float al=tear*mix(.5,.95,foam)*(1.-smoothstep(.7,1.,t))*smoothstep(0.,.06,vU.y+.03);
            if(al<.01) discard; gl_FragColor=vec4(col,al); }`,
      }));
      const foam = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
        uniforms: { t: { value: 0 }, seed: u.seed }, transparent: true, depthWrite: false,
        vertexShader: 'varying vec2 vU; void main(){ vU=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `uniform float t,seed; varying vec2 vU; ${noise}
          void main(){ float r=length(vU), a=atan(vU.y,vU.x);
            float q=pow(clamp(t*.62,0.,1.),.5);
            float cells=n2(vU*9.+seed)*.6+n2(vU*21.-seed)*.4;
            float wob=(n2(vec2(cos(a),sin(a))*3.+seed)-.5)*.12;
            float w1=exp(-pow((r-q*.92-wob)/.05,2.)), w2=.6*exp(-pow((r-q*.6-wob)/.04,2.));
            float patchy=smoothstep(q*.95,q*.2,r)*smoothstep(.38+.45*t,.75+.3*t,cells);
            float al=clamp((w1+w2)*(.45+.7*cells)+patchy,0.,1.)*(1.-smoothstep(.45,1.,t));
            if(al<.01||r>1.) discard; gl_FragColor=vec4(vec3(.95,1.,1.),al*.9); }`,
      }));
      foam.scale.setScalar(9.5);
      for (const m of [crown, foam]) { m.visible = false; m.frustumCulled = false; scene.add(m); }
      crown.renderOrder = 7; foam.renderOrder = 6;
      return { u, crown, foam, t: 9, drift: new THREE.Vector3() };
    });
    this.next = 0;
  }
  start(at, k, drift, along) {
    const w = this.items[this.next]; this.next = (this.next + 1) % this.items.length;
    w.t = 0; w.k = k; w.u.k.value = k; w.u.seed.value = R() * 50;
    w.crown.position.copy(at); w.foam.position.copy(at); w.foam.position.y += 0.12;
    w.drift.set(0, 0, 0); if (drift) w.drift.copy(drift).setY(0).multiplyScalar(along);
    w.crown.visible = w.foam.visible = true;
  }
  update(dt) {
    for (const w of this.items) {
      if (!w.foam.visible) continue;
      w.t += dt;
      const c = w.t / 0.95, f = w.t / 2.4;
      w.crown.visible = c < 1; w.foam.visible = f < 1;
      w.crown.position.addScaledVector(w.drift, dt * 0.6);
      w.crown.material.uniforms.t.value = Math.min(1, c);
      w.foam.material.uniforms.t.value = Math.min(1, f);
      w.foam.scale.setScalar(9.5 * w.k);
    }
  }
  clear() { for (const w of this.items) w.crown.visible = w.foam.visible = false; }
}

const C = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);

export function makeEffects(scene, theme) {
  const dot = dotTexture();
  const glow = new Points(scene, 500, THREE.AdditiveBlending, dot);
  const soft = new Points(scene, 500, THREE.NormalBlending, dot);
  const blocks = new Blocks(scene);
  const skids = [0, 1].map(() => new Trail(scene, { length: 90, width: 0.19, color: C(0x07070a), opacity: theme === 'space' ? 0.35 : 0.55, flat: true }));
  const streaks = theme === 'space' ? C(0x9fd4ff, 1.5) : C(0xffffff, 1.0);
  const vapour = [0, 1].map(() => new Trail(scene, { length: 24, width: 0.07, color: streaks, opacity: 0.45, blending: theme === 'space' ? THREE.AdditiveBlending : THREE.NormalBlending }));

  // specks of dust, light or spray hanging in the air near the camera
  const count = 160, box = 36;
  const specks = new Float32Array(count * 3);
  for (let i = 0; i < count * 3; i++) specks[i] = R() * box;
  const speckGeo = new THREE.BufferGeometry();
  const speckPos = new Float32Array(count * 3);
  speckGeo.setAttribute('position', new THREE.BufferAttribute(speckPos, 3).setUsage(THREE.DynamicDrawUsage));
  const speckMat = new THREE.PointsMaterial({ map: dot, size: theme === 'space' ? 0.09 : 0.11, transparent: true, opacity: theme === 'space' ? 0.8 : 0.55, depthWrite: false, blending: THREE.AdditiveBlending, color: theme === 'sky' ? 0xffe2b8 : theme === 'ocean' ? 0xdff6ff : 0xb8d8ff });
  const speckMesh = new THREE.Points(speckGeo, speckMat);
  speckMesh.frustumCulled = false;
  scene.add(speckMesh);

  const hoops = new Hoops(scene), water = new Water(scene);
  const v = new THREE.Vector3(), p = new THREE.Vector3();
  const set = (o, x, y, z) => o.set(x, y, z);

  return {
    glow, soft, blocks, skids, vapour,
    speckCount(n) { speckGeo.setDrawRange(0, n); },
    fire(at, back, hot) {
      set(v, back.x * rnd(3, 9) + rnd(-1.5, 1.5), rnd(0.4, 3), back.z * rnd(3, 9) + rnd(-1.5, 1.5));
      // the colour says how far a drift has charged
      const n = +hot;
      glow.emit(at, v, n ? C([0, 0x3fc8ff, 0xff8a1c, 0xc04dff][n], 2.6 + n * 0.3) : C(0xffd9a0, 1.2), { life: rnd(0.12, 0.3), size: rnd(0.3, 0.6) * (1 + n * 0.22), end: 0.05 });
    },
    flame(at, back, speed) {
      v.copy(back).multiplyScalar(rnd(4, 10)).addScaledVector(back, -speed * 0.82);
      glow.emit(at, v, R() > 0.4 ? C(0x55c8ff, 2.4) : C(0xffa030, 2.4), { life: rnd(0.05, 0.11), size: rnd(0.3, 0.55), end: 0.08 });
    },
    dust(at, strength) {
      const c = theme === 'space' ? C(0x6f9cff, 0.8) : theme === 'ocean' ? C(0xeaf8ff) : C(0xf2dcc0);
      for (let i = 0; i < 26 * strength; i++) {
        p.set(at.x + rnd(-1.3, 1.3), at.y + rnd(0, 0.3), at.z + rnd(-1.3, 1.3));
        set(v, rnd(-9, 9), rnd(0.5, 4), rnd(-9, 9));
        soft.emit(p, v, c, { life: rnd(0.25, 0.6), size: rnd(0.4, 0.9), end: rnd(1.2, 2.2), alpha: 0.55, drag: 3 });
      }
    },
    burst(at, hex, n = 40, speed = 14) {
      for (let i = 0; i < n; i++) {
        set(v, rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(speed * 0.4, speed));
        glow.emit(at, v, C(hex, 2.4), { life: rnd(0.25, 0.7), size: rnd(0.25, 0.6), end: 0.04, drag: 2.5 });
      }
    },
    cubes(at, forward, colours, n, speed, size = 0.4) {
      for (let i = 0; i < n; i++) {
        p.set(at.x + rnd(-4, 4), at.y + rnd(0, 1.5), at.z + rnd(-4, 4));
        v.copy(forward).multiplyScalar(speed * rnd(0.5, 1.2));
        v.x += rnd(-8, 8); v.y += rnd(3, 13); v.z += rnd(-8, 8);
        blocks.emit(p, v, C(colours[i % colours.length], 1.4), rnd(size * 0.5, size * 1.3), rnd(0.5, 1.1));
      }
    },
    /** A plume of water: a jet up the middle, a crown thrown outwards, mist, and rings of foam left on the surface. */
    splash(at, { size = 1, drift = null, speed = 0 } = {}) {
      const k = size, along = drift ? Math.min(26, speed * 0.3) : 0;
      water.start(at, k, drift, along);
      const push = (f) => { if (drift) { v.x += drift.x * along * f; v.z += drift.z * along * f; } };
      for (let i = 0; i < 90 * k; i++) {             // the crown: a leaning ring of drops
        const a = rnd(0, Math.PI * 2), r = rnd(0.9, 1.7) * k, out = rnd(3.5, 9) * k;
        p.set(at.x + Math.cos(a) * r, at.y + 0.1, at.z + Math.sin(a) * r);
        set(v, Math.cos(a) * out, rnd(6, 13.5) * k, Math.sin(a) * out); push(0.8);
        soft.emit(p, v, C(R() > 0.35 ? 0xf4fdff : 0xbfeaf5), { life: rnd(0.55, 1.15), size: rnd(0.22, 0.62) * k, end: 0.12, alpha: 0.95, gravity: 24, drag: 0.35 });
      }
      for (let i = 0; i < 46 * k; i++) {             // the jet up the middle
        p.set(at.x + rnd(-0.5, 0.5), at.y, at.z + rnd(-0.5, 0.5));
        set(v, rnd(-1.6, 1.6), rnd(9, 19) * k, rnd(-1.6, 1.6)); push(1);
        soft.emit(p, v, C(0xffffff), { life: rnd(0.6, 1.25), size: rnd(0.4, 1.0) * k, end: 0.2, alpha: 0.9, gravity: 23 });
      }
      for (let i = 0; i < 26 * k; i++) {             // mist that hangs and spreads
        const a = rnd(0, Math.PI * 2);
        p.set(at.x + Math.cos(a) * rnd(0, 2), at.y + rnd(0.2, 1.6), at.z + Math.sin(a) * rnd(0, 2));
        set(v, Math.cos(a) * rnd(1, 4), rnd(1.5, 6) * k, Math.sin(a) * rnd(1, 4)); push(0.55);
        soft.emit(p, v, C(0xe6f8fc), { life: rnd(0.5, 1.1), size: rnd(0.8, 1.6) * k, end: rnd(2.6, 4.6) * k, alpha: 0.26, gravity: 3, drag: 1.6 });
      }
    },
    /** Foam and drops rushing past the camera as it breaks the surface. */
    lens(camera, forward, speed) {
      for (let i = 0; i < 46; i++) {
        p.set(rnd(-2.6, 2.6), rnd(-1.6, 1.6), -rnd(3, 9)).applyQuaternion(camera.quaternion).add(camera.position);
        v.copy(forward).multiplyScalar(speed * rnd(0.35, 0.8)); v.x += rnd(-3, 3); v.y += rnd(-2, 4); v.z += rnd(-3, 3);
        const big = R() > 0.6;
        soft.emit(p, v, C(0xeefbff), { life: rnd(0.16, 0.42), size: big ? rnd(0.7, 1.5) : rnd(0.08, 0.22), end: big ? rnd(1.6, 2.6) : 0.05, alpha: big ? 0.3 : 0.85, gravity: 5 });
      }
    },
    /** A flat ring that grows out from a point, for take-offs. */
    ring(at, up, hex, radius, alpha) { hoops.start(at, up, hex, radius, alpha); },
    spray(at, forward, speed) {
      p.set(at.x + rnd(-5, 5), at.y + rnd(-1.5, 0.5), at.z + rnd(-5, 5));
      v.copy(forward).multiplyScalar(speed * 0.5); v.y += rnd(0, 4);
      soft.emit(p, v, C(0xf3fcff), { life: rnd(0.25, 0.6), size: rnd(0.08, 0.3), end: 0.04, alpha: 0.7, gravity: 6 });
    },
    update(dt, camera, viewHeight, carVel) {
      const scale = viewHeight / (2 * Math.tan((camera.fov * Math.PI) / 360));
      glow.uniforms.scale.value = soft.uniforms.scale.value = scale;
      glow.update(dt); soft.update(dt); blocks.update(dt); hoops.update(dt); water.update(dt);
      for (const t of skids) t.update();
      for (const t of vapour) t.update();
      // wrap the specks into a box around the camera so there are always some flying past
      for (let i = 0; i < count; i++) {
        for (let a = 0; a < 3; a++) {
          const c = a === 0 ? camera.position.x : a === 1 ? camera.position.y : camera.position.z;
          speckPos[i * 3 + a] = c - box / 2 + ((((specks[i * 3 + a] - c) % box) + box) % box);
        }
      }
      speckGeo.attributes.position.needsUpdate = true;
    },
    clear() { glow.clear(); soft.clear(); blocks.clear(); hoops.clear(); water.clear(); for (const t of skids) t.clear(); for (const t of vapour) t.clear(); },
  };
}
