import * as THREE from "three";
import { envelopePose } from "./envelopeMotion";

export interface EnvelopeScene { open(reduced: boolean): void; dispose(): void }

/** Procedural paper geometry and grain. Owns all WebGL resources and observers. */
export function createEnvelopeScene(host: HTMLElement): EnvelopeScene | null {
  if (!window.WebGLRenderingContext) return null;
  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { return null; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.4;
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
  camera.position.set(0, 0.25, 10.5);
  camera.lookAt(0, 0.15, 0);
  const textures: THREE.Texture[] = [];
  const paper = document.createElement("canvas"); paper.width = paper.height = 1024;
  const ctx = paper.getContext("2d")!;
  ctx.fillStyle = "#101113"; ctx.fillRect(0, 0, 1024, 1024);
  let seed = 47;
  const random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  for (let i = 0; i < 110000; i++) {
    const x = random() * 1024, y = random() * 1024;
    const gold = random() > 0.74 + Math.sin(x * 0.018 + Math.sin(y * 0.007) * 2) * 0.15;
    ctx.fillStyle = gold ? `rgba(185,143,65,${0.1 + random() * 0.5})` : `rgba(160,163,166,${random() * 0.15})`;
    ctx.fillRect(x, y, random() * 1.7 + 0.3, random() * 2 + 0.3);
  }
  const grain = new THREE.CanvasTexture(paper); grain.colorSpace = THREE.SRGBColorSpace; textures.push(grain);
  const outside = new THREE.MeshStandardMaterial({ map: grain, bumpMap: grain, bumpScale: 0.025, roughness: 0.43, metalness: 0.68, side: THREE.DoubleSide });
  const inside = new THREE.MeshStandardMaterial({ color: 0x070708, roughness: 0.95, side: THREE.DoubleSide });
  const envelope = new THREE.Group(); scene.add(envelope);
  envelope.rotation.set(-0.10, -0.13, -0.055);
  function polygon(points: number[][], material: THREE.Material, z: number, parent: THREE.Object3D = envelope) {
    const shape = new THREE.Shape();
    points.forEach(([x, y], index) => index ? shape.lineTo(x, y) : shape.moveTo(x, y)); shape.closePath();
    const geometry = new THREE.ShapeGeometry(shape);
    const positions = geometry.getAttribute("position");
    const uv = geometry.getAttribute("uv");
    for (let i = 0; i < positions.count; i++) uv.setXY(i, (positions.getX(i) + 2.25) / 4.5, (positions.getY(i) + 1.4) / 2.8);
    const mesh = new THREE.Mesh(geometry, material); mesh.position.z = z; parent.add(mesh); return mesh;
  }
  polygon([[-2.25,-1.4],[2.25,-1.4],[2.25,1.4],[-2.25,1.4]], outside, -0.09);
  polygon([[-2.22,-1.37],[2.22,-1.37],[2.22,1.37],[-2.22,1.37]], inside, -0.075);
  polygon([[-2.25,-1.4],[-2.25,1.4],[0.25,-0.35]], outside, 0.13);
  polygon([[2.25,-1.4],[2.25,1.4],[-0.25,-0.35]], outside, 0.14);
  polygon([[-2.25,-1.4],[2.25,-1.4],[2.25,-1.28],[0,0.18],[-2.25,-1.28]], outside, 0.17);
  const hinge = new THREE.Group(); hinge.position.set(0, 1.4, 0.20); envelope.add(hinge);
  polygon([[-2.25,0],[0,-1.73],[2.25,0]], outside, 0, hinge);
  polygon([[-2.25,0],[0,-1.73],[2.25,0]], inside, -0.012, hinge);
  const logoCanvas = document.createElement("canvas"); logoCanvas.width = 1024; logoCanvas.height = 160;
  const logoContext = logoCanvas.getContext("2d")!;
  logoContext.fillStyle = "#f2d58a"; logoContext.font = "500 86px Georgia"; logoContext.fillText("MITODERM", 8, 112);
  const logoTexture = new THREE.CanvasTexture(logoCanvas); logoTexture.colorSpace = THREE.SRGBColorSpace; textures.push(logoTexture);
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 0.21), new THREE.MeshBasicMaterial({ map: logoTexture, transparent: true, depthWrite: false }));
  logo.position.set(-1.35, -1.04, 0.195); envelope.add(logo);
  const cardMaterial = new THREE.MeshStandardMaterial({ color: 0xf6f3ec, roughness: 0.7 });
  const card = new THREE.Mesh(new THREE.BoxGeometry(3.45, 4.3, 0.025), cardMaterial); scene.add(card);
  card.position.z = -0.02; card.rotation.copy(envelope.rotation);
  const ambient = new THREE.AmbientLight(0xd8bd7e, 0.5); scene.add(ambient);
  const key = new THREE.SpotLight(0xffe6b2, 65, 30, 0.55, 0.85, 1.4); key.position.set(-2, 5, 6); scene.add(key); scene.add(key.target);
  const edge = new THREE.PointLight(0xf6f3ec, 18, 20); edge.position.set(4, 1, 2); scene.add(edge);
  const warm = new THREE.PointLight(0xc9a24b, 10, 20); warm.position.set(-4, -1, 3); scene.add(warm);
  let frame = 0, opening: number | null = null, reduced = false, progress = 0, disposed = false;
  const resize = () => {
    const width = host.clientWidth || 640, height = host.clientHeight || 600;
    renderer.setSize(width, height); camera.aspect = width / height;
    camera.position.z = camera.aspect < 0.8 ? 14 : 10.5;
    camera.updateProjectionMatrix();
  };
  resize();
  const render = (now: number) => {
    if (disposed || document.hidden) return;
    if (opening !== null) progress = reduced ? 1 : Math.min((now - opening) / 3400, 1);
    const pose = envelopePose(progress);
    hinge.rotation.x = -pose.flap;
    envelope.position.y = pose.envelopeY;
    card.position.set(0, pose.cardY, pose.cardZ);
    card.scale.y = pose.cardScaleY;
    card.rotation.z = envelope.rotation.z * (1 - progress);
    card.rotation.y = envelope.rotation.y * (1 - progress);
    card.rotation.x = envelope.rotation.x * (1 - progress);
    // The accessible DOM card takes over at the end of the same trajectory.
    card.visible = opening !== null && progress < 0.99;
    renderer.render(scene, camera);
    if (opening !== null && progress < 1) frame = requestAnimationFrame(render);
  };
  const wake = () => { cancelAnimationFrame(frame); if (!document.hidden) frame = requestAnimationFrame(render); };
  const onResize = () => { resize(); wake(); };
  const resizeObserver = new ResizeObserver(onResize); resizeObserver.observe(host);
  document.addEventListener("visibilitychange", wake);
  const onContextLost = (event: Event) => { event.preventDefault(); cancelAnimationFrame(frame); };
  renderer.domElement.addEventListener("webglcontextlost", onContextLost);
  renderer.domElement.addEventListener("webglcontextrestored", wake);
  wake();
  return {
    open(skip) { if (opening !== null) return; reduced = skip; opening = performance.now(); wake(); },
    dispose() {
      disposed = true; cancelAnimationFrame(frame); resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", wake);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      renderer.domElement.removeEventListener("webglcontextrestored", wake);
      const materials = new Set<THREE.Material>();
      scene.traverse((object) => { if (object instanceof THREE.Mesh) { object.geometry.dispose(); const list = Array.isArray(object.material) ? object.material : [object.material]; list.forEach((m) => materials.add(m)); } });
      materials.forEach((m) => m.dispose()); textures.forEach((t) => t.dispose()); renderer.dispose(); renderer.domElement.remove();
    },
  };
}
