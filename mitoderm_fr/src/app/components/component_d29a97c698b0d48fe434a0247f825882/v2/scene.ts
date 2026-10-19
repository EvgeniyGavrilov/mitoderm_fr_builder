import * as THREE from "three";

// One owner for the full-section atmosphere, product and parallax layers.
export function mountScene(host: HTMLElement): () => void {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 50);
  camera.position.z = 10;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const uniforms = { time: { value: 0 }, aspect: { value: 1 }, pointer: { value: new THREE.Vector2() } };
  const smokeMaterial = new THREE.ShaderMaterial({
    uniforms, depthWrite: false, depthTest: false,
    vertexShader: `varying vec2 uvv; void main(){uvv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `precision highp float;
      varying vec2 uvv; uniform float time; uniform float aspect; uniform vec2 pointer;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
      float fbm(vec2 p){float a=.5,v=0.;for(int i=0;i<5;i++){v+=a*noise(p);p=mat2(1.6,-1.2,1.2,1.6)*p;a*=.5;}return v;}
      void main(){vec2 p=uvv*vec2(aspect,1.)*2.8+pointer*.12;
        vec2 q=vec2(fbm(p+time*.035),fbm(p+vec2(4.2,1.7)-time*.027));
        float f=fbm(p+3.4*q+vec2(time*.025,-time*.04));
        float wisps=smoothstep(.26,.76,f)*(.45+.55*sin(uvv.y*3.+.8));
        vec3 col=mix(vec3(.018,.025,.027),vec3(.12,.48,.50),wisps*.8);
        float edge=smoothstep(0.,.18,uvv.y)*smoothstep(0.,.15,1.-uvv.y);
        gl_FragColor=vec4(col,edge);
      }`,
    // Background must share the opaque queue with the box: Three renders every
    // transparent object after opaque meshes, even with a negative renderOrder.
    // Shader alpha still feathers the canvas edges against the CSS atmosphere.
    transparent: false,
  });
  const smokeGeometry = new THREE.PlaneGeometry(2, 2);
  const smoke = new THREE.Mesh(smokeGeometry, smokeMaterial);
  smoke.frustumCulled = false; smoke.renderOrder = -10; scene.add(smoke);
  scene.add(new THREE.AmbientLight(0xb3eeee, 2));
  const key = new THREE.DirectionalLight(0xffffff, 3); key.position.set(-3, 5, 7); scene.add(key);
  const rim = new THREE.PointLight(0x73ffff, 40); rim.position.set(1, -1, 3); scene.add(rim);
  const canvas = document.createElement("canvas"); canvas.width = 768; canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#69b9bd"; ctx.fillRect(0, 0, 768, 1024);
  const sheen = ctx.createLinearGradient(0, 0, 768, 1024); sheen.addColorStop(0,"#ffffff28"); sheen.addColorStop(1,"#073f461c"); ctx.fillStyle=sheen; ctx.fillRect(0,0,768,1024);
  ctx.textAlign="center"; ctx.fillStyle="#14383d"; ctx.font="78px serif"; ctx.fillText("Ⅿ",384,140);
  ctx.font="14px sans-serif"; ctx.fillText("VM corporation",384,169);
  ctx.font="46px sans-serif"; ctx.fillText("E X O C E L L",384,550);
  ctx.font="21px sans-serif"; ctx.fillText("M  A  S  K",470,590);
  ctx.fillStyle="#c3e2dd"; ctx.font="italic 22px sans-serif"; ctx.fillText("Your Second Skin",384,766); ctx.fillText("For Exo Bio-Regeneration",384,799);
  ctx.fillStyle="#244b4d"; ctx.font="14px sans-serif"; ctx.fillText("Professional facial moisturizing mask",384,920); ctx.fillText("5 face masks · Net 5 × 25 ml",384,960);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace=THREE.SRGBColorSpace;
  const front = new THREE.MeshStandardMaterial({map:texture, roughness:.48, metalness:.12});
  const side = new THREE.MeshStandardMaterial({color:0x609b91, roughness:.5, metalness:.2});
  const boxGeometry = new THREE.BoxGeometry(2.25,3.15,.30);
  const box = new THREE.Mesh(boxGeometry,[side,side,side,side,front,side]); scene.add(box);
  const bubbleGeometry = new THREE.SphereGeometry(1,32,24);
  const bubbleMaterial = new THREE.ShaderMaterial({ transparent:true, depthWrite:false, depthTest:true,
    vertexShader:`varying vec3 n; varying vec3 v; void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying vec3 n; varying vec3 v; void main(){float f=pow(1.-max(dot(normalize(n),normalize(v)),0.),2.7);float h=pow(max(dot(normalize(n),normalize(vec3(-.5,.8,1.))),0.),36.);gl_FragColor=vec4(vec3(.22,.64,.67)+h*.7,.06+f*.65+h*.65);}` });
  const bubbles = Array.from({length:19},(_,i)=>{
    const m=new THREE.Mesh(bubbleGeometry,bubbleMaterial); const s=.035+(i%5)*.032; m.scale.setScalar(s); scene.add(m); return m;
  });
  let width=1,height=1, frame=0, visible=true, lost=false, elapsed=0, previous=0;
  const pointer=new THREE.Vector2();
  const parent=host.parentElement!;
  const resize=()=>{width=host.clientWidth || 1;height=host.clientHeight || 1;renderer.setSize(width,height);camera.aspect=width/height;camera.updateProjectionMatrix();uniforms.aspect.value=camera.aspect;draw();};
  function draw(){
    uniforms.time.value=elapsed;
    uniforms.pointer.value.lerp(reduced.matches ? new THREE.Vector2() : pointer,.06);
    const mobile=width<768;
    const viewHeight=2*Math.tan(THREE.MathUtils.degToRad(19))*10;
    box.position.set(mobile ? 0 : -viewHeight*camera.aspect*.24, mobile ? viewHeight*.25 : .12, 0);
    box.scale.setScalar(mobile ? Math.min(.72,width/510) : Math.min(1.12,height/610));
    // Account for the off-centre product: changing only the angle sign can
    // still expose the right edge with a perspective camera.
    const cameraYaw = Math.atan2(camera.position.x - box.position.x, camera.position.z - box.position.z);
    box.rotation.set(.035+Math.sin(elapsed*.36)*.025,cameraYaw+.25+uniforms.pointer.value.x*.13,Math.sin(elapsed*.25)*.018);
    for (let i = 0; i < bubbles.length; i++) {
      const seed = i * 2.399;
      const phase = seed + elapsed * .12;
      const radius = 1.65 + (i % 4) * .18;
      const scale = box.scale.x;
      // A continuous X/Z ellipse goes around both faces of the package.
      // At its side crossings it clears the box; at the rear the depth buffer
      // naturally hides the sphere without opacity tricks or renderOrder hacks.
      bubbles[i].position.set(
        box.position.x + (Math.cos(phase) * radius + uniforms.pointer.value.x * .06 * (i % 3)) * scale,
        box.position.y + (Math.sin(seed * .7) * 1.1 + Math.sin(elapsed * .3 + seed) * .15) * scale,
        box.position.z + Math.sin(phase) * 1.1 * scale,
      );
    }
    renderer.render(scene,camera);
  }
  function tick(now:number){frame=0;if(previous)elapsed+=Math.min((now-previous)/1000,.05);previous=now;draw();schedule();}
  function schedule(){if(!frame && visible && !lost && !document.hidden && !reduced.matches)frame=requestAnimationFrame(tick);}
  function sync(){cancelAnimationFrame(frame);frame=0;previous=0;if(!lost)draw();schedule();}
  const move=(e:PointerEvent)=>{const r=parent.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);};
  const leave=()=>pointer.set(0,0);
  const onLost=(e:Event)=>{e.preventDefault();lost=true;cancelAnimationFrame(frame);frame=0;host.dataset.ready="false";};
  const onRestore=()=>{lost=false;host.dataset.ready="true";sync();};
  const ro=new ResizeObserver(resize);ro.observe(host);
  const io=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();});io.observe(host);
  parent.addEventListener("pointermove",move);parent.addEventListener("pointerleave",leave);
  document.addEventListener("visibilitychange",sync);reduced.addEventListener("change",sync);
  renderer.domElement.addEventListener("webglcontextlost",onLost);renderer.domElement.addEventListener("webglcontextrestored",onRestore);
  resize();host.dataset.ready="true";schedule();
  return ()=>{cancelAnimationFrame(frame);ro.disconnect();io.disconnect();parent.removeEventListener("pointermove",move);parent.removeEventListener("pointerleave",leave);document.removeEventListener("visibilitychange",sync);reduced.removeEventListener("change",sync);renderer.domElement.removeEventListener("webglcontextlost",onLost);renderer.domElement.removeEventListener("webglcontextrestored",onRestore);boxGeometry.dispose();bubbleGeometry.dispose();smokeGeometry.dispose();smokeMaterial.dispose();bubbleMaterial.dispose();front.dispose();side.dispose();texture.dispose();renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();delete host.dataset.ready;};
}
