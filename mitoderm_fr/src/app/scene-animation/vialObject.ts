import * as THREE from 'three';
import { FontLoader } from 'three/examples/jsm/loaders/FontLoader.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import fontData from 'three/examples/fonts/helvetiker_regular.typeface.json';
import { assetFields, type SceneObjectDefinition } from './sceneObjects';
import type { SceneRoot } from './sceneBridge';
const font = new FontLoader().parse(fontData);

/** One bottle template; +Z is the cap axis, matching existing tray animation IDs. */
export function createVialObject(definition: SceneObjectDefinition): SceneRoot & { dispose(): void } {
  let values = { x:0,y:0,z:0,rx:0,ry:0,rz:0,size:1,color:'#b4490c',labelColor:'#bc4c0c',labelVisible:true,transmission:.98,roughness:.09,metalness:0, ...definition.settings };
  const object = new THREE.Group(); object.name = definition.name;
  const glass = new THREE.MeshPhysicalMaterial({ color:'#fff9ef',transmission:.98,roughness:.09,ior:1.5,thickness:.035,attenuationColor:values.color,attenuationDistance:.10,clearcoat:1,clearcoatRoughness:.06 });
  const plastic = new THREE.MeshPhysicalMaterial({color:'#eeeef0',transmission:.48,roughness:.44,ior:1.44,thickness:.014,clearcoat:.12,clearcoatRoughness:.4});
  const metal = new THREE.MeshStandardMaterial({color:'#b5b7b7',metalness:1,roughness:.27});
  const labelMaterial = new THREE.MeshStandardMaterial({color:values.labelColor,roughness:.63,side:THREE.DoubleSide});
  const print = new THREE.MeshStandardMaterial({color:'#f8f4e7',roughness:.65});
  function mesh(parent: THREE.Object3D,id:string,name:string,geometry:THREE.BufferGeometry,material:THREE.Material,z=0) {
    const m = new THREE.Mesh(geometry,material); m.name=name; m.userData.sceneObjectId=id; m.position.z=z;
    m.castShadow=material!==glass && material!==plastic; m.receiveShadow=true; parent.add(m); return m;
  }
  // Tangent curves give the heel and shoulder a continuous silhouette.
  // The inner return closes the wall and keeps the base genuinely thick.
  const profile = new THREE.Path();
  profile.moveTo(0,-.32); profile.lineTo(.158,-.32);
  profile.bezierCurveTo(.20,-.32,.22,-.30,.22,-.26);
  profile.lineTo(.22,.075);
  profile.bezierCurveTo(.22,.155,.12,.165,.12,.222);
  profile.lineTo(.12,.25); profile.lineTo(.097,.25); profile.lineTo(.097,.222);
  profile.bezierCurveTo(.097,.157,.197,.143,.197,.075);
  profile.lineTo(.197,-.248);
  profile.bezierCurveTo(.197,-.271,.18,-.28,.155,-.28);
  profile.lineTo(0,-.28);
  const body = mesh(object,'glass','Стекло',new THREE.LatheGeometry(profile.getPoints(24),128),glass,-.025); body.rotation.x=Math.PI/2;
  const collar = mesh(object,'rim','Алюминиевый ободок',new THREE.CylinderGeometry(.194,.181,.082,96),metal,.28); collar.rotation.x=Math.PI/2;
  // Hollow milky cover: an opaque disc on top would hide the metal below it.
  const cover = new THREE.Path();
  cover.moveTo(.238,.25); cover.lineTo(.238,.323);
  cover.quadraticCurveTo(.238,.34,.22,.34); cover.lineTo(0,.34);
  cover.lineTo(0,.33); cover.lineTo(.219,.33);
  cover.quadraticCurveTo(.226,.33,.226,.321); cover.lineTo(.226,.25);
  const cap = mesh(object,'cap','Белая крышка',new THREE.LatheGeometry(cover.getPoints(16),112),plastic); cap.rotation.x=Math.PI/2;
  mesh(object,'seal','Плоскость крышки',new THREE.TorusGeometry(.216,.002,8,96),plastic,.341);
  const label = new THREE.Group(); label.name='Наклейка'; label.userData.sceneObjectId='label'; object.add(label);
  mesh(label,'paper','Оранжевая этикетка',new THREE.CylinderGeometry(.222,.222,.30,64,1,true,Math.PI+.15,Math.PI*2-.3).rotateX(Math.PI/2),labelMaterial,-.085);
  function lettering(id:string,text:string,size:number,z:number) {
    const geometry=new TextGeometry(text,{font,size,depth:.0001,curveSegments:5}); geometry.computeBoundingBox();
    geometry.translate(-(geometry.boundingBox!.max.x+geometry.boundingBox!.min.x)/2,0,0);
    const m=mesh(label,id,text,geometry,print,z); m.position.y=-.224; m.rotation.x=Math.PI/2;
  }
  lettering('mark','V',.085,-.025); lettering('brand','V-TECH',.036,-.092); lettering('type','SERUM',.025,-.151); lettering('volume','5 ml',.021,-.193);
  const write = (patch: typeof definition.settings) => {
    values={...values,...patch};
    object.position.set(Number(values.x),Number(values.y),Number(values.z));
    object.rotation.set(...[values.rx,values.ry,values.rz].map(v=>THREE.MathUtils.degToRad(Number(v))) as [number,number,number]); object.scale.setScalar(Number(values.size));
    glass.attenuationColor.set(String(values.color));
    // Surface tint keeps amber visible on dark backgrounds; absorption adds depth.
    glass.color.set(String(values.color)).lerp(new THREE.Color('#ffffff'),.12); glass.transmission=Number(values.transmission); glass.roughness=Number(values.roughness);
    labelMaterial.color.set(String(values.labelColor)); label.visible=Boolean(values.labelVisible);
  };
  write(values);
  return {id:definition.id,name:definition.name,object,templateKind:'vial',sourceFile:'src/app/scene-animation/vialObject.ts',settings:{fields:assetFields('vial'),read:()=>Object.fromEntries(assetFields('vial').map(f=>[f.key,values[f.key as keyof typeof values]])),write},dispose(){
    const geometries=new Set<THREE.BufferGeometry>(); object.traverse(o=>{if(o instanceof THREE.Mesh) geometries.add(o.geometry);});
    geometries.forEach(g=>g.dispose()); [glass,plastic,metal,labelMaterial,print].forEach(m=>m.dispose()); object.removeFromParent();
  }};
}
