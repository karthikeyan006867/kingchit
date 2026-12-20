import * as THREE from 'three';
import { PointPresetId, RoleId } from '../game/types';
import { createChitInsideTexture, createChitOutsideTexture } from './textures';

export type ChitVisualState = 'bowl' | 'scattered' | 'seat' | 'peek' | 'revealed' | 'center_focus';

export interface ChitRig {
  seatIndex: number;
  roleId: RoleId;
  root: THREE.Group;
  leftFlapPivot: THREE.Group;
  rightFlapPivot: THREE.Group;
  visualState: ChitVisualState;
  targetPos: THREE.Vector3;
  targetRot: THREE.Euler;
  targetFold: number; // 0 = folded shut, 1 = unfolded flat
  targetScale: number;
  velocityY: number;
  spinSpeed: number;
  scatterPos: THREE.Vector3;
  scatterYaw: number;
  insideMat: THREE.MeshStandardMaterial;
  setRole: (roleId: RoleId, preset: PointPresetId) => void;
  dispose: () => void;
}

export function buildChit(
  seatIndex: number,
  initialRole: RoleId,
  preset: PointPresetId,
  maxAnisotropy: number,
  isSoftwareGl: boolean
): ChitRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const root = new THREE.Group();

  const outsideTex = createChitOutsideTexture(maxAnisotropy);
  const insideTex = createChitInsideTexture(initialRole, preset, maxAnisotropy);
  disposables.push(outsideTex, insideTex);

  const outsideMat = new THREE.MeshStandardMaterial({
    map: outsideTex,
    roughness: 0.85,
    metalness: 0.04,
  });
  const insideMat = new THREE.MeshStandardMaterial({
    map: insideTex,
    roughness: 0.78,
    metalness: 0.05,
  });
  const edgeMat = new THREE.MeshStandardMaterial({
    color: 0xe6d6b4,
    roughness: 0.88,
    metalness: 0.0,
  });
  disposables.push(outsideMat, insideMat, edgeMat);

  // Two hinged parchment halves that physically unfold
  const halfWidth = 0.16;
  const height = 0.30;
  const thickness = 0.012;
  const halfGeo = new THREE.BoxGeometry(halfWidth, thickness, height);
  disposables.push(halfGeo);

  // Box materials order: [+x, -x, +y (inside top face), -y (outside back face), +z, -z]
  const leftGeo = halfGeo.clone();
  const leftUvs = leftGeo.attributes.uv;
  // Show left half of the texture on +y face (index 2 -> vertices 8..11)
  for (let i = 8; i < 12; i++) {
    leftUvs.setX(i, leftUvs.getX(i) * 0.5);
  }
  disposables.push(leftGeo);

  const rightGeo = halfGeo.clone();
  const rightUvs = rightGeo.attributes.uv;
  for (let i = 8; i < 12; i++) {
    rightUvs.setX(i, 0.5 + rightUvs.getX(i) * 0.5);
  }
  disposables.push(rightGeo);

  const flapMats = [edgeMat, edgeMat, insideMat, outsideMat, edgeMat, edgeMat];

  const leftFlapPivot = new THREE.Group();
  const leftMesh = new THREE.Mesh(leftGeo, flapMats);
  leftMesh.position.set(-halfWidth / 2, 0, 0);
  leftMesh.castShadow = !isSoftwareGl;
  leftMesh.receiveShadow = true;
  leftFlapPivot.add(leftMesh);

  const rightFlapPivot = new THREE.Group();
  const rightMesh = new THREE.Mesh(rightGeo, flapMats);
  rightMesh.position.set(halfWidth / 2, 0, 0);
  rightMesh.castShadow = !isSoftwareGl;
  rightMesh.receiveShadow = true;
  rightFlapPivot.add(rightMesh);

  root.add(leftFlapPivot, rightFlapPivot);

  let currentInsideTex: THREE.CanvasTexture | null = insideTex;
  let currentRole = initialRole;

  const setRole = (roleId: RoleId, nextPreset: PointPresetId) => {
    currentRole = roleId;
    const nextTex = createChitInsideTexture(roleId, nextPreset, maxAnisotropy);
    insideMat.map = nextTex;
    insideMat.needsUpdate = true;
    if (currentInsideTex) {
      currentInsideTex.dispose();
    }
    currentInsideTex = nextTex;
  };

  return {
    seatIndex,
    get roleId() {
      return currentRole;
    },
    root,
    leftFlapPivot,
    rightFlapPivot,
    visualState: 'bowl',
    targetPos: new THREE.Vector3(0, 1.0, 0),
    targetRot: new THREE.Euler(0, 0, 0),
    targetFold: 0,
    targetScale: 1,
    velocityY: 0,
    spinSpeed: 0,
    scatterPos: new THREE.Vector3(0, 0.91, 0),
    scatterYaw: 0,
    insideMat,
    setRole,
    dispose: () => {
      if (currentInsideTex) currentInsideTex.dispose();
      disposables.forEach((d) => {
        if (d !== insideTex) d.dispose();
      });
    },
  };
}
