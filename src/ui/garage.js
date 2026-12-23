// Pictures for the garage cards, drawn from the real models the first time they are wanted.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildCar, VEHICLES } from '../look/carModel.js';

let cache = null;
// each ride from its most telling side
const ANGLE = { cap: [0.8, 0.36, 0.72], sedan: [0.8, 0.34, 0.6], pickup: [0.66, 0.3, -0.75], suv: [0.66, 0.34, -0.75], integra: [0.7, 0.36, -0.7], jimmy: [0.7, 0.32, -0.72], scooter: [0.95, 0.3, 0.45], bus: [0.8, 0.3, -0.72], subway: [0.8, 0.28, -0.72] };

export function vehiclePictures() { return (cache ||= draw(VEHICLES.map((v) => v.id))); }

/** Pictures of these rides: id -> image address. angle: look from here instead of each ride's own best side. */
export function draw(ids, { angle = null, width = 360, height = 270 } = {}) {
  const out = {};
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    return out;   // no spare graphics context: the cards still have names
  }
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.04);
  const scene = new THREE.Scene();
  scene.environment = env.texture;
  scene.environmentIntensity = 0.62;
  const sun = new THREE.DirectionalLight(0xffffff, 1.5);
  sun.position.set(4, 7, angle && angle[2] > 0 ? 5 : -5);
  scene.add(sun, new THREE.HemisphereLight(0xdfe8ff, 0x3a3440, 0.6));
  const camera = new THREE.PerspectiveCamera(26, width / height, 0.1, 60);
  for (const id of ids) {
    const car = buildCar(id);
    car.animate({ dt: 0.016, speed: 0, steer: -0.5, roll: 0, pitch: 0, squash: 0, fins: false, braking: false });
    // lamps at full game brightness turn orange without the game's bloom
    car.mats.tail.emissiveIntensity = 0.9;
    car.mats.head.emissiveIntensity = 1;
    scene.add(car.group);
    // fitted to the ride
    const size = new THREE.Box3().setFromObject(car.body).union(new THREE.Box3().setFromObject(car.wheels[0].steer));
    const centre = size.getCenter(new THREE.Vector3()), radius = size.getSize(new THREE.Vector3()).length() / 2;
    sun.position.z = Math.sign((angle || ANGLE[id])[2]) * 5;
    camera.position.set(...(angle || ANGLE[id])).normalize().multiplyScalar(radius * 3.55).add(centre);
    camera.lookAt(centre);
    renderer.render(scene, camera);
    out[id] = renderer.domElement.toDataURL('image/png');
    scene.remove(car.group);
    car.dispose();
  }
  env.dispose();
  pmrem.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
  return out;
}
