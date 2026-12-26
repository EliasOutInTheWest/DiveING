import * as THREE from 'three';
import { bands, BIKE_LOOP, BOAT_ROUTE, heightAt, LEVEL_COLORS, MIN_LEVEL, PLACES, SIZE, TRAIL } from '@/lib/island';

// The 3D relief model of the start page: an island cut out of layers, like a map model made of card.
// Plain three.js, no React. The hero creates it, tells it which activity is open, and disposes it.

const STEP = 0.4; // thickness of one layer
const FLOOR = (MIN_LEVEL - 1) * STEP;
const INK = '#0e2a3f';
const MAGENTA = '#d0157f';

export type Mood = {
  sky: string; // page colour behind the model
  ink: string; // colour of the words on it
  sun: string;
  sunPower: number;
  sunFrom: [number, number, number];
  ambient: string;
  ambientPower: number;
  water: string;
  lamp: number; // light inside the tent
  cam: [number, number, number];
  look: [number, number, number];
  camTall: number; // how much further away on tall phone screens
};

export const MOODS: Record<string, Mood> = {
  diving: { sky: '#8fd3ea', ink: '#0e2a3f', sun: '#ffffff', sunPower: 2.3, sunFrom: [6, 14, 10], ambient: '#d8f1ff', ambientPower: 1.7, water: '#1c86b4', lamp: 0, cam: [-7.5, 2.6, 27.5], look: [-3.4, -0.5, 5.5], camTall: 1.25 },
  hiking: { sky: '#d5e8a6', ink: '#17301c', sun: '#fff6dc', sunPower: 2.7, sunFrom: [-9, 12, 5], ambient: '#e8f3e0', ambientPower: 1.35, water: '#2f97c2', lamp: 0, cam: [-13, 11.5, 14], look: [-3.8, 2.2, -4.2], camTall: 1.35 },
  camping: { sky: '#1d2a57', ink: '#fff3d6', sun: '#8ea6ff', sunPower: 1.1, sunFrom: [8, 12, -4], ambient: '#5a6fc0', ambientPower: 1.15, water: '#21528c', lamp: 1, cam: [-15.5, 7.2, 16], look: [-6.2, 2.1, -0.4], camTall: 1.3 },
  biking: { sky: '#ffc94d', ink: '#3a2206', sun: '#ffe0a0', sunPower: 3, sunFrom: [12, 7, 6], ambient: '#ffe9c0', ambientPower: 1.25, water: '#2c90b4', lamp: 0, cam: [4.5, 14.5, 15.5], look: [0.2, 3, -2.6], camTall: 1.3 },
  climbing: { sky: '#f7a48b', ink: '#41110a', sun: '#fff0dd', sunPower: 2.8, sunFrom: [-4, 10, 12], ambient: '#ffe3da', ambientPower: 1.3, water: '#2b8fb8', lamp: 0, cam: [13.5, 9.5, 13], look: [4.2, 3.5, -4.6], camTall: 1.3 },
  paddling: { sky: '#bfe8dc', ink: '#0b3a35', sun: '#fffbe8', sunPower: 2.3, sunFrom: [10, 11, 9], ambient: '#e4faf3', ambientPower: 1.6, water: '#2aa1b4', lamp: 0, cam: [15.5, 10.5, 18.5], look: [4.6, 2.2, 2.2], camTall: 1.3 },
};

const top = (x: number, z: number) => Math.max(MIN_LEVEL - 1, Math.floor(heightAt(x, z) + 0.0001)) * STEP;
const lambert = (color: string, extra: THREE.MeshLambertMaterialParameters = {}) => new THREE.MeshLambertMaterial({ color, ...extra });

function curveOf(points: [number, number][], lift: number, closed = false, onWater = false) {
  return new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, onWater ? lift : 0, z)), closed);
}

export type IslandHandle = {
  go: (activity: string) => void;
  resize: () => void;
  setVisible: (v: boolean) => void;
  dispose: () => void;
};

type Options = {
  canvas: HTMLCanvasElement;
  host: HTMLElement; // gets the sky colour as --sky-3d
  pins: Map<string, HTMLElement>; // the HTML pins that float over the places
  start: string;
  still: boolean; // reduced motion: jump instead of fly, nothing moves by itself
};

