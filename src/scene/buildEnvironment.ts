import * as THREE from 'three';
import {
  createCarpetTexture,
  createContactShadowTexture,
  createMarbleFloorTexture,
  createVelvetClothTexture,
  createWalnutWoodTexture,
} from './textures';

export interface EnvironmentRig {
  group: THREE.Group;
  tableTopY: number;
  tableRadius: number;
  dustPoints: THREE.Points;
  bowlGroup: THREE.Group;
  chandelierGroup: THREE.Group;
  dispose: () => void;
}

export function buildEnvironment(maxAnisotropy: number, isSoftwareGl: boolean): EnvironmentRig {
  const group = new THREE.Group();
  const tableTopY = 0.88;
  const tableRadius = 2.45;
  const disposables: Array<{ dispose: () => void }> = [];

  const woodTex = createWalnutWoodTexture(maxAnisotropy);
  const velvetTex = createVelvetClothTexture(maxAnisotropy);
  const carpetTex = createCarpetTexture(maxAnisotropy);
  const marbleTex = createMarbleFloorTexture(maxAnisotropy);
  const shadowTex = createContactShadowTexture();
  disposables.push(woodTex, velvetTex, carpetTex, marbleTex, shadowTex);

  // Materials with strong roughness/metalness contrast
  const marbleMat = new THREE.MeshStandardMaterial({
    map: marbleTex,
    roughness: 0.34,
    metalness: 0.12,
  });
  const carpetMat = new THREE.MeshStandardMaterial({
    map: carpetTex,
    roughness: 0.94,
    metalness: 0.0,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    roughness: 0.42,
    metalness: 0.08,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x2c1810,
    roughness: 0.52,
    metalness: 0.06,
  });
  const velvetMat = new THREE.MeshStandardMaterial({
    map: velvetTex,
    roughness: 0.92,
    metalness: 0.02,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9aa52,
    roughness: 0.24,
    metalness: 0.9,
  });
  const antiqueBrassMat = new THREE.MeshStandardMaterial({
    color: 0x9b7434,
    roughness: 0.38,
    metalness: 0.82,
  });
  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0x2d222c,
    roughness: 0.78,
    metalness: 0.05,
  });
  const curtainMat = new THREE.MeshStandardMaterial({
    color: 0x451520,
    roughness: 0.92,
    metalness: 0.0,
  });
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffebb8,
    emissive: 0xffb347,
    emissiveIntensity: 1.9,
    roughness: 0.2,
    metalness: 0.0,
  });
  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
  });
  disposables.push(
    marbleMat,
    carpetMat,
    woodMat,
    darkWoodMat,
    velvetMat,
    brassMat,
    antiqueBrassMat,
    pillarMat,
    curtainMat,
    lanternGlowMat,
    contactShadowMat
  );

  // 1. Floor (Marble + elevated woven Mughal carpet)
  const floorGeo = new THREE.CircleGeometry(22, 48);
  const floor = new THREE.Mesh(floorGeo, marbleMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0;
  floor.receiveShadow = true;
  group.add(floor);
  disposables.push(floorGeo);

  const carpetGeo = new THREE.CylinderGeometry(4.95, 5.02, 0.025, 48);
  const carpet = new THREE.Mesh(carpetGeo, carpetMat);
  carpet.position.y = 0.0125;
  carpet.receiveShadow = true;
  group.add(carpet);
  disposables.push(carpetGeo);

  // Ground contact shadow beneath pedestal table
  const tableShadowGeo = new THREE.PlaneGeometry(5.2, 5.2);
  const tableShadow = new THREE.Mesh(tableShadowGeo, contactShadowMat);
  tableShadow.rotation.x = -Math.PI / 2;
  tableShadow.position.y = 0.028;
  group.add(tableShadow);
  disposables.push(tableShadowGeo);

  // 2. Royal Carved Pedestal Table (composite multi-part)
  const tableGroup = new THREE.Group();

  // Pedestal base ring
  const basePlateGeo = new THREE.CylinderGeometry(1.18, 1.38, 0.11, 24);
  const basePlate = new THREE.Mesh(basePlateGeo, darkWoodMat);
  basePlate.position.y = 0.08;
  basePlate.castShadow = !isSoftwareGl;
  basePlate.receiveShadow = true;
  tableGroup.add(basePlate);
  disposables.push(basePlateGeo);

  const baseBrassGeo = new THREE.TorusGeometry(1.26, 0.032, 10, 36);
  const baseBrass = new THREE.Mesh(baseBrassGeo, brassMat);
  baseBrass.rotation.x = Math.PI / 2;
  baseBrass.position.y = 0.135;
  tableGroup.add(baseBrass);
  disposables.push(baseBrassGeo);

  // Lathe pedestal column
  const lathePoints = [
    new THREE.Vector2(0.01, 0.12),
    new THREE.Vector2(0.55, 0.14),
    new THREE.Vector2(0.42, 0.25),
    new THREE.Vector2(0.28, 0.36),
    new THREE.Vector2(0.46, 0.50),
    new THREE.Vector2(0.32, 0.65),
    new THREE.Vector2(0.68, 0.78),
    new THREE.Vector2(0.01, 0.78),
  ];
  const pedestalGeo = new THREE.LatheGeometry(lathePoints, 24);
  const pedestal = new THREE.Mesh(pedestalGeo, darkWoodMat);
  pedestal.castShadow = !isSoftwareGl;
  pedestal.receiveShadow = true;
  tableGroup.add(pedestal);
  disposables.push(pedestalGeo);

  // Brass collar around middle of pedestal
  const collarGeo = new THREE.TorusGeometry(0.455, 0.025, 10, 28);
  const collar = new THREE.Mesh(collarGeo, brassMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.50;
  tableGroup.add(collar);
  disposables.push(collarGeo);

  // 4 sweeping carved legs
  const legGeo = new THREE.BoxGeometry(0.18, 0.14, 1.15);
  for (let i = 0; i < 4; i++) {
    const leg = new THREE.Mesh(legGeo, darkWoodMat);
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
    leg.position.set(Math.cos(angle) * 0.72, 0.15, Math.sin(angle) * 0.72);
    leg.rotation.y = -angle + Math.PI / 2;
    leg.castShadow = !isSoftwareGl;
    tableGroup.add(leg);
  }
  disposables.push(legGeo);

  // Main wooden tabletop slab
  const slabGeo = new THREE.CylinderGeometry(tableRadius, tableRadius - 0.08, 0.12, 48);
  const slab = new THREE.Mesh(slabGeo, woodMat);
  slab.position.y = tableTopY - 0.06;
  slab.castShadow = !isSoftwareGl;
  slab.receiveShadow = true;
  tableGroup.add(slab);
  disposables.push(slabGeo);

  // Raised molded wooden outer rim
  const rimGeo = new THREE.TorusGeometry(tableRadius - 0.04, 0.065, 14, 64);
  const rim = new THREE.Mesh(rimGeo, darkWoodMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = tableTopY + 0.01;
  rim.receiveShadow = true;
  tableGroup.add(rim);
  disposables.push(rimGeo);

  // Brass inlay trim ring on tabletop
  const trimRingGeo = new THREE.TorusGeometry(1.94, 0.022, 10, 64);
  const trimRing = new THREE.Mesh(trimRingGeo, brassMat);
  trimRing.rotation.x = Math.PI / 2;
  trimRing.position.y = tableTopY + 0.014;
  tableGroup.add(trimRing);
  disposables.push(trimRingGeo);

  // Recessed crimson velvet cloth center
  const velvetGeo = new THREE.CylinderGeometry(1.92, 1.92, 0.018, 48);
  const velvet = new THREE.Mesh(velvetGeo, velvetMat);
  velvet.position.y = tableTopY + 0.005;
  velvet.receiveShadow = true;
  tableGroup.add(velvet);
  disposables.push(velvetGeo);

  // Center brass tossing bowl (decorative tray where chits shake/spawn)
  const bowlGroup = new THREE.Group();
  bowlGroup.position.y = tableTopY + 0.015;
  const bowlLathe = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.32, 0.0),
    new THREE.Vector2(0.45, 0.04),
    new THREE.Vector2(0.51, 0.095),
    new THREE.Vector2(0.47, 0.095),
    new THREE.Vector2(0.40, 0.045),
    new THREE.Vector2(0.30, 0.02),
    new THREE.Vector2(0.01, 0.02),
  ];
  const bowlGeo = new THREE.LatheGeometry(bowlLathe, 32);
  const bowlMesh = new THREE.Mesh(bowlGeo, brassMat);
  bowlMesh.castShadow = !isSoftwareGl;
  bowlMesh.receiveShadow = true;
  bowlGroup.add(bowlMesh);
  disposables.push(bowlGeo);

  // Subtle decorative table props (small antique brass incense/ledger candle pair on far edges would clutter seats, keep center pure!)
  tableGroup.add(bowlGroup);
  group.add(tableGroup);

  // 3. Palace Parlor Colonnade Perimeter (circular — gorgeous from 360°)
  const colRadius = 8.4;
  const colCount = 8;
  const wallGeo = new THREE.CylinderGeometry(9.6, 9.6, 7.6, 32, 1, true);
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x1d1622,
    roughness: 0.9,
    metalness: 0.05,
    side: THREE.BackSide,
  });
  const wall = new THREE.Mesh(wallGeo, wallMat);
  wall.position.y = 3.8;
  group.add(wall);
  disposables.push(wallGeo, wallMat);

  const pillarShaftGeo = new THREE.CylinderGeometry(0.28, 0.34, 6.2, 12);
  const pillarCapGeo = new THREE.CylinderGeometry(0.48, 0.30, 0.32, 12);
  const pillarBaseGeo = new THREE.BoxGeometry(0.84, 0.36, 0.84);
  const brassBandGeo = new THREE.TorusGeometry(0.32, 0.032, 8, 20);
  const drapeGeo = new THREE.CylinderGeometry(1.15, 1.35, 5.2, 12, 1, true, -0.5, 1.0);
  const sconceBracketGeo = new THREE.BoxGeometry(0.08, 0.16, 0.28);
  const sconceGlobeGeo = new THREE.SphereGeometry(0.11, 10, 10);
  disposables.push(
    pillarShaftGeo,
    pillarCapGeo,
    pillarBaseGeo,
    brassBandGeo,
    drapeGeo,
    sconceBracketGeo,
    sconceGlobeGeo
  );

  for (let i = 0; i < colCount; i++) {
    const a = (i / colCount) * Math.PI * 2;
    const pGroup = new THREE.Group();
    pGroup.position.set(Math.cos(a) * colRadius, 0, Math.sin(a) * colRadius);
    pGroup.lookAt(0, 0, 0);

    const pBase = new THREE.Mesh(pillarBaseGeo, pillarMat);
    pBase.position.y = 0.18;
    pGroup.add(pBase);

    const shaft = new THREE.Mesh(pillarShaftGeo, pillarMat);
    shaft.position.y = 3.25;
    pGroup.add(shaft);

    const cap = new THREE.Mesh(pillarCapGeo, antiqueBrassMat);
    cap.position.y = 6.32;
    pGroup.add(cap);

    const band = new THREE.Mesh(brassBandGeo, brassMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 1.6;
    pGroup.add(band);

    // Wall sconce lantern facing center
    const sconce = new THREE.Mesh(sconceBracketGeo, antiqueBrassMat);
    sconce.position.set(0, 3.05, 0.36);
    pGroup.add(sconce);

    const globe = new THREE.Mesh(sconceGlobeGeo, lanternGlowMat);
    globe.position.set(0, 3.22, 0.44);
    pGroup.add(globe);

    group.add(pGroup);

    // Curtain drape between pillars
    const midA = a + Math.PI / colCount;
    const drape = new THREE.Mesh(drapeGeo, curtainMat);
    drape.position.set(Math.cos(midA) * 9.0, 2.9, Math.sin(midA) * 9.0);
    drape.lookAt(0, 2.9, 0);
    group.add(drape);
  }

  // Upper cornice ring
  const corniceGeo = new THREE.TorusGeometry(colRadius, 0.28, 12, 48);
  const cornice = new THREE.Mesh(corniceGeo, antiqueBrassMat);
  cornice.rotation.x = Math.PI / 2;
  cornice.position.y = 6.55;
  group.add(cornice);
  disposables.push(corniceGeo);

  // 4. Overhead Royal Brass Chandelier (placed high at y=4.65 so never occludes camera!)
  const chandelierGroup = new THREE.Group();
  chandelierGroup.position.set(0, 4.75, 0);

  const chainGeo = new THREE.CylinderGeometry(0.035, 0.035, 2.8, 8);
  const chain = new THREE.Mesh(chainGeo, antiqueBrassMat);
  chain.position.y = 1.4;
  chandelierGroup.add(chain);
  disposables.push(chainGeo);

  const ringGeo = new THREE.TorusGeometry(1.15, 0.055, 10, 32);
  const ring = new THREE.Mesh(ringGeo, brassMat);
  ring.rotation.x = Math.PI / 2;
  chandelierGroup.add(ring);
  disposables.push(ringGeo);

  const spokeGeo = new THREE.CylinderGeometry(0.02, 0.02, 1.15, 6);
  const lampGeo = new THREE.SphereGeometry(0.095, 10, 10);
  const cupGeo = new THREE.CylinderGeometry(0.11, 0.05, 0.08, 10);
  disposables.push(spokeGeo, lampGeo, cupGeo);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const spoke = new THREE.Mesh(spokeGeo, brassMat);
    spoke.position.set(Math.cos(a) * 0.57, 0.14, Math.sin(a) * 0.57);
    spoke.rotation.z = Math.PI / 2 - 0.24;
    spoke.rotation.y = -a;
    chandelierGroup.add(spoke);

    const cup = new THREE.Mesh(cupGeo, antiqueBrassMat);
    cup.position.set(Math.cos(a) * 1.15, 0.08, Math.sin(a) * 1.15);
    chandelierGroup.add(cup);

    const lamp = new THREE.Mesh(lampGeo, lanternGlowMat);
    lamp.position.set(Math.cos(a) * 1.15, 0.2, Math.sin(a) * 1.15);
    chandelierGroup.add(lamp);
  }
  group.add(chandelierGroup);

  // 5. Floating warm gilded dust motes
  const moteCount = 90;
  const positions = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    const r = Math.random() * 5.2;
    const theta = Math.random() * Math.PI * 2;
    positions[i * 3] = Math.cos(theta) * r;
    positions[i * 3 + 1] = 1.0 + Math.random() * 3.4;
    positions[i * 3 + 2] = Math.sin(theta) * r;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xf2c978,
    size: 0.055,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  group.add(dustPoints);
  disposables.push(dustGeo, dustMat);

  return {
    group,
    tableTopY,
    tableRadius,
    dustPoints,
    bowlGroup,
    chandelierGroup,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
