import * as THREE from 'three';
import { CHARACTER_LOOKS } from '../game/roles';
import { CharacterLook, TellStyle } from '../game/types';

export interface CharacterRig {
  seatIndex: number;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArmGroup: THREE.Group;
  rightArmGroup: THREE.Group;
  seatRingMesh: THREE.Mesh;
  seatRingMat: THREE.MeshStandardMaterial;
  matGlowMesh: THREE.Mesh;
  matGlowMat: THREE.MeshBasicMaterial;
  hitboxMesh: THREE.Mesh;
  headAnchorWorldPos: THREE.Vector3;
  chitSeatPos: THREE.Vector3;
  seatAngle: number;
  // Animation state
  tellStyle: TellStyle;
  isAccusing: boolean;
  accuseTargetPos: THREE.Vector3;
  isPeeking: boolean;
  isRevealed: boolean;
  isHovered: boolean;
  isSelectable: boolean;
  isWinner: boolean;
  isCaughtThief: boolean;
  isMischiefThief: boolean;
  bobSeed: number;
  dispose: () => void;
}

export function buildCharacterSeat(
  seatIndex: number,
  totalSeats: number,
  lookIndex: number,
  tableRadius: number,
  tableTopY: number,
  isSoftwareGl: boolean
): CharacterRig {
  const look: CharacterLook = CHARACTER_LOOKS[lookIndex % CHARACTER_LOOKS.length];
  const disposables: Array<{ dispose: () => void }> = [];

  // Seat 0 faces toward camera (placed at +Z), others evenly around circle
  const angle = (seatIndex / totalSeats) * Math.PI * 2 + Math.PI / 2;
  const seatRadius = tableRadius + 0.78;
  const root = new THREE.Group();
  root.position.set(Math.cos(angle) * seatRadius, 0, Math.sin(angle) * seatRadius);
  // Orient local +Z toward table center (0,0,0)
  root.lookAt(0, 0, 0);

  // Materials
  const chairWoodMat = new THREE.MeshStandardMaterial({
    color: 0x3b2114,
    roughness: 0.48,
    metalness: 0.06,
  });
  const cushionMat = new THREE.MeshStandardMaterial({
    color: 0x6f1d2b,
    roughness: 0.9,
    metalness: 0.0,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9aa52,
    roughness: 0.25,
    metalness: 0.88,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: look.skinTone,
    roughness: 0.68,
    metalness: 0.02,
  });
  const robeMat = new THREE.MeshStandardMaterial({
    color: look.robeColor,
    roughness: 0.84,
    metalness: 0.04,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: look.trimColor,
    roughness: 0.34,
    metalness: 0.72,
  });
  const turbanMat = new THREE.MeshStandardMaterial({
    color: look.turbanColor,
    roughness: 0.76,
    metalness: 0.05,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: look.hairColor,
    roughness: 0.86,
    metalness: 0.0,
  });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf7f2e8,
    roughness: 0.25,
    metalness: 0.0,
  });
  const pupilMat = new THREE.MeshStandardMaterial({
    color: 0x161110,
    roughness: 0.15,
    metalness: 0.1,
  });
  const seatRingMat = new THREE.MeshStandardMaterial({
    color: 0xd4a24c,
    emissive: 0xd4a24c,
    emissiveIntensity: 0.2,
    roughness: 0.35,
    metalness: 0.65,
    transparent: true,
    opacity: 0.55,
  });
  const matGlowMat = new THREE.MeshBasicMaterial({
    color: 0xd4a24c,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  disposables.push(
    chairWoodMat,
    cushionMat,
    brassMat,
    skinMat,
    robeMat,
    trimMat,
    turbanMat,
    hairMat,
    eyeWhiteMat,
    pupilMat,
    seatRingMat,
    matGlowMat
  );

  // Subtle floor ring under chair
  const seatRingGeo = new THREE.RingGeometry(0.46, 0.56, 28);
  const seatRingMesh = new THREE.Mesh(seatRingGeo, seatRingMat);
  seatRingMesh.rotation.x = -Math.PI / 2;
  seatRingMesh.position.y = 0.032;
  root.add(seatRingMesh);
  disposables.push(seatRingGeo);

  // Place mat glow on table right in front of player (in local space, table is toward +Z)
  const matGlowGeo = new THREE.CircleGeometry(0.28, 24);
  const matGlowMesh = new THREE.Mesh(matGlowGeo, matGlowMat);
  matGlowMesh.rotation.x = -Math.PI / 2;
  matGlowMesh.position.set(0, tableTopY + 0.017, 1.32);
  root.add(matGlowMesh);
  disposables.push(matGlowGeo);

  // 1. Carved Teak Chair (grounded at y=0)
  const chairGroup = new THREE.Group();
  const legGeo = new THREE.CylinderGeometry(0.036, 0.028, 0.50, 8);
  const legOffsets = [
    [-0.28, -0.24],
    [0.28, -0.24],
    [-0.28, 0.24],
    [0.28, 0.24],
  ];
  legOffsets.forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, chairWoodMat);
    leg.position.set(lx, 0.25, lz);
    leg.castShadow = !isSoftwareGl;
    chairGroup.add(leg);
  });
  disposables.push(legGeo);

  const seatGeo = new THREE.BoxGeometry(0.66, 0.075, 0.60);
  const seat = new THREE.Mesh(seatGeo, chairWoodMat);
  seat.position.y = 0.51;
  seat.castShadow = !isSoftwareGl;
  seat.receiveShadow = true;
  chairGroup.add(seat);
  disposables.push(seatGeo);

  const cushionGeo = new THREE.BoxGeometry(0.58, 0.07, 0.52);
  const cushion = new THREE.Mesh(cushionGeo, cushionMat);
  cushion.position.y = 0.575;
  cushion.receiveShadow = true;
  chairGroup.add(cushion);
  disposables.push(cushionGeo);

  // Chair backrest (at local -Z)
  const backPostGeo = new THREE.CylinderGeometry(0.034, 0.038, 0.88, 8);
  [-0.28, 0.28].forEach((bx) => {
    const post = new THREE.Mesh(backPostGeo, chairWoodMat);
    post.position.set(bx, 0.96, -0.26);
    post.rotation.x = -0.08;
    post.castShadow = !isSoftwareGl;
    chairGroup.add(post);

    const finialGeo = new THREE.SphereGeometry(0.048, 8, 8);
    const finial = new THREE.Mesh(finialGeo, brassMat);
    finial.position.set(bx, 1.42, -0.30);
    chairGroup.add(finial);
    disposables.push(finialGeo);
  });
  disposables.push(backPostGeo);

  const backPanelGeo = new THREE.BoxGeometry(0.52, 0.58, 0.06);
  const backPanel = new THREE.Mesh(backPanelGeo, cushionMat);
  backPanel.position.set(0, 1.08, -0.27);
  backPanel.rotation.x = -0.08;
  chairGroup.add(backPanel);
  disposables.push(backPanelGeo);

  const crestGeo = new THREE.TorusGeometry(0.09, 0.018, 8, 18);
  const crest = new THREE.Mesh(crestGeo, brassMat);
  crest.position.set(0, 1.12, -0.23);
  chairGroup.add(crest);
  disposables.push(crestGeo);

  root.add(chairGroup);

  // 2. Seated Articulated Character Figurine
  const bodyGroup = new THREE.Group();
  bodyGroup.position.set(0, 0.60, -0.02);

  // Seated lap / lower robe
  const lapGeo = new THREE.BoxGeometry(0.46, 0.20, 0.44);
  const lap = new THREE.Mesh(lapGeo, robeMat);
  lap.position.set(0, 0.10, 0.10);
  lap.castShadow = !isSoftwareGl;
  bodyGroup.add(lap);
  disposables.push(lapGeo);

  // Lower legs resting under table edge
  const shinGeo = new THREE.CylinderGeometry(0.085, 0.072, 0.42, 10);
  [-0.12, 0.12].forEach((sx) => {
    const shin = new THREE.Mesh(shinGeo, robeMat);
    shin.position.set(sx, -0.14, 0.28);
    bodyGroup.add(shin);
  });
  disposables.push(shinGeo);

  // Main torso (tapered royal achkan/robe)
  const torsoGeo = new THREE.CylinderGeometry(0.20, 0.26, 0.56, 14);
  const torso = new THREE.Mesh(torsoGeo, robeMat);
  torso.position.set(0, 0.44, 0.0);
  torso.castShadow = !isSoftwareGl;
  bodyGroup.add(torso);
  disposables.push(torsoGeo);

  // Shoulder mantle / sash trim
  const shoulderGeo = new THREE.CylinderGeometry(0.26, 0.22, 0.14, 14);
  const shoulder = new THREE.Mesh(shoulderGeo, trimMat);
  shoulder.position.set(0, 0.67, 0.0);
  shoulder.scale.set(1.12, 1, 0.84);
  bodyGroup.add(shoulder);
  disposables.push(shoulderGeo);

  // Front gold placket strip
  const placketGeo = new THREE.BoxGeometry(0.055, 0.42, 0.04);
  const placket = new THREE.Mesh(placketGeo, trimMat);
  placket.position.set(0, 0.46, 0.215);
  bodyGroup.add(placket);
  disposables.push(placketGeo);

  // Diagonal sash across chest
  const sashGeo = new THREE.BoxGeometry(0.085, 0.56, 0.41);
  const sash = new THREE.Mesh(sashGeo, turbanMat);
  sash.position.set(0, 0.44, 0.02);
  sash.rotation.z = 0.52;
  sash.scale.set(1, 1, 0.96);
  bodyGroup.add(sash);
  disposables.push(sashGeo);

  // Neck
  const neckGeo = new THREE.CylinderGeometry(0.075, 0.085, 0.12, 10);
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.set(0, 0.77, 0.02);
  bodyGroup.add(neck);
  disposables.push(neckGeo);

  // 3. Head Group (articulated for looks, nods, nervous fidgets)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.93, 0.03);

  const headGeo = new THREE.SphereGeometry(0.165, 16, 14);
  const head = new THREE.Mesh(headGeo, skinMat);
  head.scale.set(0.94, 1.06, 0.98);
  head.castShadow = !isSoftwareGl;
  headGroup.add(head);
  disposables.push(headGeo);

  // Nose
  const noseGeo = new THREE.ConeGeometry(0.026, 0.065, 6);
  const nose = new THREE.Mesh(noseGeo, skinMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, -0.015, 0.165);
  headGroup.add(nose);
  disposables.push(noseGeo);

  // Eyes
  const eyeGeo = new THREE.SphereGeometry(0.024, 8, 8);
  const pupilGeo = new THREE.SphereGeometry(0.013, 8, 8);
  [-0.056, 0.056].forEach((ex) => {
    const eye = new THREE.Mesh(eyeGeo, eyeWhiteMat);
    eye.position.set(ex, 0.025, 0.14);
    headGroup.add(eye);
    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.position.set(ex, 0.025, 0.159);
    headGroup.add(pupil);
  });
  disposables.push(eyeGeo, pupilGeo);

  // Brows
  const browGeo = new THREE.BoxGeometry(0.048, 0.012, 0.014);
  [-0.056, 0.056].forEach((bx) => {
    const brow = new THREE.Mesh(browGeo, hairMat);
    brow.position.set(bx, 0.064, 0.142);
    headGroup.add(brow);
  });
  disposables.push(browGeo);

  // Optional Glasses
  if (look.hasGlasses) {
    const rimGeo = new THREE.TorusGeometry(0.036, 0.006, 6, 16);
    [-0.056, 0.056].forEach((gx) => {
      const glass = new THREE.Mesh(rimGeo, brassMat);
      glass.position.set(gx, 0.025, 0.156);
      headGroup.add(glass);
    });
    const bridgeGeo = new THREE.BoxGeometry(0.04, 0.008, 0.008);
    const bridge = new THREE.Mesh(bridgeGeo, brassMat);
    bridge.position.set(0, 0.028, 0.158);
    headGroup.add(bridge);
    disposables.push(rimGeo, bridgeGeo);
  }

  // Optional Mustache & Beard
  if (look.hasMustache) {
    const stacheGeo = new THREE.BoxGeometry(0.09, 0.022, 0.03);
    const stache = new THREE.Mesh(stacheGeo, hairMat);
    stache.position.set(0, -0.055, 0.148);
    headGroup.add(stache);
    disposables.push(stacheGeo);
  }
  if (look.hasBeard) {
    const beardGeo = new THREE.SphereGeometry(0.115, 10, 8);
    const beard = new THREE.Mesh(beardGeo, hairMat);
    beard.scale.set(0.95, 0.85, 0.65);
    beard.position.set(0, -0.105, 0.095);
    headGroup.add(beard);
    disposables.push(beardGeo);
  }

  // Distinct Headgear per character style
  if (look.hatStyle === 'turban') {
    const turbBaseGeo = new THREE.TorusGeometry(0.145, 0.068, 12, 22);
    const turbBase = new THREE.Mesh(turbBaseGeo, turbanMat);
    turbBase.rotation.x = Math.PI / 2 - 0.12;
    turbBase.position.set(0, 0.10, -0.01);
    headGroup.add(turbBase);
    const turbTopGeo = new THREE.SphereGeometry(0.14, 12, 10);
    const turbTop = new THREE.Mesh(turbTopGeo, turbanMat);
    turbTop.position.set(0, 0.135, -0.02);
    turbTop.scale.set(1.04, 0.72, 1.06);
    headGroup.add(turbTop);
    const jewelGeo = new THREE.OctahedronGeometry(0.036, 0);
    const jewel = new THREE.Mesh(jewelGeo, brassMat);
    jewel.position.set(0, 0.13, 0.155);
    headGroup.add(jewel);
    disposables.push(turbBaseGeo, turbTopGeo, jewelGeo);
  } else if (look.hatStyle === 'dupatta') {
    const veilGeo = new THREE.SphereGeometry(0.185, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.65);
    const veil = new THREE.Mesh(veilGeo, turbanMat);
    veil.position.set(0, 0.04, -0.025);
    headGroup.add(veil);
    const drapeGeo = new THREE.BoxGeometry(0.28, 0.34, 0.14);
    const drape = new THREE.Mesh(drapeGeo, turbanMat);
    drape.position.set(0, -0.10, -0.11);
    headGroup.add(drape);
    const bindiGeo = new THREE.SphereGeometry(0.015, 8, 8);
    const bindi = new THREE.Mesh(bindiGeo, brassMat);
    bindi.position.set(0, 0.085, 0.156);
    headGroup.add(bindi);
    disposables.push(veilGeo, drapeGeo, bindiGeo);
  } else if (look.hatStyle === 'bun') {
    const hairCapGeo = new THREE.SphereGeometry(0.168, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
    const hairCap = new THREE.Mesh(hairCapGeo, hairMat);
    hairCap.position.set(0, 0.035, -0.01);
    headGroup.add(hairCap);
    const bunGeo = new THREE.SphereGeometry(0.075, 10, 10);
    const bun = new THREE.Mesh(bunGeo, hairMat);
    bun.position.set(0, 0.09, -0.16);
    headGroup.add(bun);
    const pinGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6);
    const pin = new THREE.Mesh(pinGeo, brassMat);
    pin.rotation.z = Math.PI / 3;
    pin.position.set(0, 0.10, -0.17);
    headGroup.add(pin);
    disposables.push(hairCapGeo, bunGeo, pinGeo);
  } else if (look.hatStyle === 'feathered') {
    const capGeo = new THREE.CylinderGeometry(0.15, 0.165, 0.11, 16);
    const cap = new THREE.Mesh(capGeo, turbanMat);
    cap.position.set(0, 0.125, -0.01);
    headGroup.add(cap);
    const featherGeo = new THREE.ConeGeometry(0.036, 0.22, 6);
    const feather = new THREE.Mesh(featherGeo, brassMat);
    feather.position.set(0.09, 0.23, 0.04);
    feather.rotation.z = -0.35;
    headGroup.add(feather);
    disposables.push(capGeo, featherGeo);
  } else if (look.hatStyle === 'helmet') {
    const helmGeo = new THREE.SphereGeometry(0.178, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58);
    const helm = new THREE.Mesh(helmGeo, brassMat);
    helm.position.set(0, 0.055, 0);
    headGroup.add(helm);
    const crestSpikeGeo = new THREE.ConeGeometry(0.032, 0.14, 8);
    const crestSpike = new THREE.Mesh(crestSpikeGeo, trimMat);
    crestSpike.position.set(0, 0.26, 0);
    headGroup.add(crestSpike);
    disposables.push(helmGeo, crestSpikeGeo);
  } else {
    // crown_cap
    const cCapGeo = new THREE.CylinderGeometry(0.155, 0.168, 0.12, 10);
    const cCap = new THREE.Mesh(cCapGeo, turbanMat);
    cCap.position.set(0, 0.13, 0);
    headGroup.add(cCap);
    const cBandGeo = new THREE.TorusGeometry(0.165, 0.016, 8, 20);
    const cBand = new THREE.Mesh(cBandGeo, brassMat);
    cBand.rotation.x = Math.PI / 2;
    cBand.position.set(0, 0.085, 0);
    headGroup.add(cBand);
    disposables.push(cCapGeo, cBandGeo);
  }

  bodyGroup.add(headGroup);

  // 4. Articulated Left & Right Arms (pointing toward table +Z!)
  const upperArmGeo = new THREE.CylinderGeometry(0.064, 0.056, 0.34, 8);
  const forearmGeo = new THREE.CylinderGeometry(0.052, 0.044, 0.32, 8);
  const handGeo = new THREE.SphereGeometry(0.052, 8, 8);
  disposables.push(upperArmGeo, forearmGeo, handGeo);

  const buildArm = (side: -1 | 1) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.25, 0.62, 0.03);

    const upper = new THREE.Mesh(upperArmGeo, robeMat);
    upper.position.set(side * 0.03, -0.14, 0.08);
    upper.rotation.x = -0.58;
    upper.rotation.z = side * 0.18;
    upper.castShadow = !isSoftwareGl;
    armPivot.add(upper);

    const fore = new THREE.Mesh(forearmGeo, robeMat);
    fore.position.set(side * 0.02, -0.27, 0.29);
    fore.rotation.x = -1.25;
    armPivot.add(fore);

    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.set(side * 0.01, -0.31, 0.44);
    armPivot.add(hand);

    return armPivot;
  };

  const leftArmGroup = buildArm(-1);
  const rightArmGroup = buildArm(1);
  bodyGroup.add(leftArmGroup, rightArmGroup);

  root.add(bodyGroup);

  // 5. Invisible Raycast Proxy Cylinder for effortless click/hover selection
  const hitboxGeo = new THREE.CylinderGeometry(0.46, 0.46, 1.85, 10);
  const hitboxMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitboxMesh = new THREE.Mesh(hitboxGeo, hitboxMat);
  hitboxMesh.position.set(0, 0.95, 0.1);
  hitboxMesh.userData = { seatIndex, isSeatHitbox: true };
  hitboxMesh.layers.set(1);
  root.add(hitboxMesh);
  disposables.push(hitboxGeo, hitboxMat);

  // Compute table-top world position where this seat's chit lands
  const chitDist = 1.38;
  const chitSeatPos = new THREE.Vector3(
    Math.cos(angle) * chitDist,
    tableTopY + 0.028,
    Math.sin(angle) * chitDist
  );

  return {
    seatIndex,
    root,
    bodyGroup,
    headGroup,
    leftArmGroup,
    rightArmGroup,
    seatRingMesh,
    seatRingMat,
    matGlowMesh,
    matGlowMat,
    hitboxMesh,
    headAnchorWorldPos: new THREE.Vector3(),
    chitSeatPos,
    seatAngle: angle,
    tellStyle: 'calm',
    isAccusing: false,
    accuseTargetPos: new THREE.Vector3(),
    isPeeking: false,
    isRevealed: false,
    isHovered: false,
    isSelectable: false,
    isWinner: false,
    isCaughtThief: false,
    isMischiefThief: false,
    bobSeed: seatIndex * 1.73 + 0.5,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
