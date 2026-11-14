import { createVialObject } from '@app/scene-animation/vialObject';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { FontLoader } from 'three/examples/jsm/loaders/FontLoader.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import fontData from 'three/examples/fonts/helvetiker_regular.typeface.json';
import type { SceneRoot } from '@app/scene-animation/sceneBridge';

// Model units, not measured centimetres. Assembly axis Y; front is +Z.
export const dimensions = { innerWidth: 2.32, innerDepth: .96, height: 5.8, wall: .045,
  trayWidth: 2.22, trayHeight: 5.68, trayDepth: .84, paperThickness: .012, paperGap: .025 };
const sourceFile = 'src/app/components/component_3bbf792d5047c55b2f236cff71406d2d/v1/packaging.ts';
const font = new FontLoader().parse(fontData);
const vialPositions = [[-.61, -1.18], [.61, -1.18], [-.61, -1.94], [.61, -1.94], [0, -2.45]];

export function createPackaging() {
  // Small linear-data maps describe microstructure, never photographed highlights.
  // Fixed seed keeps saved scenes identical across mounts and exports.
  const textures = new Set<THREE.Texture>();
  function grain(seed: number, low: number, high: number, brushed = false) {
    const size = 128, data = new Uint8Array(size * size * 4);
    let state = seed;
    const noise = () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
    for (let y=0; y<size; y++) {
      const streak = noise();
      for (let x=0; x<size; x++) {
        const value = Math.round(low + (high-low) * (brushed ? streak*.72+noise()*.28 : noise()));
        const i = (y*size+x)*4; data[i]=data[i+1]=data[i+2]=value; data[i+3]=255;
      }
    }
    const texture = new THREE.DataTexture(data,size,size);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true; texture.repeat.set(3,7); texture.needsUpdate = true;
    textures.add(texture); return texture;
  }
  const foilGrain = grain(17,140,220,true), paperGrain = grain(23,190,245), foamGrain = grain(47,90,250);
  const gold = new THREE.MeshStandardMaterial({ color: '#b9a45d', metalness: .94, roughness: .36, roughnessMap: foilGrain, bumpMap: foilGrain, bumpScale: .0012 });
  const black = new THREE.MeshStandardMaterial({ color: '#19191b', roughness: .88, roughnessMap: paperGrain, bumpMap: paperGrain, bumpScale: .001 });
  const ink = new THREE.MeshStandardMaterial({ color: '#080809', roughness: .32 });
  const white = new THREE.MeshStandardMaterial({ color: '#deddd4', roughness: .46 });
  const foam = new THREE.MeshStandardMaterial({ color: '#171718', roughness: 1, bumpMap: foamGrain, bumpScale: .009 });
  const print = new THREE.MeshStandardMaterial({ color: '#858582', roughness: .65 });
  function add(parent: THREE.Object3D, id: string, name: string, geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(geometry, material); mesh.name = name; mesh.userData.sceneObjectId = id;
    mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.position.set(x, y, z); parent.add(mesh); return mesh;
  }
  const box = (p: THREE.Object3D, id: string, name: string, w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0) => add(p, id, name, new RoundedBoxGeometry(w, h, d, 2, Math.min(.012, w/5, h/5, d/5)), mat, x, y, z);
  function text(p: THREE.Object3D, id: string, value: string, size: number, y: number, z: number, material = ink) {
    const geometry = new TextGeometry(value, { font, size, depth: .00005, curveSegments: 6 });
    geometry.computeBoundingBox(); geometry.translate(-(geometry.boundingBox!.max.x - geometry.boundingBox!.min.x) / 2, 0, 0);
    return add(p, id, value, geometry, material, 0, y, z);
  }
  function rectangle(w: number, h: number) {
    return new THREE.Shape([new THREE.Vector2(-w/2, -h/2), new THREE.Vector2(w/2, -h/2), new THREE.Vector2(w/2, h/2), new THREE.Vector2(-w/2, h/2)]);
  }
  function group(id: string, name: string, x = 0) {
    const object = new THREE.Group(); object.name = name; object.position.x = x;
    return { id, name, object, sourceFile } satisfies SceneRoot;
  }
  const sleeve = group('sleeve', '01 · Золотой пенал — открыт с двух торцов', -2.9);
  const tray = group('tray', '02 · Коробка с продуктами');
  const leaflet = group('leaflet', '03 · Листок — укладывается поверх коробки', 2.9);
  const { innerWidth: w, innerDepth: d, height: h, wall: t, trayWidth: tw, trayHeight: th, trayDepth: td } = dimensions;
  box(sleeve.object, 'back', 'Задняя стенка', w + 2*t, h, t, gold, 0, 0, -d/2-t/2);
  box(sleeve.object, 'left', 'Левая стенка', t, h, d, gold, -w/2-t/2);
  box(sleeve.object, 'right', 'Правая стенка', t, h, d, gold, w/2+t/2);
  const front = rectangle(w+2*t, h);
  // Actual die-cut V opening, not a painted white triangle.
  front.holes.push(new THREE.Path([[-.86,1.55],[-.58,1.55],[0,.17],[.58,1.55],[.86,1.55],[0,-.48]].map(([x,y]) => new THREE.Vector2(x,y))));
  front.holes.push(new THREE.Path([[-.25,1.84],[.25,1.84],[0,1.29]].map(([x,y]) => new THREE.Vector2(x,y))));
  add(sleeve.object, 'front', 'Лицевая панель с вырубкой V', new THREE.ExtrudeGeometry(front, { depth:t-.004, bevelEnabled:true, bevelSize:.002, bevelThickness:.002, bevelSegments:2 }), gold, 0, 0, d/2+.002);
  text(sleeve.object, 'logo', 'VM', .35, 2.24, d/2+t+.002);
  text(sleeve.object, 'brand', 'V - T E C H', .18, -1.45, d/2+t+.002);
  text(sleeve.object, 'system', 'S Y S T E M', .065, -1.64, d/2+t+.002);

  box(tray.object, 'base', 'Дно коробки', tw, th, .055, black, 0, 0, -td/2+.0275);
  box(tray.object, 'left', 'Левый борт', .045, th, td, black, -tw/2+.0225);
  box(tray.object, 'right', 'Правый борт', .045, th, td, black, tw/2-.0225);
  box(tray.object, 'top', 'Верхний борт', tw, .045, td, black, 0, th/2-.0225);
  box(tray.object, 'bottom', 'Нижний борт', tw, .045, td, black, 0, -th/2+.0225);
  const insert = rectangle(tw-.1, th-.1);
  vialPositions.forEach(([x,y]) => { const hole = new THREE.Path(); hole.absarc(x,y,.275,0,Math.PI*2,true); insert.holes.push(hole); });
  const pouchOpening = [[-.89,-.4],[.89,-.4],[.89,2.5],[.18,2.5],[.18,2.73],[-.18,2.73],[-.18,2.5],[-.89,2.5]];
  insert.holes.push(new THREE.Path(pouchOpening.reverse().map(([x,y]) => new THREE.Vector2(x,y))));
  add(tray.object, 'foam', 'Ложемент с выемками', new THREE.ExtrudeGeometry(insert, { depth:.46, bevelEnabled:false }), foam, 0, 0, -.34);
  const vials: ReturnType<typeof createVialObject>[] = [];
  vialPositions.forEach(([x,y], i) => {
    const vial = createVialObject({id:`tray/vial-${i+1}`,name:`Флакон ${i+1}`,kind:'vial',settings:{x,y}});
    vial.object.userData.sceneObjectId = `vial-${i+1}`; tray.object.add(vial.object); vials.push(vial);
  });
  // Upright bottles outside the box use exactly the same geometry and layers.
  for (let i=0;i<5;i++) {
    const vial = createVialObject({id:`display-vial-${i+1}`,name:`Флакон снаружи ${i+1}`,kind:'vial',settings:{x:-1.2+i*.6,y:-3.35,z:i%2 ? .65 : .1,rx:-90,size:1.2}});
    vials.push(vial);
  }
  const pouch = new THREE.Group(); pouch.name = 'Золотое саше с дозатором'; pouch.userData.sceneObjectId = 'pouch'; pouch.position.set(0,.92,.06); tray.object.add(pouch);
  box(pouch, 'back', 'Саше — объём', 1.66,2.67,.18,gold);
  const foil = new THREE.PlaneGeometry(1.59,2.59,60,90);
  const positions = foil.attributes.position;
  for (let i=0;i<positions.count;i++) {
    const x=positions.getX(i), y=positions.getY(i);
    const edge = Math.sin((x/1.59+.5)*Math.PI)*Math.sin((y/2.59+.5)*Math.PI);
    const broadFold = .018*Math.sin(x*8+y*3) + .012*Math.sin(y*12-x*5);
    const edgeCrease = .019*Math.sin(y*61+x*17)*Math.pow(Math.abs(x)/.795,5);
    positions.setZ(i,edge*(broadFold + .008*Math.sin(x*37+y*19)) + edgeCrease);
  }
  foil.computeVertexNormals(); add(pouch,'foil','Складки фольги',foil,gold,0,0,.105);
  for (const side of [-1,1]) box(pouch,`seam-${side}`,'Запаянный край',.055,2.67,.014,gold,side*.803,0,.12);
  add(pouch,'neck','Дозатор',new THREE.CylinderGeometry(.065,.075,.31,24),white,0,1.47);
  add(pouch,'cap','Колпачок дозатора',new THREE.CylinderGeometry(.115,.12,.19,48),white,0,1.61);
  for (let i=0;i<24;i++) {
    const angle = i*Math.PI/12;
    add(pouch,`cap-rib-${i}`,'Рифление колпачка',new THREE.CylinderGeometry(.003,.003,.15,4),white,Math.sin(angle)*.117,1.61,Math.cos(angle)*.117);
  }
  text(pouch,'mark','V',.4,.2,.157); text(pouch,'label','V - T E C H',.105,-.12,.157); text(pouch,'type','G E L  M A S K',.06,-.3,.157);

  const paperZ = td/2 + dimensions.paperGap + dimensions.paperThickness/2;
  box(leaflet.object,'paper','Тонкий чёрный листок',tw-.07,th-.07,dimensions.paperThickness,black,0,0,paperZ);
  const face = paperZ+dimensions.paperThickness/2+.001;
  text(leaflet.object,'logo','VM',.34,2.18,face,print);
  text(leaflet.object,'watermark','V',1.8,-.25,face,ink);
  text(leaflet.object,'brand','V - T E C H',.17,-1.22,face,print);
  text(leaflet.object,'system','S Y S T E M',.06,-1.42,face,print);
  text(leaflet.object,'description','Professional cosmetic kit',.07,-1.83,face,print);
  text(leaflet.object,'description-2','for the face and body',.065,-1.96,face,print);
  text(leaflet.object,'serum','V-TECH SERUM: 5 x 5 ml',.063,-2.38,face,print);
  text(leaflet.object,'mask','V-TECH GEL MASK: 5 x 5 ml',.058,-2.51,face,print);
  const roots: SceneRoot[] = [sleeve,tray,leaflet,...vials];
  return { roots, dispose() {
    vials.forEach(vial=>vial.dispose());
    const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>();
    [sleeve,tray,leaflet].forEach(r => { r.object.traverse(o => { if (o instanceof THREE.Mesh) { geometries.add(o.geometry); (Array.isArray(o.material)?o.material:[o.material]).forEach(m=>materials.add(m)); } }); r.object.removeFromParent(); });
    geometries.forEach(g=>g.dispose()); materials.forEach(m=>m.dispose()); textures.forEach(t=>t.dispose());
  } };
}
