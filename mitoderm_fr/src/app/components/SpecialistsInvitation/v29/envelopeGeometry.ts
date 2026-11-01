import * as THREE from "three";
import { applyInteriorPatternUV } from "./interiorPattern";

/** Flat opaque paper layers, ordered from the back towards the viewer. */
export function createEnvelopeGeometry(outside: THREE.MeshStandardMaterial, inside: THREE.MeshStandardMaterial) {
  const envelope = new THREE.Group();
  function polygon(name: string, points: number[][], material: THREE.Material, layer: number, parent: THREE.Object3D = envelope) {
    const shape = new THREE.Shape();
    points.forEach(([x, y], index) => index ? shape.lineTo(x, y) : shape.moveTo(x, y)); shape.closePath();
    const geometry = new THREE.ShapeGeometry(shape);
    const positions = geometry.getAttribute("position"), uv = geometry.getAttribute("uv");
    for (let i = 0; i < positions.count; i++) uv.setXY(i, (positions.getX(i) + 2.25) / 4.5, (positions.getY(i) + parent.position.y + 1.4) / 2.8);
    if (name === "lining" || name === "flapInside") applyInteriorPatternUV(geometry, name === "flapInside");
    const surface = material.clone();
    // Raster depth bias orders coplanar paper without changing its XYZ outline.
    surface.polygonOffset = true;
    surface.polygonOffsetFactor = 0;
    surface.polygonOffsetUnits = -4 * layer;
    const mesh = new THREE.Mesh(geometry, surface);
    mesh.name = name; mesh.renderOrder = layer; parent.add(mesh); return mesh;
  }
  const w = 2.25, h = 1.4;
  polygon("back", [[-w,-h],[w,-h],[w,h],[-w,h]], outside, 0);
  polygon("lining", [[-w,-h],[w,-h],[w,h],[-w,h]], inside, 1);
  polygon("left", [[-w,-h],[-w,h],[0.25,-0.35]], outside, 2);
  polygon("right", [[w,-h],[w,h],[-0.25,-0.35]], outside, 3);
  polygon("bottom", [[-w,-h],[w,-h],[w,-1.28],[0,0.18],[-w,-1.28]], outside, 4);
  const hinge = new THREE.Group(); hinge.position.set(0, h, 0); envelope.add(hinge);
  // One plane, two culled faces: no intersecting planes or transparent blending.
  const outerFace = outside.clone(); outerFace.side = THREE.FrontSide;
  const innerFace = inside.clone(); innerFace.side = THREE.BackSide;
  polygon("flapOutside", [[-2.25,0],[0,-1.73],[2.25,0]], outerFace, 5, hinge);
  polygon("flapInside", [[-2.25,0],[0,-1.73],[2.25,0]], innerFace, 5, hinge);
  return { envelope, hinge };
}
