import {
  AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute,
  PerspectiveCamera, Points, Scene, ShaderMaterial, WebGLRenderer,
} from "three";

/** Mount one decorative scene; the caller owns the returned teardown. */
export function mountParticleScene(host: HTMLElement): () => void {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ alpha: true, antialias: false, powerPreference: "low-power" });
  } catch {
    return () => {};
  }
  const scene = new Scene();
  const camera = new PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.z = 18;
  const count = host.clientWidth < 640 ? 900 : 2200;
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 5 + Math.random() * 2.8;
    const ribbon = i < count * 0.75;
    const x = ribbon ? Math.cos(angle) * radius : (Math.random() - 0.5) * 26;
    const y = ribbon ? Math.sin(angle) * radius * 0.48 : (Math.random() - 0.5) * 15;
    // A tilted, layered halo echoes the CSS orbits of the original design.
    positions[i * 3] = x;
    positions[i * 3 + 1] = y + x * 0.24;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 5;
    seeds[i] = Math.random();
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("seed", new Float32BufferAttribute(seeds, 1));
  const gold = getComputedStyle(host).getPropertyValue("--mito-gold-soft").trim() || "#d8bd7e";
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { time: { value: 0 }, driftSpeed: { value: 0.72 }, driftRadius: { value: 0.9 }, pixelRatio: { value: 1 }, gold: { value: new Color(gold) } },
    vertexShader: `
      attribute float seed;
      uniform float time;
      uniform float driftSpeed;
      uniform float driftRadius;
      uniform float pixelRatio;
      varying float brightness;
      void main() {
        vec3 p = position;
        p.x += sin(time * driftSpeed + seed * 6.283) * driftRadius;
        p.y += cos(time * driftSpeed * 0.8 + seed * 6.283) * driftRadius;
        p.z += sin(time * driftSpeed * 0.6 + seed * 12.566) * 0.45;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((1.5 + seed * 3.8) * pixelRatio * 18.0 / -mv.z, 1.0, 12.0);
        brightness = 0.45 + 0.25 * sin(time * 0.6 + seed * 30.0);
      }
    `,
    fragmentShader: `
      uniform vec3 gold;
      varying float brightness;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float glow = exp(-d * d * 4.0) * (1.0 - smoothstep(0.65, 1.0, d));
        gl_FragColor = vec4(gold, glow * brightness);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const points = new Points(geometry, material);
  scene.add(points);
  host.appendChild(renderer.domElement);
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let visible = true;
  let lost = false;
  let frame = 0;
  let previous = 0;
  let elapsed = 0;
  const render = () => renderer.render(scene, camera);
  const stop = () => { cancelAnimationFrame(frame); frame = 0; previous = 0; };
  const tick = (now: number) => {
    elapsed += previous ? Math.min((now - previous) / 1000, 0.05) : 0;
    previous = now;
    material.uniforms.time.value = elapsed;
    points.rotation.z = Math.sin(elapsed * 0.18) * 0.12;
    render();
    frame = requestAnimationFrame(tick);
  };
  const sync = () => {
    stop();
    if (lost || !visible || document.hidden) return;
    if (motion.matches) render();
    else frame = requestAnimationFrame(tick);
  };
  const resize = () => {
    const width = Math.max(host.clientWidth, 1);
    const height = Math.max(host.clientHeight, 1);
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height);
    material.uniforms.pixelRatio.value = ratio;
    camera.aspect = width / height;
    // Preserve the full orbit on portrait screens rather than cropping its centre.
    camera.position.z = camera.aspect < 1 ? 18 / camera.aspect : 18;
    camera.updateProjectionMatrix();
    if (!lost && visible && !document.hidden) render();
  };
  const resizeObserver = new ResizeObserver(resize);
  const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
  const onLost = (event: Event) => { event.preventDefault(); lost = true; stop(); renderer.domElement.style.opacity = "0"; };
  const onRestored = () => { lost = false; renderer.domElement.style.opacity = ""; resize(); sync(); };
  renderer.domElement.addEventListener("webglcontextlost", onLost);
  renderer.domElement.addEventListener("webglcontextrestored", onRestored);
  motion.addEventListener("change", sync);
  document.addEventListener("visibilitychange", sync);
  resizeObserver.observe(host);
  observer.observe(host);
  resize();
  sync();
  return () => {
    stop();
    resizeObserver.disconnect();
    observer.disconnect();
    motion.removeEventListener("change", sync);
    document.removeEventListener("visibilitychange", sync);
    renderer.domElement.removeEventListener("webglcontextlost", onLost);
    renderer.domElement.removeEventListener("webglcontextrestored", onRestored);
    geometry.dispose();
    material.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  };
}
