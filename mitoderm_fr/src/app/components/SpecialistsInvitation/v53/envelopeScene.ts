import { videoBackdropViewport, VIDEO_VIEWPORT_EVENT } from "@app/scene-animation/video/backdrop";
import { observeSceneVisibility } from "@app/scene-animation/sceneVisibility";
import sceneDocument from './scene.json';
import { readSceneDefinition } from '@app/scene-animation/sceneDocument';
import { applySceneFile } from '@app/scene-animation/sceneFile';
import * as THREE from "three";
import { createScrollSceneOverlay } from "@app/scene-animation/scrollSceneOverlay";
import { createSceneBridge, type SceneEditorAPI } from "@app/scene-animation/sceneBridge";
import { createCardPaperMaterial } from "./cardLighting";
import { createGoldParticles } from "./goldParticles";
import { createFloorGold } from "./floorGold";
import { createFilamentLighting } from "./filamentLighting";
import { createWelcomeGlass } from "./welcomeGlass";
import { createPointerTilt } from "./pointerTilt";
import { createCardFace } from "./cardFace";
import { applyLightSettings, DEFAULT_LIGHT_SETTINGS, type LightSettings } from "./lightSettings";
import { createInteriorGridTexture } from "./interiorPattern";
import { createGoldTrim } from "./goldTrim";
import { createGoldLogoMaterial, LOGO_FONT, paintGoldLogo } from "./goldLogo";
import { updateCardHandoff } from "./cardHandoff";
import { matchCardToForm } from "./cardAlignment";
import { frameStageCamera, restoreArtworkFrame } from "./envelopeViewport";
import { createStageLighting } from "./envelopeLighting";
import { createEnvelopeGeometry } from "./envelopeGeometry";
import { applyEnvelopePose, envelopePose, getCardExtractionHeight, updateCardOcclusion } from "./envelopeMotion";


import { DEFAULT_TEXT_LIGHT, normalizeTextLight, type TextLightSettings } from "./textLightSettings";
import { textFields, lightFields, textColorChannels, patchedTextColor } from './sceneObjectSettings';

export interface EnvelopeScene { editor?: SceneEditorAPI; setTextLight?(settings: TextLightSettings): void; setLight(settings: LightSettings): void; open(reduced: boolean, onSettled: () => void): void; dispose(): void }