export function createIsland({ canvas, host, pins, start, still }: Options): IslandHandle {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 120);
  const world = new THREE.Group();
  scene.add(world);

  const ambient = new THREE.HemisphereLight('#ffffff', '#7f8f88', 1.4);
  scene.add(ambient);
  const sun = new THREE.DirectionalLight('#ffffff', 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 50 });
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  // ---------- the layers ----------
  const lineMat = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.28 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(SIZE, STEP, SIZE), lambert('#164f70'));
  base.position.y = FLOOR - STEP / 2;
  world.add(base);
  for (const band of bands(110)) {
    const shapes: THREE.Shape[] = [];
    const lines: number[] = [];
    for (const poly of band.polygons) {
      poly.forEach((ring, i) => {
        const pts = ring.map(([x, z]) => new THREE.Vector2(x, -z));
        if (i === 0) shapes.push(new THREE.Shape(pts));
        else shapes[shapes.length - 1].holes.push(new THREE.Path(pts));
        for (let k = 0; k < ring.length - 1; k++) {
          const a = ring[k];
          const b = ring[k + 1];
          lines.push(a[0], 0, a[1], b[0], 0, b[1]);
        }
      });
    }
    const geo = new THREE.ExtrudeGeometry(shapes, { depth: STEP, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, lambert(LEVEL_COLORS[band.level]));
    mesh.position.y = (band.level - 1) * STEP;
    mesh.castShadow = band.level > 0;
    mesh.receiveShadow = true;
    world.add(mesh);
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
    const outline = new THREE.LineSegments(lg, lineMat);
    outline.position.y = band.level * STEP + 0.012;
    world.add(outline);
  }

  // ---------- the sea: a block of water you can look into from the side ----------
  const WATER_Y = -0.1;
  const waterMat = new THREE.MeshLambertMaterial({ color: '#1c86b4', transparent: true, opacity: 0.4, depthWrite: false });
  const surfaceGeo = new THREE.PlaneGeometry(SIZE, SIZE, 44, 44).rotateX(-Math.PI / 2);
  const surface = new THREE.Mesh(surfaceGeo, waterMat);
  surface.position.y = WATER_Y;
  surface.renderOrder = 2;
  world.add(surface);
  const glassMat = new THREE.MeshBasicMaterial({ color: '#1c86b4', transparent: true, opacity: 0.2, depthWrite: false });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, WATER_Y - FLOOR), glassMat);
  front.position.set(0, (WATER_Y + FLOOR) / 2, SIZE / 2);
  front.renderOrder = 3;
  world.add(front);
  const rim = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-SIZE / 2, WATER_Y, SIZE / 2), new THREE.Vector3(SIZE / 2, WATER_Y, SIZE / 2)]), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9 }));
  rim.renderOrder = 4;
  world.add(rim);

  const solid = (geo: THREE.BufferGeometry, color: string, x = 0, y = 0, z = 0, shadow = true) => {
    const m = new THREE.Mesh(geo, lambert(color));
    m.position.set(x, y, z);
    m.castShadow = shadow;
    return m;
  };

  // ---------- trees ----------
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const spots: [number, number, number][] = [];
  for (let tries = 0; tries < 2600 && spots.length < 230; tries++) {
    const x = (rnd() - 0.5) * 19;
    const z = (rnd() - 0.5) * 19;
    const h = heightAt(x, z);
    if (h < 1.15 || h > 4.8) continue;
    // forests grow in patches
    if (Math.sin(x * 0.9 + 1) + Math.sin(z * 1.1 - x * 0.4) < 0.15) continue;
    const near = (px: number, pz: number, r: number) => (x - px) ** 2 + (z - pz) ** 2 < r * r;
    if (near(PLACES.camping.x, PLACES.camping.z, 1.2) || near(4.3, -3.6, 1.9)) continue;
    if ([...TRAIL, ...BIKE_LOOP].some(([px, pz]) => near(px, pz, 0.55))) continue;
    if (spots.some(([a, , b]) => (a - x) ** 2 + (b - z) ** 2 < 0.13)) continue;
    spots.push([x, top(x, z), z]);
  }
  const treeMat = lambert('#ffffff');
  const crowns = [
    { g: new THREE.ConeGeometry(0.24, 0.5, 7), y: 0.38 },
    { g: new THREE.ConeGeometry(0.17, 0.42, 7), y: 0.68 },
  ].map(({ g, y }) => {
    const im = new THREE.InstancedMesh(g, treeMat, spots.length);
    im.castShadow = true;
    const m = new THREE.Matrix4();
    seed = 5;
    spots.forEach(([x, h, z], i) => {
      const s = 0.8 + rnd() * 0.6;
      m.makeScale(s, s, s).setPosition(x, h + y * s, z);
      im.setMatrixAt(i, m);
      im.setColorAt(i, new THREE.Color(['#2c6a45', '#357a4c', '#245a3f'][i % 3]));
    });
    world.add(im);
    return im;
  });
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.04, 0.05, 0.2, 5), lambert('#6b4a2c'), spots.length);
  spots.forEach(([x, h, z], i) => trunks.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, h + 0.08, z)));
  world.add(trunks);

  // ---------- routes: magenta dashes, like the tracks on a sea chart ----------
  const dashMat = new THREE.MeshBasicMaterial({ color: MAGENTA });
  function dashes(points: [number, number][], every: number, closed: boolean, water: boolean) {
    const c = curveOf(points, 0, closed);
    const n = Math.round(c.getLength() / every);
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.075, 0.03, every * 0.55), dashMat, n);
    const o = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      const p = c.getPointAt((i + 0.5) / n);
      const t = c.getTangentAt((i + 0.5) / n);
      o.position.set(p.x, water ? WATER_Y + 0.07 : top(p.x, p.z) + 0.03, p.z);
      o.rotation.y = Math.atan2(t.x, t.z);
      o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
    }
    im.renderOrder = 5;
    world.add(im);
    return c;
  }
  dashes(TRAIL, 0.26, false, false);
  const bikeCurve = dashes(BIKE_LOOP, 0.26, true, false);
  dashes(BOAT_ROUTE, 0.3, false, true);

  // a small figure: legs, body, head
  function person(shirt: string, s = 1) {
    const p = new THREE.Group();
    p.add(solid(new THREE.CylinderGeometry(0.06, 0.05, 0.2, 6), INK, 0, 0.1, 0), solid(new THREE.CapsuleGeometry(0.075, 0.13, 3, 8), shirt, 0, 0.28, 0), solid(new THREE.SphereGeometry(0.068, 10, 8), '#f0c39b', 0, 0.45, 0));
    p.scale.setScalar(s);
    return p;
  }

  // ---------- hiking: summit flag + hikers ----------
  const summitY = top(-4.2, -5.2);
  const pole = solid(new THREE.CylinderGeometry(0.022, 0.022, 1.1, 6), INK, -4.2, summitY + 0.55, -5.3);
  const flagGeo = new THREE.PlaneGeometry(0.55, 0.32, 8, 1).translate(0.275, 0, 0);
  const flag = new THREE.Mesh(flagGeo, new THREE.MeshLambertMaterial({ color: MAGENTA, side: THREE.DoubleSide }));
  flag.position.set(-4.2, summitY + 0.92, -5.3);
  world.add(pole, flag);
  const h1 = person('#e2542f', 1.15);
  h1.position.set(-4.55, summitY, -5);
  const h2 = person('#f5c02f', 1.1);
  h2.position.set(-6.3, top(-6.3, -4.1), -4.1);
  const h3 = person('#2d7fc1', 1.1);
  h3.position.set(-7.2, top(-7.2, -2.3), -2.3);
  world.add(h1, h2, h3);

  // ---------- camping: two tents, a fire ----------
  const camp = PLACES.camping;
  const tentGlow = new THREE.MeshLambertMaterial({ color: '#f08a24', emissive: '#ff9a2e', emissiveIntensity: 0, side: THREE.DoubleSide });
  function tent(x: number, z: number, turn: number, s: number, mat: THREE.Material) {
    const shape = new THREE.Shape([new THREE.Vector2(-0.45, 0), new THREE.Vector2(0.45, 0), new THREE.Vector2(0, 0.62)]);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.95, bevelEnabled: false }).translate(0, 0, -0.475);
    const t = new THREE.Group();
    const body = new THREE.Mesh(geo, mat);
    body.castShadow = true;
    const door = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-0.17, 0), new THREE.Vector2(0.17, 0), new THREE.Vector2(0, 0.46)])), new THREE.MeshBasicMaterial({ color: '#5a2a06' }));
    door.position.z = 0.482;
    t.add(body, door);
    t.position.set(x, top(x, z), z);
    t.rotation.y = turn;
    t.scale.setScalar(s);
    world.add(t);
    return door.material as THREE.MeshBasicMaterial;
  }
  const doorA = tent(camp.x, camp.z, -0.35, 1.25, tentGlow);
  tent(camp.x + 1.35, camp.z - 0.35, 0.5, 0.95, lambert('#2f8f8a'));
  const fire = new THREE.Group();
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.32, 7), new THREE.MeshBasicMaterial({ color: '#ffb52e' }));
  flame.position.y = 0.2;
  fire.add(flame, solid(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 5).rotateZ(Math.PI / 2), '#6b4a2c', 0, 0.04, 0), solid(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 5).rotateX(Math.PI / 2), '#6b4a2c', 0, 0.05, 0));
  fire.position.set(camp.x + 0.75, top(camp.x + 0.75, camp.z + 0.75), camp.z + 0.75);
  world.add(fire);
  const lamp = new THREE.PointLight('#ff9d3c', 0, 8, 1.6);
  lamp.position.set(camp.x + 0.6, 1.1, camp.z + 0.9);
  world.add(lamp);
  const camper = person('#d0157f', 1.05);
  camper.position.set(camp.x + 1.2, top(camp.x + 1.2, camp.z + 0.95), camp.z + 0.95);
  world.add(camper);

  // ---------- biking: a rider on the loop ----------
  function bike(shirt: string) {
    const b = new THREE.Group();
    const wheels: THREE.Mesh[] = [];
    for (const z of [-0.24, 0.24]) {
      const w = solid(new THREE.TorusGeometry(0.15, 0.028, 6, 18).rotateY(Math.PI / 2), '#1a1a22', 0, 0.17, z);
      wheels.push(w);
      b.add(w);
    }
    const bar = (a: THREE.Vector3, c: THREE.Vector3) => {
      const d = c.clone().sub(a);
      const m = solid(new THREE.CylinderGeometry(0.02, 0.02, d.length(), 5), '#7b46d1');
      m.position.copy(a).addScaledVector(d, 0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      b.add(m);
    };
    const v = (y: number, z: number) => new THREE.Vector3(0, y, z);
    bar(v(0.17, -0.24), v(0.4, -0.09));
    bar(v(0.4, -0.09), v(0.4, 0.16));
    bar(v(0.4, 0.16), v(0.17, 0.24));
    bar(v(0.17, -0.02), v(0.4, 0.16));
    bar(v(0.17, -0.24), v(0.17, -0.02));
    const torso = solid(new THREE.CapsuleGeometry(0.075, 0.18, 3, 8), shirt, 0, 0.62, 0.0);
    torso.rotation.x = 0.7;
    b.add(torso, solid(new THREE.SphereGeometry(0.085, 10, 8), '#ffffff', 0, 0.79, 0.16), solid(new THREE.CylinderGeometry(0.04, 0.035, 0.3, 6), INK, 0.05, 0.36, -0.02));
    b.scale.setScalar(1.25);
    world.add(b);
    return b;
  }
  const riders = [bike('#e2542f'), bike('#0a6fa8')];

  // ---------- climbing: a rock face with rope and climbers ----------
  const wall = new THREE.Group();
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.25, 0), new THREE.MeshLambertMaterial({ color: '#c98667', flatShading: true }));
  rock.scale.set(1.15, 1.75, 0.75);
  rock.rotation.set(0.05, 0.5, 0.04);
  rock.castShadow = rock.receiveShadow = true;
  const rock2 = rock.clone();
  rock2.scale.set(0.8, 1.15, 0.6);
  rock2.position.set(1.35, -0.55, 0.1);
  rock2.rotation.y = 1.4;
  const rock3 = rock.clone();
  rock3.scale.set(0.7, 0.8, 0.6);
  rock3.position.set(-1.3, -0.9, 0.15);
  wall.add(rock, rock2, rock3);
  const crag = PLACES.climbing;
  wall.position.set(crag.x, top(crag.x, crag.z) + 1.2, crag.z);
  const rope = solid(new THREE.CylinderGeometry(0.02, 0.02, 2.6, 5), MAGENTA, 0.12, 0.35, 0.98, false);
  wall.add(rope);
  const climber = new THREE.Group();
  climber.add(solid(new THREE.CapsuleGeometry(0.08, 0.16, 3, 8), '#0a6fa8', 0, 0.05, 0), solid(new THREE.SphereGeometry(0.085, 10, 8), '#f5c02f', 0, 0.26, 0));
  for (const [x, y, r] of [[-0.13, 0.2, 0.6], [0.13, 0.24, -0.5], [-0.09, -0.16, -0.5], [0.11, -0.13, 0.7]]) {
    const limb = solid(new THREE.CapsuleGeometry(0.028, 0.16, 2, 5), '#f0c39b', x, y, 0);
    limb.rotation.z = r;
    climber.add(limb);
  }
  climber.position.set(0.12, 0, 1.06);
  climber.scale.setScalar(1.25);
  wall.add(climber);
  world.add(wall);
  const belayer = person('#2f7a2e', 1.15);
  belayer.position.set(crag.x + 0.3, top(crag.x + 0.3, crag.z + 1.75), crag.z + 1.75);
  world.add(belayer);

  // ---------- paddling ----------
  function kayak(color: string) {
    const k = new THREE.Group();
    const hull = solid(new THREE.SphereGeometry(0.5, 14, 8), color, 0, 0.02, 0);
    hull.scale.set(0.3, 0.2, 1.25);
    const body = solid(new THREE.CapsuleGeometry(0.075, 0.12, 3, 8), '#f5c02f', 0, 0.2, 0);
    const head = solid(new THREE.SphereGeometry(0.07, 10, 8), '#f0c39b', 0, 0.38, 0);
    const paddle = new THREE.Group();
    paddle.add(solid(new THREE.CylinderGeometry(0.014, 0.014, 0.95, 5).rotateZ(Math.PI / 2), INK));
    for (const s of [-1, 1]) paddle.add(solid(new THREE.BoxGeometry(0.16, 0.02, 0.09), '#ffffff', s * 0.5, 0, 0));
    paddle.position.set(0, 0.25, 0.12);
    k.add(hull, body, head, paddle);
    k.scale.setScalar(1.25);
    world.add(k);
    return { k, paddle };
  }
  const kayaks = [kayak('#d8362a'), kayak('#ff9a1f')];

  // ---------- diving: boat, divers, fish, coral, kelp ----------
  const boat = new THREE.Group();
  const hullShape = new THREE.Shape([new THREE.Vector2(-0.3, -0.75), new THREE.Vector2(0.3, -0.75), new THREE.Vector2(0.32, 0.3), new THREE.Vector2(0, 1), new THREE.Vector2(-0.32, 0.3)]);
  const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(hullShape, { depth: 0.26, bevelEnabled: false }).rotateX(Math.PI / 2), lambert('#ffffff'));
  hull.position.y = 0.24;
  hull.castShadow = true;
  boat.add(hull, solid(new THREE.BoxGeometry(0.4, 0.3, 0.45), '#e2542f', 0, 0.38, -0.1), solid(new THREE.BoxGeometry(0.46, 0.04, 0.55), INK, 0, 0.55, -0.1), solid(new THREE.CylinderGeometry(0.012, 0.012, 0.6, 5), INK, 0, 0.8, -0.3));
  // the "diver down" flag
  boat.add(solid(new THREE.BoxGeometry(0.02, 0.22, 0.32), '#d8262a', 0, 0.98, -0.46), solid(new THREE.BoxGeometry(0.024, 0.06, 0.34), '#ffffff', 0, 0.98, -0.46));
  boat.scale.setScalar(1.2);
  boat.position.set(-0.9, WATER_Y, 7.4);
  boat.rotation.y = -1.25;
  world.add(boat);

  function diver(color: string) {
    const d = new THREE.Group();
    const b = solid(new THREE.CapsuleGeometry(0.085, 0.3, 3, 8).rotateZ(Math.PI / 2), '#16202b', 0, 0, 0, false);
    const tank = solid(new THREE.CapsuleGeometry(0.055, 0.2, 3, 8).rotateZ(Math.PI / 2), color, 0.02, 0.11, 0, false);
    const head = solid(new THREE.SphereGeometry(0.085, 10, 8), '#16202b', 0.3, 0.03, 0, false);
    const mask = solid(new THREE.BoxGeometry(0.05, 0.07, 0.12), '#f5c02f', 0.375, 0.03, 0, false);
    const fins: THREE.Mesh[] = [];
    for (const z of [-0.05, 0.05]) {
      const f = solid(new THREE.BoxGeometry(0.42, 0.025, 0.07).translate(-0.2, 0, 0), color, -0.24, 0, z, false);
      fins.push(f);
      d.add(f);
    }
    d.add(b, tank, head, mask);
    d.scale.setScalar(1.35);
    world.add(d);
    return { d, fins };
  }
  const divers = [diver('#f5c02f'), diver('#ff5a3c')];
  const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 }), 22);
  bubbles.renderOrder = 4;
  world.add(bubbles);

  const fishGeo = new THREE.ConeGeometry(0.07, 0.26, 5).rotateZ(-Math.PI / 2);
  const tailGeo = new THREE.ConeGeometry(0.06, 0.1, 4).rotateZ(-Math.PI / 2).translate(-0.16, 0, 0);
  const FISH = 34;
  const fishMat = new THREE.MeshLambertMaterial({ color: '#ffffff' });
  const fish = [fishGeo, tailGeo].map((geo) => {
    const im = new THREE.InstancedMesh(geo, fishMat, FISH);
    for (let i = 0; i < FISH; i++) im.setColorAt(i, new THREE.Color(i < 20 ? '#ffd23f' : i < 28 ? '#ff7a45' : '#ffffff'));
    im.frustumCulled = false;
    world.add(im);
    return im;
  });

  seed = 77;
  const coral = ['#ff5d73', '#ff8f3f', '#e84a9b', '#ffd23f'];
  for (let i = 0; i < 46; i++) {
    const x = -7.5 + rnd() * 9.5;
    const z = 5.4 + rnd() * 4.2;
    const h = heightAt(x, z);
    if (h > -1.8 || h < -5.8) continue;
    const c = new THREE.Group();
    const color = coral[i % 4];
    if (i % 3 === 0) c.add(solid(new THREE.SphereGeometry(0.17, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), color, 0, 0, 0, false));
    else
      for (let k = 0; k < 4; k++) {
        const br = solid(new THREE.CylinderGeometry(0.03, 0.045, 0.38, 5).translate(0, 0.19, 0), color, 0, 0, 0, false);
        br.rotation.set((rnd() - 0.5) * 1.1, 0, (rnd() - 0.5) * 1.1);
        c.add(br);
      }
    c.scale.setScalar(0.8 + rnd() * 0.7);
    c.position.set(x, top(x, z), z);
    world.add(c);
  }
  const kelp: THREE.Mesh[] = [];
  for (let i = 0; i < 26; i++) {
    const x = i < 13 ? -9.4 + rnd() * 3 : 1.5 + rnd() * 3.5;
    const z = 6.6 + rnd() * 2.9;
    const y = top(x, z);
    const len = Math.min(1.9, WATER_Y - 0.12 - y) * (0.7 + rnd() * 0.3);
    if (len < 0.5) continue;
    const k = solid(new THREE.BoxGeometry(0.09, len, 0.03).translate(0, len / 2, 0), '#3d9b5b', x, y, z, false);
    k.rotation.y = rnd() * 3;
    kelp.push(k);
    world.add(k);
  }

  // clouds for the high places
  const cloudMat = new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.92 });
  const clouds = [[-7.6, 4.3, -7.2, 1], [1.6, 4.9, -8.4, 0.8], [8.3, 4.2, -6, 0.9]].map(([x, y, z, s]) => {
    const c = new THREE.Group();
    for (const [dx, dy, r] of [[-0.55, 0, 0.38], [0, 0.14, 0.52], [0.58, 0, 0.4], [1, -0.05, 0.25]]) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), cloudMat);
      m.position.set(dx, dy, 0);
      c.add(m);
    }
    c.scale.setScalar(s);
    c.position.set(x, y, z);
    c.userData.x = x;
    world.add(c);
    return c;
  });

  // ---------- moods and camera flights ----------
  type Num = { cam: THREE.Vector3; look: THREE.Vector3; sky: THREE.Color; ink: THREE.Color; sun: THREE.Color; amb: THREE.Color; water: THREE.Color; from: THREE.Vector3; sunP: number; ambP: number; lamp: number; tall: number };
  const read = (m: Mood): Num => ({
    cam: new THREE.Vector3(...m.cam), look: new THREE.Vector3(...m.look), sky: new THREE.Color(m.sky), ink: new THREE.Color(m.ink), sun: new THREE.Color(m.sun), amb: new THREE.Color(m.ambient),
    water: new THREE.Color(m.water), from: new THREE.Vector3(...m.sunFrom), sunP: m.sunPower, ambP: m.ambientPower, lamp: m.lamp, tall: m.camTall,
  });
  let from = read(MOODS[start]);
  let to = read(MOODS[start]);
  const now = read(MOODS[start]);
  let flight = 1; // 0..1
  let activity = start;
  let w = 1;
  let h = 1;
  let yaw = 0;
  let yawGoal = 0;
  let mx = 0;
  let my = 0;

  function mix(t: number) {
    const e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
    now.cam.lerpVectors(from.cam, to.cam, e);
    now.cam.y += Math.sin(e * Math.PI) * from.cam.distanceTo(to.cam) * 0.16; // fly in an arc
    now.look.lerpVectors(from.look, to.look, e);
    now.sky.lerpColors(from.sky, to.sky, e);
    now.sun.lerpColors(from.sun, to.sun, e);
    now.amb.lerpColors(from.amb, to.amb, e);
    now.water.lerpColors(from.water, to.water, e);
    now.from.lerpVectors(from.from, to.from, e);
    now.sunP = from.sunP + (to.sunP - from.sunP) * e;
    now.ambP = from.ambP + (to.ambP - from.ambP) * e;
    now.lamp = from.lamp + (to.lamp - from.lamp) * e;
    now.tall = from.tall + (to.tall - from.tall) * e;
    sun.color.copy(now.sun);
    sun.intensity = now.sunP;
    sun.position.copy(now.from).multiplyScalar(1.5);
    ambient.color.copy(now.amb);
    ambient.intensity = now.ambP;
    waterMat.color.copy(now.water);
    glassMat.color.copy(now.water);
    lamp.intensity = now.lamp * 26;
    tentGlow.emissiveIntensity = now.lamp * 0.85;
    doorA.color.set('#5a2a06').lerp(new THREE.Color('#ffe08a'), now.lamp);
    host.style.setProperty('--sky-3d', `#${now.sky.getHexString()}`);
    renderer.shadowMap.needsUpdate = true;
  }

  function resize() {
    const r = canvas.parentElement!.getBoundingClientRect();
    w = Math.max(1, r.width);
    h = Math.max(1, r.height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w < 700 ? 1.75 : 1.6));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    draw(last);
  }

  const dummy = new THREE.Object3D();
  const v3 = new THREE.Vector3();
  function animate(t: number) {
    // water
    const pos = surfaceGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, 0.035 * Math.sin(x * 1.7 + t * 1.3) + 0.03 * Math.sin(z * 2.1 - t * 1.1 + x));
    }
    pos.needsUpdate = true;
    // flag, fire, boat, clouds
    const fp = flagGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < fp.count; i++) fp.setZ(i, Math.sin(fp.getX(i) * 9 - t * 6) * 0.07 * (fp.getX(i) / 0.55));
    fp.needsUpdate = true;
    flame.scale.set(1, 1 + 0.25 * Math.sin(t * 11) + 0.12 * Math.sin(t * 23), 1);
    lamp.intensity = now.lamp * (24 + 3 * Math.sin(t * 9));
    boat.position.y = WATER_Y + 0.03 * Math.sin(t * 1.4);
    boat.rotation.z = 0.05 * Math.sin(t * 1.1);
    clouds.forEach((c, i) => (c.position.x = c.userData.x + Math.sin(t * 0.12 + i * 2) * 0.9));
    // riders follow the ground, smoothed over the steps
    riders.forEach((r, i) => {
      const u = (t * 0.045 + i * 0.12) % 1;
      const p = bikeCurve.getPointAt(u);
      const a = bikeCurve.getPointAt((u + 0.02) % 1);
      const y = (Math.max(top(p.x, p.z), top(a.x, a.z)) + top(p.x, p.z)) / 2;
      r.position.set(p.x, r.position.y ? r.position.y + (y - r.position.y) * 0.2 : y, p.z);
      r.rotation.y = Math.atan2(a.x - p.x, a.z - p.z);
    });
    // climber goes up and comes back down
    const c = (Math.sin(t * 0.35) + 1) / 2;
    climber.position.y = -0.75 + c * 1.5;
    climber.rotation.z = 0.12 * Math.sin(t * 2.4);
    // kayaks
    kayaks.forEach(({ k, paddle }, i) => {
      const a = t * 0.16 + i * 0.75;
      k.position.set(5.2 + Math.cos(a) * 0.95, WATER_Y + 0.05, 2 + Math.sin(a) * 1.35);
      k.rotation.y = Math.atan2(-Math.sin(a) * 0.95, Math.cos(a) * 1.35);
      paddle.rotation.z = 0.45 * Math.sin(t * 2.6 + i);
      paddle.rotation.y = 0.35 * Math.cos(t * 2.6 + i);
    });
    // divers
    divers.forEach(({ d, fins }, i) => {
      d.position.set(-3.6 + i * 1.75 + Math.sin(t * 0.22 + i) * 0.55, -0.82 - i * 0.42 + Math.sin(t * 0.7 + i * 2) * 0.07, 8.7 + i * 0.35);
      d.rotation.z = -0.12 + 0.06 * Math.sin(t * 0.7 + i);
      fins.forEach((f, k) => (f.rotation.z = 0.4 * Math.sin(t * 3.4 + k * Math.PI)));
    });
    for (let i = 0; i < 22; i++) {
      const who = divers[i % 2].d.position;
      const u = (t * 0.38 + i / 22) % 1;
      const y = who.y + 0.15 + u * (WATER_Y - who.y - 0.2);
      dummy.position.set(who.x + 0.5 + Math.sin(i * 7 + t * 2) * 0.06 + (i % 5) * 0.02, y, who.z);
      dummy.scale.setScalar(0.5 + u * 0.8);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      bubbles.setMatrixAt(i, dummy.matrix);
    }
    bubbles.instanceMatrix.needsUpdate = true;
    // fish: a school in front of the reef, some loners
    for (let i = 0; i < FISH; i++) {
      const school = i < 20;
      const a = t * (school ? 0.28 : 0.17 + (i % 4) * 0.03) + (school ? (i % 7) * 0.055 : i * 1.3);
      const rx = school ? 2.6 : 5.2;
      const x = (school ? -4.6 : -1.5) + Math.cos(a) * rx;
      const z = 8.3 + Math.sin(a) * (school ? 0.8 : 1.1) + ((i * 37) % 10) * 0.04;
      const y = (school ? -1.3 : -1.0 - (i % 5) * 0.26) + Math.sin(a * 3 + i) * 0.1 + ((i * 13) % 7) * 0.055;
      dummy.position.set(x, Math.max(y, top(x, z) + 0.2), Math.min(9.75, z));
      dummy.rotation.set(0, Math.atan2(-Math.cos(a) * 0.9, -Math.sin(a) * rx), 0);
      dummy.scale.setScalar(school ? 1 : 1.5);
      dummy.updateMatrix();
      fish.forEach((im) => im.setMatrixAt(i, dummy.matrix));
    }
    fish.forEach((im) => (im.instanceMatrix.needsUpdate = true));
    kelp.forEach((k, i) => (k.rotation.z = 0.13 * Math.sin(t * 0.9 + i)));
  }

  function draw(t: number) {
    const tall = h > w * 1.05;
    const wide = Math.max(1, 1.55 / Math.max(0.6, w / h)); // narrower windows step back
    const dist = tall ? now.tall * Math.min(1.35, 0.78 / (w / h) + 0.35) : Math.min(1.35, wide);
    const sway = still ? 0 : Math.sin(t * 0.22) * 0.045;
    const angle = yaw + sway + mx * 0.05;
    v3.copy(now.cam).sub(now.look).multiplyScalar(dist);
    v3.applyAxisAngle(THREE.Object3D.DEFAULT_UP, angle);
    camera.position.copy(now.look).add(v3);
    camera.position.y += my * -0.35;
    camera.lookAt(now.look);
    // leave room for the words: at the left on wide screens, at the top on phones
    if (tall) camera.setViewOffset(w, h, 0, -h * 0.17, w, h);
    else camera.setViewOffset(w, h, -w * 0.19, -h * 0.02, w, h);
    renderer.render(scene, camera);
    // the HTML pins
    for (const [id, el] of pins) {
      const p = PLACES[id];
      const lift: Record<string, number> = { hiking: 1.5, climbing: 3.6, camping: 1.15, biking: 1.2, paddling: 0.95, diving: 0.3 };
      v3.set(p.x, (id === 'diving' || id === 'paddling' ? 0 : top(p.x, p.z)) + (lift[id] ?? 1), p.z).project(camera);
      const x = ((v3.x + 1) / 2) * w;
      const y = ((1 - v3.y) / 2) * h;
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      el.dataset.off = v3.z > 1 || x < 8 || x > w - 8 || y < (tall ? h * 0.36 : 60) || y > h - 8 ? 'true' : 'false';
    }
  }

  // ---------- the loop ----------
  let raf = 0;
  let visible = true;
  let prev = performance.now();
  let last = 8; // seconds of the little world
  function frame(ms: number) {
    raf = 0;
    const dt = Math.min(0.05, (ms - prev) / 1000);
    prev = ms;
    last += dt;
    if (flight < 1) {
      flight = Math.min(1, flight + dt / 2.1);
      mix(flight);
    }
    yaw += (yawGoal - yaw) * 0.09;
    animate(last);
    draw(last);
    if (visible && !still) raf = requestAnimationFrame(frame);
  }
  const wake = () => {
    if (!raf && visible) {
      prev = performance.now();
      raf = requestAnimationFrame(frame);
    }
  };

  // turn the model: drag sideways, or move the mouse a little
  let dragFrom: number | null = null;
  const down = (e: PointerEvent) => {
    dragFrom = e.clientX;
    canvas.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (dragFrom !== null) {
      yawGoal = Math.max(-1.1, Math.min(1.1, yawGoal - (e.clientX - dragFrom) * 0.005));
      dragFrom = e.clientX;
      if (still) {
        yaw = yawGoal;
        draw(last);
      }
    } else if (e.pointerType === 'mouse' && !still) {
      const r = canvas.getBoundingClientRect();
      mx = ((e.clientX - r.left) / r.width) * 2 - 1;
      my = ((e.clientY - r.top) / r.height) * 2 - 1;
    }
  };
  const up = () => (dragFrom = null);
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);

  mix(1);
  animate(last);
  resize();
  wake();

  return {
    go(next) {
      if (next === activity || !MOODS[next]) return;
      activity = next;
      from = { ...now, cam: now.cam.clone(), look: now.look.clone(), sky: now.sky.clone(), ink: now.ink.clone(), sun: now.sun.clone(), amb: now.amb.clone(), water: now.water.clone(), from: now.from.clone() };
      to = read(MOODS[next]);
      yawGoal = 0;
      flight = 0;
      if (still) {
        flight = 1;
        yaw = 0;
        mix(1);
        draw(last);
      }
    },
    resize,
    setVisible(v) {
      visible = v;
      if (v && !still) wake();
    },
    dispose() {
      visible = false;
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((q) => q.dispose());
        else mat?.dispose();
      });
      crowns.forEach((c) => c.dispose());
      sun.shadow.map?.dispose();
      renderer.dispose();
    },
  };
}
