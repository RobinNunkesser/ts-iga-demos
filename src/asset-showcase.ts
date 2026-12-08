import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { setupEmbedMode } from "./embed";

setupEmbedMode();

interface ModelAsset {
  id: string;
  label: string;
  file: string;
  pipeline: string;
}

interface TextureAsset {
  label: string;
  file: string;
  meta: string;
}

const MODELS: ModelAsset[] = [
  { id: "custom_bomb", label: "Custom Bomb (Blender)", file: "custom_bomb.glb", pipeline: "Blender CLI / bpy" },
  { id: "kingston_speaker_wall", label: "Kingston Speaker Wall", file: "kingston_speaker_wall.glb", pipeline: "Blender CLI • Kingston Theme" },
  { id: "kingston_vinyl_crate", label: "Kingston Vinyl Crate", file: "kingston_vinyl_crate.glb", pipeline: "Blender CLI • Kingston Theme" },
  { id: "negril_palm_wall", label: "Negril Palm Wall", file: "negril_palm_wall.glb", pipeline: "Blender CLI • Negril Theme" },
  { id: "negril_rum_barrel", label: "Negril Rum Barrel", file: "negril_rum_barrel.glb", pipeline: "Blender CLI • Negril Theme" },
  { id: "shibuya_lantern_crate", label: "Shibuya Lantern Crate", file: "shibuya_lantern_crate.glb", pipeline: "Blender CLI • Shibuya Theme" },
  { id: "shibuya_vending_wall", label: "Shibuya Vending Wall", file: "shibuya_vending_wall.glb", pipeline: "Blender CLI • Shibuya Theme" },
];

const TEXTURES: TextureAsset[] = [
  { label: "Schlamm-Boden (MUD)", file: "tile_mud.png", meta: "512×512 PNG • PBR Albedo" },
  { label: "Max Flamme (FULL_FIRE)", file: "token_full_fire.png", meta: "256×256 RGBA • Sticker-Icon" },
  { label: "Fernzünder (REMOTE)", file: "token_remote.png", meta: "256×256 RGBA • Sticker-Icon" },
  { label: "Durchschlag (PIERCE)", file: "token_pierce.png", meta: "256×256 RGBA • Sticker-Icon" },
  { label: "Schutzschild (SHIELD)", file: "token_shield.png", meta: "256×256 RGBA • Sticker-Icon" },
  { label: "Schnecke (SLOW)", file: "token_slow.png", meta: "256×256 RGBA • Sticker-Icon" },
];

const container = document.getElementById("canvas-container")!;
const selectAsset = document.getElementById("select-asset") as HTMLSelectElement;
const toggleWireframe = document.getElementById("toggle-wireframe") as HTMLInputElement;
const toggleRotate = document.getElementById("toggle-rotate") as HTMLInputElement;
const statsBadge = document.getElementById("stats-badge")!;

// --- 2D Gallery Overlay ---
const gallery = document.createElement("div");
gallery.style.cssText = [
  "position:absolute",
  "inset:0",
  "display:none",
  "grid-template-columns:repeat(3, minmax(0, 1fr))",
  "gap:14px",
  "padding:22px",
  "background:radial-gradient(circle at top, #131b2e 0%, #090d16 100%)",
  "overflow:auto",
  "align-content:center",
].join(";");

for (const tex of TEXTURES) {
  const card = document.createElement("div");
  card.style.cssText = [
    "background:rgba(15, 23, 42, 0.85)",
    "border:1px solid rgba(56, 189, 248, 0.25)",
    "border-radius:10px",
    "padding:12px",
    "display:flex",
    "flex-direction:column",
    "align-items:center",
    "gap:8px",
    "text-align:center",
  ].join(";");
  const img = document.createElement("img");
  img.src = `../../assets/yard-bomber/${tex.file}`;
  img.alt = tex.label;
  img.style.cssText = "width:112px;height:112px;object-fit:contain;border-radius:6px;background:rgba(2,6,23,0.6);padding:4px;";
  const title = document.createElement("div");
  title.textContent = tex.label;
  title.style.cssText = "font-weight:700;font-size:0.86rem;color:#f1f5f9;";
  const sub = document.createElement("div");
  sub.textContent = tex.meta;
  sub.style.cssText = "font-size:0.72rem;color:#94a3b8;";
  card.append(img, title, sub);
  gallery.appendChild(card);
}
container.appendChild(gallery);