/** Procedural paper geometry and grain. Owns all WebGL resources and observers. */
export function createEnvelopeScene(host: HTMLElement, stage: HTMLElement, formCard: HTMLElement): EnvelopeScene | null {
  if (!window.WebGLRenderingContext) return null;
  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { return null; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.4;
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
  camera.position.set(0, 0.25, 10.5);
  camera.lookAt(0, 0.15, 0);
  scene.add(camera);
  const welcome = createWelcomeGlass();
  let textSettings = { ...DEFAULT_TEXT_LIGHT }, sceneLightSettings = { ...DEFAULT_LIGHT_SETTINGS };
  scene.add(welcome.group);
  const particles = createGoldParticles(camera);
  scene.add(particles.mesh);
  const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
  let particleTime = 0, previousFrame: number | null = null, contextLost = false;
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
  const outside = new THREE.MeshStandardMaterial({ map: grain, bumpMap: grain, bumpScale: 0.025, roughness: 0.43, metalness: 0.68, side: THREE.DoubleSide, transparent: false, depthTest: true, depthWrite: true });
  const interiorPattern = createInteriorGridTexture(); textures.push(interiorPattern);
  const inside = new THREE.MeshStandardMaterial({ color: 0xffffff, map: interiorPattern, metalness: 0.12, roughness: 0.88, side: THREE.DoubleSide, transparent: false, depthTest: true, depthWrite: true });
  const { envelope, hinge } = createEnvelopeGeometry(outside, inside);
  scene.add(envelope);
  const pointerTilt = createPointerTilt(host.parentElement ?? stage, envelope, motionPreference);
  createGoldTrim(envelope, hinge);
  const logoCanvas = document.createElement("canvas"); logoCanvas.width = 1024; logoCanvas.height = 160;
  const logoContext = logoCanvas.getContext("2d")!;
  paintGoldLogo(logoContext);
  const logoTexture = new THREE.CanvasTexture(logoCanvas); logoTexture.colorSpace = THREE.SRGBColorSpace; textures.push(logoTexture);
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.18), createGoldLogoMaterial(logoTexture));
  logo.position.set(0, -1.04, 0.005); envelope.add(logo);
  const cardMaterial = createCardPaperMaterial();
  const cardFace = createCardFace(formCard);
  const formMaterial = cardFace ? new THREE.MeshBasicMaterial({ map: cardFace.texture, toneMapped: false }) : cardMaterial;
  const cardFrame = new THREE.Group(); scene.add(cardFrame);
  // BoxGeometry group 4 is the outward (+Z) face. Keep the paper sides and back.
  const card = new THREE.Mesh(new THREE.BoxGeometry(3.45, 4.3, 0.025), [cardMaterial, cardMaterial, cardMaterial, cardMaterial, formMaterial, cardMaterial]); cardFrame.add(card);
  const lighting = createStageLighting(scene, envelope, card);
  const floorGold = createFloorGold(lighting.floor);
  // The envelope panels receive the text's line-source reflection alongside the
  // floor. Only the invitation card (all six faces) stays under stage lighting.
  const filamentLighting = createFilamentLighting(scene, card.material);
  applyLightSettings(lighting.key, { ...DEFAULT_LIGHT_SETTINGS });
  welcome.setSceneLight(lighting.key);
  let onSettled: (() => void) | null = null;
  let viewportBounds = host.getBoundingClientRect(), formBounds = formCard.getBoundingClientRect();
  let frame = 0, opening: number | null = null, reduced = false, progress = 0, disposed = false;
  const artworkFrame = (viewport: DOMRect) => {
    const section = stage.parentElement;
    const headerHeight = section?.querySelector(".mito-invitation-v51__eyebrow")?.getBoundingClientRect().height ?? 0;
    const hintHeight = section?.querySelector(".mito-invitation-v51__hint")?.getBoundingClientRect().height ?? 0;
    return restoreArtworkFrame(viewport, stage.getBoundingClientRect(), headerHeight, hintHeight,
      window.matchMedia("(max-width: 480px)").matches, viewport.width / (host.clientWidth || viewport.width || 1));
  };
  const resize = () => {
    const videoViewport = videoBackdropViewport(renderer.domElement);
    if (videoViewport) { renderer.setSize(videoViewport.width || 1, videoViewport.height || 1); return; }
    const width = host.clientWidth || 640, height = host.clientHeight || 600;
    renderer.setSize(width, height);
    const viewport = host.getBoundingClientRect();
    viewportBounds = viewport;
    formBounds = formCard.getBoundingClientRect();
    cardFace?.refresh();
    const artwork = artworkFrame(viewport);
    frameStageCamera(camera,
      { left: viewport.left, top: viewport.top, width: viewport.width || width, height: viewport.height || height },
      { left: artwork.left, top: artwork.top, width: artwork.width || width, height: artwork.height || height },
    );
    camera.position.z = camera.aspect < 0.8 ? 14 : 10.5;
    camera.updateProjectionMatrix();
    welcome.resize(camera);
    particles.resize();
  };
  resize();
  const scrollOverlay = createScrollSceneOverlay(renderer.domElement, host);
  const particlesStarted = performance.now();
  const particleSettings = { speed: 1, density: 100, particleSize: 1 };
  let bridge: ReturnType<typeof createSceneBridge>;
  const render = (now: number) => {
    frame = 0;
    if (disposed || document.hidden || contextLost) return;
    bridge.prepare(now, motionPreference.matches);
    if (!videoBackdropViewport(renderer.domElement)) scrollOverlay.update(bridge.getPin()?.viewport ?? null);
    if (!(videoBackdropViewport(renderer.domElement)?.visible ?? visibility.visible) && !bridge.getPin()) {
      previousFrame = null;
      // Complete the invitation handoff on time even if it leaves the viewport.
      // Geometry, lighting and both WebGL passes stay paused while offscreen.
      if (opening !== null && onSettled) {
        progress = reduced ? 1 : Math.min((now - opening) / 3400, 1);
        if (progress >= 1) { const reveal = onSettled; onSettled = null; bridge.api.emit("invitation:ready"); reveal(); }
        else if (!frame) frame = requestAnimationFrame(render);
      }
      return;
    }
    if (bridge.videoActive()) {
      // Video replaces the procedural scene; do not update particles, text or reflection passes.
      previousFrame = null; bridge.apply(); renderer.render(scene, camera);
      if (opening !== null && onSettled) {
        progress = reduced ? 1 : Math.min((now - opening) / 3400, 1);
        if (progress >= 1) { const reveal = onSettled; onSettled = null; bridge.api.emit("invitation:ready"); reveal(); }
        else if (!frame) frame = requestAnimationFrame(render);
      }
      return;
    }
    const delta = previousFrame === null ? 0 : Math.min((now - previousFrame) / 1000, 0.1);
    if (!motionPreference.matches) particleTime += delta * particleSettings.speed;
    previousFrame = now;
    particles.update(particleTime, (now - particlesStarted) / 1000, particleSettings);
    welcome.update((now - particlesStarted) / 1000, motionPreference.matches);
    if (opening !== null) progress = reduced ? 1 : Math.min((now - opening) / 3400, 1);
    // Set the camera before measuring the six-pixel card clearance in its projection.
    camera.position.z = (camera.aspect < 0.8 ? 14 : 10.5) + envelopePose(progress).cameraRetreat;
    const pose = envelopePose(progress, getCardExtractionHeight(camera, host.clientHeight || 600));
    pointerTilt.update(delta, opening === null);
    const comparisonVisible = formCard.dataset.visible === "true";
    if (!comparisonVisible) {
      applyEnvelopePose(envelope, hinge, cardFrame, card, pose);
      updateCardOcclusion(card, progress, hinge);
      // Refresh the final DOM border box during approach: editor zoom and layout may change it.
      if (opening !== null && pose.settle > 0) {
        const viewport = host.getBoundingClientRect();
        const form = formCard.getBoundingClientRect();
        const artwork = artworkFrame(viewport);
        if (viewport.width > 0 && viewport.height > 0 && artwork.width > 0 && artwork.height > 0 && form.width > 0 && form.height > 0) {
          viewportBounds = viewport; formBounds = form;
          frameStageCamera(camera, viewportBounds, artwork);
        }
      }
      matchCardToForm(card, camera, viewportBounds, formBounds, pose.settle);
    }
    // React commits ready after onSettled: preserve the final mesh until that commit.
    const formVisible = formCard.dataset.visible === "true";
    updateCardHandoff(card, opening !== null, progress, formVisible);
    bridge.apply();
    floorGold.update(particleTime, lighting.key);
    welcome.setSceneLight(lighting.key);
    filamentLighting.update(welcome.getEmission(), camera);
    bridge.renderPinned(() => {
      welcome.captureBackground(renderer, scene, camera);
      renderer.render(scene, camera);
    });
    if (opening !== null && progress >= 1 && onSettled) {
      const reveal = onSettled; onSettled = null; bridge.api.emit("invitation:ready"); reveal();
    }
    if (!frame && (bridge.isRunning(now) || !motionPreference.matches || (now - particlesStarted >= 1000 && now - particlesStarted < 5000) || (opening !== null && (progress < 1 || !formVisible)))) frame = requestAnimationFrame(render);
  };
  const wake = () => {
    if (disposed || document.hidden || contextLost) { cancelAnimationFrame(frame); frame = 0; previousFrame = null; return; }
    if (!frame) frame = requestAnimationFrame(render);
  };
  const visibility = observeSceneVisibility(host, wake);
  bridge = createSceneBridge(scene, [
    { id: "envelope", name: "Конверт", object: envelope },
    { id: "card", name: "Карточка", object: cardFrame },
    { id: "welcome", name: "WELCOME", object: welcome.group, sourceFile: 'src/app/components/SpecialistsInvitation/v53/welcomeGlass.ts', settings: {
      fields: textFields, read: () => ({ ...textSettings, ...textColorChannels(textSettings.color) }), write: values => { textSettings = normalizeTextLight({ ...textSettings, ...values, color: patchedTextColor(textSettings.color, values) } as TextLightSettings); welcome.setTextLight(textSettings); },
    } },
    { id: "floor", name: "Пол и золотая россыпь", object: lighting.floor },
    { id: "particles", name: "Падающие частицы", object: particles.mesh },
    { id: "light", name: "Прожектор", object: lighting.key, sourceFile: 'src/app/components/SpecialistsInvitation/v53/envelopeLighting.ts', settings: {
      fields: lightFields, read: () => ({ ...sceneLightSettings }), write: values => { sceneLightSettings = { ...sceneLightSettings, ...values } as LightSettings; applyLightSettings(lighting.key, sceneLightSettings); welcome.setSceneLight(lighting.key); },
    } },
    { id: "light-target", name: "Цель прожектора", object: lighting.key.target },
    { id: "camera", name: "Камера", object: camera },
  ], wake, particleSettings, false);
  bridge.api.bindViewport?.(camera, renderer.domElement);
  applySceneFile(bridge.api, readSceneDefinition(sceneDocument), { componentId: 'SpecialistsInvitation', version: 'v53', sourceFile: 'scene.json' });
  hinge.name = "Клапан"; logo.name = "Логотип";
  // Also reveal static particles when reduced motion stops the continuous RAF.
  const particleRevealTimer = window.setTimeout(wake, 1000);
  const onResize = () => { bridge.restoreBase(); resize(); wake(); };
  renderer.domElement.addEventListener(VIDEO_VIEWPORT_EVENT, onResize);
  const resizeObserver = new ResizeObserver(onResize); resizeObserver.observe(host); resizeObserver.observe(stage); resizeObserver.observe(formCard);
  document.addEventListener("visibilitychange", wake);
  const onContextLost = (event: Event) => { event.preventDefault(); contextLost = true; cancelAnimationFrame(frame); frame = 0; previousFrame = null; };
  const onContextRestored = () => { contextLost = false; wake(); };
  renderer.domElement.addEventListener("webglcontextlost", onContextLost);
  renderer.domElement.addEventListener("webglcontextrestored", onContextRestored);
  motionPreference.addEventListener("change", wake);
  wake();
  document.fonts?.load(LOGO_FONT, "MITODERM").then(() => {
    if (disposed) return;
    paintGoldLogo(logoContext); logoTexture.needsUpdate = true; wake();
  }).catch(() => { /* Keep the initial readable wordmark if font loading fails. */ });
  return {
    editor: bridge.api,
    setTextLight(settings) { if (disposed) return; bridge.restoreBase(); textSettings = normalizeTextLight(settings); welcome.setTextLight(textSettings); wake(); },
    setLight(settings) { if (disposed) return; bridge.restoreBase(); sceneLightSettings = { ...settings }; applyLightSettings(lighting.key, settings); welcome.setSceneLight(lighting.key); wake(); },
    open(skip, reveal) { if (opening !== null) return; bridge.restoreBase(); bridge.api.emit("invitation:open"); onSettled = reveal; reduced = skip; opening = performance.now(); resize(); wake(); },
    dispose() {
      disposed = true; onSettled = null; cancelAnimationFrame(frame); resizeObserver.disconnect(); visibility.dispose();
      window.clearTimeout(particleRevealTimer);
      renderer.domElement.removeEventListener(VIDEO_VIEWPORT_EVENT, onResize);
      document.removeEventListener("visibilitychange", wake);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      renderer.domElement.removeEventListener("webglcontextrestored", onContextRestored);
      motionPreference.removeEventListener("change", wake);
      scrollOverlay.dispose();
      bridge.dispose();
      particles.dispose();
      floorGold.dispose();
      filamentLighting.dispose();
      welcome.dispose();
      pointerTilt.dispose();
      cardFace?.dispose();
      const materials = new Set<THREE.Material>();
      scene.traverse((object) => { if (object instanceof THREE.Mesh) { object.geometry.dispose(); const list = Array.isArray(object.material) ? object.material : [object.material]; list.forEach((m) => materials.add(m)); } });
      lighting.dispose();
      materials.forEach((m) => m.dispose()); textures.forEach((t) => t.dispose()); renderer.dispose(); renderer.domElement.remove();
    },
  };
}
