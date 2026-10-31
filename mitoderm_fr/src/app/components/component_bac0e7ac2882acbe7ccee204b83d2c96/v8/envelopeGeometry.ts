import * as THREE from "three";

/** Flat opaque paper layers, ordered from the back towards the viewer. */
export function createEnvelopeGeometry(outside: THREE.MeshStandardMaterial, inside: THREE.MeshStandardMaterial) {
  const envelope = new THREE.Group();
  // Paper-thin pocket: preserve layer ordering without a visible perspective gap.
  envelope.scale.z = 0.02;
  function polygon(name: string, points: number[][], material: THREE.Material, z: number, parent: THREE.Object3D = envelope, uvOffsetY = 0) {
    const shape = new THREE.Shape();
    points.forEach(([x, y], index) => index ? shape.lineTo(x, y) : shape.moveTo(x, y)); shape.closePath();
    const geometry = new THREE.ShapeGeometry(shape);
    const positions = geometry.getAttribute("position"), uv = geometry.getAttribute("uv");
    for (let i = 0; i < positions.count; i++) uv.setXY(i, (positions.getX(i) + 2.25) / 4.5, (positions.getY(i) + uvOffsetY + 1.4) / 2.8);
    const mesh = new THREE.Mesh(geometry, material); mesh.name = name; mesh.position.z = z; parent.add(mesh); return mesh;
  }
  polygon("back", [[-2.25,-1.4],[2.25,-1.4],[2.25,1.4],[-2.25,1.4]], outside, -0.09);
  // Cover the complete inner face: an inset exposes a gold strip at the open rim.
  polygon("lining", [[-2.25,-1.4],[2.25,-1.4],[2.25,1.4],[-2.25,1.4]], inside, -0.075);
  polygon("left", [[-2.25,-1.4],[-2.25,1.4],[0.25,-0.35]], outside, 0.13);
  polygon("right", [[2.25,-1.4],[2.25,1.4],[-0.25,-0.35]], outside, 0.14);
  polygon("bottom", [[-2.25,-1.4],[2.25,-1.4],[2.25,-1.28],[0,0.18],[-2.25,-1.28]], outside, 0.17);
  // Narrow end folds join the front walls to the moving flap root across
  // the pocket thickness. Do not bridge the centre: that is the card exit.
  for (const [name, x] of [["foldLeft", -2.175], ["foldRight", 2.175]] as const) {
    const fold = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.29), inside);
    fold.name = name;
    fold.rotation.x = -Math.PI / 2;
    fold.position.set(x, 1.4, 0.055);
    envelope.add(fold);
  }
  const hingeAnchor = new THREE.Group(); hingeAnchor.position.set(0, 1.4, 0.20);
  // Thin paper layers must not flatten the flap's three-dimensional rotation.
  // Cancel only the inherited depth scale above the rotating hinge.
  hingeAnchor.scale.z = 1 / envelope.scale.z;
  envelope.add(hingeAnchor);
  const hinge = new THREE.Group(); hingeAnchor.add(hinge);
  // One plane, two culled faces: no intersecting planes or transparent blending.
  const outerFace = outside.clone(); outerFace.side = THREE.FrontSide;
  const innerFace = inside.clone(); innerFace.side = THREE.BackSide;
  polygon("flapOutside", [[-2.25,0],[0,-1.73],[2.25,0]], outerFace, 0, hinge, 1.4);
  polygon("flapInside", [[-2.25,0],[0,-1.73],[2.25,0]], innerFace, 0, hinge, 1.4);
  return { envelope, hinge };
}