// --- Three.js Scene ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0f1d);

const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 100);
camera.position.set(2.4, 2.0, 3.0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(container.clientWidth, container.clientHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.autoRotate = true;
controls.autoRotateSpeed = 2.0;

scene.add(new THREE.AmbientLight(0xdbeafe, 0.9));
const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
keyLight.position.set(4, 7, 5);
keyLight.castShadow = true;
scene.add(keyLight);
const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.1);
rimLight.position.set(-4, 3, -4);
scene.add(rimLight);

const grid = new THREE.GridHelper(6, 12, 0x38bdf8, 0x1e293b);
scene.add(grid);

const loader = new GLTFLoader();
let currentRoot: THREE.Object3D | null = null;
let loadSeq = 0;

function applyWireframe(root: THREE.Object3D, wire: boolean): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m && "wireframe" in m) {
          m.wireframe = wire;
        }
      }
    }
  });
}

function computeStats(root: THREE.Object3D): { meshes: number; tris: number } {
  let meshes = 0;
  let tris = 0;
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      meshes += 1;
      const geo = obj.geometry;
      if (geo.index) {
        tris += geo.index.count / 3;
      } else if (geo.attributes.position) {
        tris += geo.attributes.position.count / 3;
      }
    }
  });
  return { meshes, tris: Math.round(tris) };
}

function loadModel(model: ModelAsset): void {
  gallery.style.display = "none";
  renderer.domElement.style.display = "block";
  toggleWireframe.disabled = false;
  toggleRotate.disabled = false;

  const seq = ++loadSeq;
  statsBadge.textContent = "Lade .glb …";
  loader.load(
    `../../assets/yard-bomber/${model.file}`,
    (gltf) => {
      if (seq !== loadSeq) return;
      if (currentRoot) scene.remove(currentRoot);
      const root = gltf.scene;
      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const maxDim = Math.max(size.x, size.y, size.z, 0.001);
      const scale = 1.9 / maxDim;
      root.scale.setScalar(scale);
      root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
      applyWireframe(root, toggleWireframe.checked);
      scene.add(root);
      currentRoot = root;

      const stats = computeStats(root);
      statsBadge.textContent = `${model.pipeline} • ${stats.meshes} Meshes • ${stats.tris} Tris`;
    },
    undefined,
    () => {
      if (seq === loadSeq) statsBadge.textContent = `Fehler beim Laden von ${model.file}`;
    }
  );
}

function showTextures(): void {
  loadSeq++;
  renderer.domElement.style.display = "none";
  gallery.style.display = "grid";
  toggleWireframe.disabled = true;
  toggleRotate.disabled = true;
  statsBadge.textContent = "2D-Pipeline: PNG Albedo & 256×256 Drop-Sprites";
}

function handleSelection(): void {
  const val = selectAsset.value;
  if (val === "textures") {
    showTextures();
    return;
  }
  const found = MODELS.find((m) => m.id === val) ?? MODELS[0];
  loadModel(found);
}

selectAsset.addEventListener("change", handleSelection);
toggleWireframe.addEventListener("change", () => {
  if (currentRoot) applyWireframe(currentRoot, toggleWireframe.checked);
});
toggleRotate.addEventListener("change", () => {
  controls.autoRotate = toggleRotate.checked;
});

window.addEventListener("resize", () => {
  camera.aspect = container.clientWidth / container.clientHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(container.clientWidth, container.clientHeight);
});

handleSelection();

function animate(): void {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();
