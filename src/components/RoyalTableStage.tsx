import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ROLE_DEFS } from '../game/roles';
import {
  CameraPreset,
  GamePhase,
  PlayerConfig,
  PlayerRoundState,
  PointPresetId,
  RoleId,
  ScreenAnchor,
  SwapEvent,
} from '../game/types';
import { CharacterRig, buildCharacterSeat } from '../scene/buildCharacter';
import { ChitRig, buildChit } from '../scene/buildChit';
import { EnvironmentRig, buildEnvironment } from '../scene/buildEnvironment';

export interface BurstRequest {
  id: number;
  seatIndex: number; // -1 for table center
  colorHex: string;
  count?: number;
}

export interface StageStateProps {
  players: PlayerConfig[];
  roundStates: PlayerRoundState[];
  phase: GamePhase;
  pointPreset: PointPresetId;
  activeSeatIndex: number;
  accuserSeatIndex: number;
  accusedSeatIndex: number;
  winnerSeatIndex: number;
  cameraPreset: CameraPreset;
  cameraResetSignal: number;
  selectableSeatIndices: number[];
  eliminatedSeatIndices: number[];
  swapEvent: SwapEvent | null;
  burstRequest: BurstRequest | null;
  lastJudgmentCorrect: boolean | null;
  onSeatClick: (seatIndex: number) => void;
  onAnchorsUpdate: (anchors: ScreenAnchor[]) => void;
  onWebGLUnavailable?: () => void;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  rotSpeed: THREE.Vector3;
}

// Reusable scratch math objects (zero GC inside animation loop)
const _v3A = new THREE.Vector3();
const _v3B = new THREE.Vector3();
const _v3Proj = new THREE.Vector3();
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();
const _tempColor = new THREE.Color();

export function RoyalTableStage(props: StageStateProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef<StageStateProps>(props);
  stateRef.current = props;

  // Store imperative handle methods across React renders
  const syncSeatsRef = useRef<(() => void) | null>(null);
  const syncChitRoleRef = useRef<((seatIndex: number, roleId: RoleId) => void) | null>(null);
  const triggerSwapRef = useRef<((fromSeat: number, toSeat: number) => void) | null>(null);
  const triggerCameraGoalRef = useRef<((pos: THREE.Vector3, look: THREE.Vector3) => void) | null>(null);
  const spawnBurstRef = useRef<((req: BurstRequest) => void) | null>(null);
  const tossResetRef = useRef<(() => void) | null>(null);
  const lastBurstIdRef = useRef<number>(-1);
  const lastSwapIdRef = useRef<number>(-1);
  const lastPhaseRef = useRef<GamePhase>(props.phase);
  const lastCameraSignalRef = useRef<number>(props.cameraResetSignal);
  const lastPresetRef = useRef<CameraPreset>(props.cameraPreset);
  const lastSeatKeyRef = useRef<string>('');
  const lastChitRolesRef = useRef<string>('');

  // One-time Three.js scene initialization
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Detect software WebGL strictly for rendering cost (never altering scene content)
    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      stateRef.current.onWebGLUnavailable?.();
      return;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x120d16);
    scene.fog = new THREE.FogExp2(0x120d16, 0.055);

    // Zero-dependency procedural studio reflection environment
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 60);
    camera.position.set(0, 5.4, 8.1);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 4.2;
    controls.maxDistance = 12.2;
    controls.minPolarAngle = 0.22;
    controls.maxPolarAngle = Math.PI / 2 - 0.12;
    controls.target.set(0, 1.05, 0);
    controls.update();

    // Balanced warm/cool studio lighting rig (max 1 shadow-casting directional light)
    const hemiLight = new THREE.HemisphereLight(0x8899c8, 0x3b2116, 0.72);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffe0ad, 2.15);
    keyLight.position.set(4.8, 8.5, 5.5);
    keyLight.castShadow = !isSoftwareGl;
    if (keyLight.castShadow) {
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 22;
      keyLight.shadow.camera.left = -6;
      keyLight.shadow.camera.right = 6;
      keyLight.shadow.camera.top = 6;
      keyLight.shadow.camera.bottom = -6;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7ca2d8, 0.78);
    rimLight.position.set(-5.5, 4.5, -5.5);
    scene.add(rimLight);

    const tableWarmPoint = new THREE.PointLight(0xffb85c, 2.8, 10, 1.6);
    tableWarmPoint.position.set(0, 3.35, 0);
    scene.add(tableWarmPoint);

    // Focused spotlight pool that glides onto active speaker / accuser / winner
    const focusSpot = new THREE.SpotLight(0xffda8a, 0, 12, Math.PI / 9, 0.55, 1.4);
    focusSpot.position.set(0, 5.6, 0);
    focusSpot.target.position.set(0, 0.9, 0);
    scene.add(focusSpot, focusSpot.target);

    // Build parlor & table
    const envRig: EnvironmentRig = buildEnvironment(maxAniso, isSoftwareGl);
    scene.add(envRig.group);

    // Dynamic groups for seats & chits
    const seatsGroup = new THREE.Group();
    const chitsGroup = new THREE.Group();
    const burstGroup = new THREE.Group();
    scene.add(seatsGroup, chitsGroup, burstGroup);

    let seatRigs: CharacterRig[] = [];
    let chitRigs: ChitRig[] = [];
    let hitboxes: THREE.Mesh[] = [];
    let activeSwapAnim: { fromSeat: number; toSeat: number; startTime: number; duration: number } | null = null;
    const bursts: BurstParticle[] = [];
    const burstGeo = new THREE.OctahedronGeometry(0.055, 0);

    // Camera transition state
    let camTransitionActive = false;
    const camGoalPos = new THREE.Vector3();
    const camGoalLook = new THREE.Vector3();

    const onControlStart = () => {
      camTransitionActive = false;
    };
    controls.addEventListener('start', onControlStart);

    triggerCameraGoalRef.current = (pos: THREE.Vector3, look: THREE.Vector3) => {
      camGoalPos.copy(pos);
      camGoalLook.copy(look);
      camTransitionActive = true;
    };

    const rebuildSeatsAndChits = () => {
      const s = stateRef.current;
      // Clean previous
      seatRigs.forEach((r) => {
        seatsGroup.remove(r.root);
        r.dispose();
      });
      chitRigs.forEach((c) => {
        chitsGroup.remove(c.root);
        c.dispose();
      });
      seatRigs = [];
      chitRigs = [];
      hitboxes = [];

      const count = s.players.length;
      s.players.forEach((player, idx) => {
        const rig = buildCharacterSeat(
          idx,
          count,
          player.lookIndex,
          envRig.tableRadius,
          envRig.tableTopY,
          isSoftwareGl
        );
        seatsGroup.add(rig.root);
        seatRigs.push(rig);
        hitboxes.push(rig.hitboxMesh);

        const roleId = s.roundStates[idx]?.roleId ?? 'thief';
        const chit = buildChit(idx, roleId, s.pointPreset, maxAniso, isSoftwareGl);
        // Place neatly in center tray by default
        const a = (idx / count) * Math.PI * 2;
        chit.root.position.set(Math.cos(a) * 0.24, envRig.tableTopY + 0.06 + idx * 0.015, Math.sin(a) * 0.24);
        chit.scatterPos.set(Math.cos(a) * 0.68, envRig.tableTopY + 0.032, Math.sin(a) * 0.68);
        chit.scatterYaw = a + (idx % 2 === 0 ? 0.5 : -0.6);
        chitsGroup.add(chit.root);
        chitRigs.push(chit);
      });
    };

    syncSeatsRef.current = rebuildSeatsAndChits;

    // Rebuild a single chit's canvas face in-place when its online role becomes revealed or swapped
    syncChitRoleRef.current = (seatIndex: number, roleId: RoleId) => {
      const old = chitRigs[seatIndex];
      const s = stateRef.current;
      if (!old) return;
      const next = buildChit(seatIndex, roleId, s.pointPreset, maxAniso, isSoftwareGl);
      next.root.position.copy(old.root.position);
      next.root.rotation.copy(old.root.rotation);
      next.root.scale.copy(old.root.scale);
      next.scatterPos.copy(old.scatterPos);
      next.scatterYaw = old.scatterYaw;
      next.leftFlapPivot.rotation.copy(old.leftFlapPivot.rotation);
      next.rightFlapPivot.rotation.copy(old.rightFlapPivot.rotation);
      chitsGroup.remove(old.root);
      old.dispose();
      chitsGroup.add(next.root);
      chitRigs[seatIndex] = next;
    };

    // Physically swap two chits across the 3D table with opposite high parabolic arcs!
    triggerSwapRef.current = (fromSeat: number, toSeat: number) => {
      const a = chitRigs[fromSeat];
      const b = chitRigs[toSeat];
      if (!a || !b) return;
      chitRigs[fromSeat] = b;
      chitRigs[toSeat] = a;
      activeSwapAnim = { fromSeat, toSeat, startTime: elapsed, duration: 0.95 };
      if (spawnBurstRef.current) {
        spawnBurstRef.current({ id: Date.now(), seatIndex: fromSeat, colorHex: '#d94848', count: 18 });
        spawnBurstRef.current({ id: Date.now() + 1, seatIndex: toSeat, colorHex: '#f5ca60', count: 22 });
      }
    };

    rebuildSeatsAndChits();
    lastSeatKeyRef.current = stateRef.current.players.map((p) => `${p.id}:${p.lookIndex}`).join('|');

    // Burst spawner
    spawnBurstRef.current = (req: BurstRequest) => {
      const origin = new THREE.Vector3(0, envRig.tableTopY + 0.35, 0);
      if (req.seatIndex >= 0 && seatRigs[req.seatIndex]) {
        const rig = seatRigs[req.seatIndex];
        origin.set(rig.root.position.x * 0.72, envRig.tableTopY + 0.55, rig.root.position.z * 0.72);
      }
      const count = req.count ?? 28;
      const mat = new THREE.MeshStandardMaterial({
        color: req.colorHex,
        emissive: req.colorHex,
        emissiveIntensity: 0.75,
        roughness: 0.3,
        metalness: 0.65,
      });
      for (let i = 0; i < count; i++) {
        const mesh = new THREE.Mesh(burstGeo, mat);
        mesh.position.copy(origin);
        const theta = Math.random() * Math.PI * 2;
        const speed = 1.2 + Math.random() * 2.4;
        const vel = new THREE.Vector3(
          Math.cos(theta) * speed,
          2.2 + Math.random() * 2.8,
          Math.sin(theta) * speed
        );
        mesh.scale.setScalar(0.6 + Math.random() * 0.9);
        burstGroup.add(mesh);
        bursts.push({
          mesh,
          vel,
          life: 0,
          maxLife: 1.0 + Math.random() * 0.7,
          rotSpeed: new THREE.Vector3(
            (Math.random() - 0.5) * 10,
            (Math.random() - 0.5) * 10,
            (Math.random() - 0.5) * 10
          ),
        });
      }
    };

    // Raycasting setup for clickable seated players
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let hoveredSeat = -1;
    let lastMoveRaycast = 0;
    let pointerDownPos = { x: 0, y: 0 };

    const updatePointer = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerMove = (ev: PointerEvent) => {
      const now = performance.now();
      if (now - lastMoveRaycast < 45) return;
      lastMoveRaycast = now;
      const s = stateRef.current;
      if (s.selectableSeatIndices.length === 0) {
        if (hoveredSeat !== -1) {
          hoveredSeat = -1;
          renderer.domElement.style.cursor = 'grab';
        }
        return;
      }
      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(hitboxes, false);
      const nextSeat = hits.length > 0 ? Number(hits[0].object.userData.seatIndex) : -1;
      if (nextSeat !== -1 && s.selectableSeatIndices.includes(nextSeat)) {
        hoveredSeat = nextSeat;
        renderer.domElement.style.cursor = 'pointer';
      } else {
        hoveredSeat = -1;
        renderer.domElement.style.cursor = 'grab';
      }
    };

    const onPointerDown = (ev: PointerEvent) => {
      pointerDownPos = { x: ev.clientX, y: ev.clientY };
    };

    const onPointerUp = (ev: PointerEvent) => {
      const dx = ev.clientX - pointerDownPos.x;
      const dy = ev.clientY - pointerDownPos.y;
      if (dx * dx + dy * dy > 36) return; // ignore drag orbit
      const s = stateRef.current;
      if (s.selectableSeatIndices.length === 0) return;
      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(hitboxes, false);
      if (hits.length > 0) {
        const seatIdx = Number(hits[0].object.userData.seatIndex);
        if (s.selectableSeatIndices.includes(seatIdx)) {
          s.onSeatClick(seatIdx);
        }
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // WebGL context loss safety
    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Main animation loop with software WebGL pacing
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;
    let tossStartTime = 0;
    let lastAnchorBroadcast = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function updateLoop(now: number) {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      const s = stateRef.current;

      // Subtle slow orbit in lobby when user isn't dragging
      if (s.phase === 'lobby' && !camTransitionActive) {
        const orbitRadius = 8.4;
        const speed = 0.085;
        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          Math.sin(elapsed * speed) * orbitRadius,
          1.4,
          dt
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          Math.cos(elapsed * speed) * orbitRadius,
          1.4,
          dt
        );
        camera.position.y = THREE.MathUtils.damp(camera.position.y, 4.35, 1.4, dt);
        controls.target.set(0, 1.15, 0);
      } else if (camTransitionActive) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, camGoalPos.x, 3.6, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, camGoalPos.y, 3.6, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, camGoalPos.z, 3.6, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, camGoalLook.x, 4.2, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, camGoalLook.y, 4.2, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, camGoalLook.z, 4.2, dt);
        if (
          camera.position.distanceTo(camGoalPos) < 0.05 &&
          controls.target.distanceTo(camGoalLook) < 0.05
        ) {
          camTransitionActive = false;
        }
      }

      controls.update();

      // Dust motes drift gently
      envRig.dustPoints.rotation.y = elapsed * 0.03;
      envRig.chandelierGroup.rotation.z = Math.sin(elapsed * 0.55) * 0.008;

      // Focus spotlight glides toward active speaker / winner / accuser
      let spotTargetIdx = -1;
      let spotColorHex = '#ffda8a';
      if (s.phase === 'match_over' && s.winnerSeatIndex >= 0) {
        spotTargetIdx = s.winnerSeatIndex;
        spotColorHex = '#f5ca60';
      } else if (
        s.phase === 'king_reveal' ||
        s.phase === 'queen_reveal' ||
        s.phase === 'minister_reveal' ||
        s.phase === 'police_reveal' ||
        s.phase === 'extra_reveal'
      ) {
        spotTargetIdx = s.activeSeatIndex;
        const rId = s.roundStates[s.activeSeatIndex]?.roleId;
        spotColorHex = rId ? ROLE_DEFS[rId].accentHex : '#ffda8a';
      } else if (s.phase === 'judgment_reveal' && s.accusedSeatIndex >= 0) {
        spotTargetIdx = s.accusedSeatIndex;
        spotColorHex = s.lastJudgmentCorrect ? '#38b588' : '#d94848';
      } else if (s.phase === 'accusation' && s.accuserSeatIndex >= 0) {
        spotTargetIdx = s.accuserSeatIndex;
        spotColorHex = '#72b4e8';
      }

      if (spotTargetIdx >= 0 && seatRigs[spotTargetIdx]) {
        const rig = seatRigs[spotTargetIdx];
        focusSpot.target.position.lerp(
          _v3A.set(rig.root.position.x * 0.78, 0.9, rig.root.position.z * 0.78),
          1 - Math.exp(-5 * dt)
        );
        focusSpot.intensity = THREE.MathUtils.damp(focusSpot.intensity, 18, 4, dt);
        _tempColor.set(spotColorHex);
        focusSpot.color.lerp(_tempColor, 1 - Math.exp(-5 * dt));
      } else {
        focusSpot.intensity = THREE.MathUtils.damp(focusSpot.intensity, 0, 4, dt);
      }

      // Animate seated characters
      const showTells = s.phase === 'accusation' || s.phase === 'minister_reveal' || s.phase === 'police_reveal';
      const tossAge = elapsed - tossStartTime;

      seatRigs.forEach((rig, idx) => {
        const rs = s.roundStates[idx];
        const isSelectable = s.selectableSeatIndices.includes(idx);
        const isHovered = hoveredSeat === idx && isSelectable;
        const isAccuserNow =
          (s.phase === 'accusation' || s.phase === 'judgment_reveal' || s.phase === 'round_summary') &&
          s.accuserSeatIndex === idx &&
          s.accusedSeatIndex >= 0;
        const isActiveSpeaker = s.activeSeatIndex === idx && s.phase !== 'lobby';
        const isWinner = s.phase === 'match_over' && s.winnerSeatIndex === idx;
        const isCaught =
          (s.phase === 'judgment_reveal' || s.phase === 'round_summary') &&
          s.lastJudgmentCorrect === true &&
          rs?.roleId === 'thief';
        const isMischief =
          (s.phase === 'judgment_reveal' || s.phase === 'round_summary') &&
          s.lastJudgmentCorrect === false &&
          rs?.roleId === 'thief';

        // Base breathing & subtle life
        const breath = Math.sin(elapsed * 2.1 + rig.bobSeed) * 0.015;
        let bodyPitch = 0;
        let bodyY = 0.60 + breath;
        let headYaw = Math.sin(elapsed * 0.7 + rig.bobSeed * 1.4) * 0.14;
        let headPitch = 0;
        let headRoll = 0;
        let leftArmPitch = -0.05;
        let rightArmPitch = -0.05;
        let rightArmYaw = 0;
        let leftArmRoll = 0;
        let rightArmRoll = 0;

        // Bluff / micro-reaction tells during suspicion phases
        if (showTells && rs && !rs.revealed) {
          if (rs.tellStyle === 'nervous') {
            headYaw = Math.sin(elapsed * 5.2 + rig.bobSeed) * 0.12;
            headRoll = Math.sin(elapsed * 6.4 + rig.bobSeed) * 0.06;
            bodyY += Math.abs(Math.sin(elapsed * 9.0 + rig.bobSeed)) * 0.008;
            leftArmPitch = -0.22;
            rightArmPitch = -0.22;
          } else if (rs.tellStyle === 'shifty') {
            headYaw = Math.sin(elapsed * 1.8 + rig.bobSeed) > 0.35 ? 0.38 : -0.32;
            headPitch = 0.08;
          } else if (rs.tellStyle === 'confident') {
            bodyPitch = -0.06;
            headPitch = -0.08;
            headYaw = Math.sin(elapsed * 0.5 + rig.bobSeed) * 0.08;
          }
        }

        // Peeking animation
        if (s.phase === 'peek_view' && s.activeSeatIndex === idx) {
          bodyPitch = 0.12;
          headPitch = 0.25;
          leftArmPitch = -0.78;
          rightArmPitch = -0.78;
          leftArmRoll = -0.24;
          rightArmRoll = 0.24;
        }

        // Dramatic reveal posture
        if (isActiveSpeaker && (s.phase === 'king_reveal' || s.phase === 'queen_reveal' || s.phase === 'minister_reveal' || s.phase === 'police_reveal' || s.phase === 'extra_reveal')) {
          bodyPitch = -0.06;
          rightArmPitch = -0.95;
          leftArmPitch = -0.42;
          headPitch = -0.10;
        }

        // Accusing / pointing straight at accused seat!
        if (isAccuserNow && seatRigs[s.accusedSeatIndex]) {
          const targetRig = seatRigs[s.accusedSeatIndex];
          _v3B.copy(targetRig.root.position).sub(rig.root.position);
          const worldAngle = Math.atan2(_v3B.x, _v3B.z);
          const localForwardAngle = Math.atan2(-rig.root.position.x, -rig.root.position.z);
          let relYaw = worldAngle - localForwardAngle;
          while (relYaw > Math.PI) relYaw -= Math.PI * 2;
          while (relYaw < -Math.PI) relYaw += Math.PI * 2;
          rightArmPitch = -1.32;
          rightArmYaw = THREE.MathUtils.clamp(relYaw, -1.1, 1.1);
          headYaw = THREE.MathUtils.clamp(relYaw * 0.65, -0.7, 0.7);
          bodyPitch = 0.10;
        }

        // Winner celebration bounce
        if (isWinner) {
          bodyY = 0.62 + Math.abs(Math.sin(elapsed * 4.5)) * 0.08;
          leftArmPitch = -1.45 + Math.sin(elapsed * 6.0) * 0.18;
          rightArmPitch = -1.45 - Math.sin(elapsed * 6.0) * 0.18;
          headPitch = -0.14;
        }

        // Caught thief slumps!
        if (isCaught) {
          bodyPitch = 0.24;
          headPitch = 0.34;
          headRoll = Math.sin(elapsed * 4) * 0.08;
        }

        // Mischievous thief laughs & shrugs!
        if (isMischief) {
          bodyY = 0.60 + Math.abs(Math.sin(elapsed * 10)) * 0.025;
          leftArmPitch = -0.65;
          rightArmPitch = -0.65;
          headPitch = -0.12 + Math.sin(elapsed * 12) * 0.05;
        }

        // Smooth damping on all joint rotations
        const dampRate = 7.5;
        rig.bodyGroup.position.y = THREE.MathUtils.damp(rig.bodyGroup.position.y, bodyY, dampRate, dt);
        rig.bodyGroup.rotation.x = THREE.MathUtils.damp(rig.bodyGroup.rotation.x, bodyPitch, dampRate, dt);
        rig.headGroup.rotation.y = THREE.MathUtils.damp(rig.headGroup.rotation.y, headYaw, dampRate, dt);
        rig.headGroup.rotation.x = THREE.MathUtils.damp(rig.headGroup.rotation.x, headPitch, dampRate, dt);
        rig.headGroup.rotation.z = THREE.MathUtils.damp(rig.headGroup.rotation.z, headRoll, dampRate, dt);
        rig.leftArmGroup.rotation.x = THREE.MathUtils.damp(rig.leftArmGroup.rotation.x, leftArmPitch, dampRate, dt);
        rig.leftArmGroup.rotation.z = THREE.MathUtils.damp(rig.leftArmGroup.rotation.z, leftArmRoll, dampRate, dt);
        rig.rightArmGroup.rotation.x = THREE.MathUtils.damp(rig.rightArmGroup.rotation.x, rightArmPitch, dampRate, dt);
        rig.rightArmGroup.rotation.y = THREE.MathUtils.damp(rig.rightArmGroup.rotation.y, rightArmYaw, dampRate, dt);
        rig.rightArmGroup.rotation.z = THREE.MathUtils.damp(rig.rightArmGroup.rotation.z, rightArmRoll, dampRate, dt);

        // Floor ring & place mat glow coloring
        const isSwapFlash =
          activeSwapAnim !== null &&
          elapsed - activeSwapAnim.startTime < activeSwapAnim.duration &&
          (activeSwapAnim.fromSeat === idx || activeSwapAnim.toSeat === idx);
        const isEliminated = s.eliminatedSeatIndices.includes(idx) && !rs?.revealed;
        let ringColorHex = '#d4a24c';
        let ringEmissive = 0.14;
        let matOpacity = 0.12;
        if (isWinner) {
          ringColorHex = '#f7ca5a';
          ringEmissive = 1.6;
          matOpacity = 0.65;
        } else if (isSwapFlash) {
          ringColorHex = activeSwapAnim?.toSeat === idx ? '#f5ca60' : '#e0534f';
          ringEmissive = 1.95;
          matOpacity = 0.72;
        } else if (isHovered) {
          ringColorHex = '#ff6d5a';
          ringEmissive = 1.8;
          matOpacity = 0.68;
        } else if (isSelectable) {
          ringColorHex = '#f0a254';
          ringEmissive = 0.95;
          matOpacity = 0.44;
        } else if (rs?.revealed) {
          ringColorHex = ROLE_DEFS[rs.roleId].accentHex;
          ringEmissive = isActiveSpeaker ? 1.45 : 0.65;
          matOpacity = isActiveSpeaker ? 0.52 : 0.3;
        } else if (isEliminated) {
          ringColorHex = '#6c7a89';
          ringEmissive = 0.12;
          matOpacity = 0.08;
        } else if (isActiveSpeaker) {
          ringColorHex = '#ecc372';
          ringEmissive = 1.0;
          matOpacity = 0.42;
        }
        _tempColor.set(ringColorHex);
        rig.seatRingMat.color.lerp(_tempColor, 1 - Math.exp(-8 * dt));
        rig.seatRingMat.emissive.lerp(_tempColor, 1 - Math.exp(-8 * dt));
        rig.seatRingMat.emissiveIntensity = THREE.MathUtils.damp(rig.seatRingMat.emissiveIntensity, ringEmissive, 8, dt);
        rig.matGlowMat.color.lerp(_tempColor, 1 - Math.exp(-8 * dt));
        rig.matGlowMat.opacity = THREE.MathUtils.damp(rig.matGlowMat.opacity, matOpacity, 8, dt);

        // Animate Chit for this seat
        const chit = chitRigs[idx];
        if (chit) {
          const isSeatRevealed = Boolean(rs?.revealed);
          const isSeatPeeking = s.phase === 'peek_view' && s.activeSeatIndex === idx;

          let tx = 0;
          let ty = envRig.tableTopY + 0.04;
          let tz = 0;
          let rotX = 0;
          let rotY = 0;
          let rotZ = 0;
          let fold = 0; // 0 = folded shut, 1 = flat open
          let scale = 1.0;

          if (s.phase === 'lobby') {
            const a = (idx / seatRigs.length) * Math.PI * 2 + elapsed * 0.25;
            tx = Math.cos(a) * 0.24;
            ty = envRig.tableTopY + 0.06 + idx * 0.014;
            tz = Math.sin(a) * 0.24;
            rotY = a + elapsed * 0.2;
            fold = 0;
          } else if (s.phase === 'shuffle_toss') {
            if (tossAge < 0.72) {
              // Vigorous shake swirling inside center bowl above table
              const swirl = elapsed * 14 + idx * ((Math.PI * 2) / seatRigs.length);
              tx = Math.cos(swirl) * (0.28 + Math.sin(elapsed * 9) * 0.06);
              tz = Math.sin(swirl) * (0.28 + Math.cos(elapsed * 11) * 0.06);
              ty = envRig.tableTopY + 0.62 + Math.abs(Math.sin(elapsed * 16 + idx)) * 0.28;
              rotX = elapsed * 9 + idx;
              rotY = elapsed * 7;
              rotZ = Math.sin(elapsed * 12 + idx) * 0.9;
            } else {
              // Parabolic toss scatter landing onto crimson velvet cloth!
              const t = Math.min(1, (tossAge - 0.72) / 0.62);
              const arcY = Math.sin(t * Math.PI) * 1.15;
              const bounce = t > 0.8 ? Math.sin(((t - 0.8) / 0.2) * Math.PI) * 0.08 : 0;
              tx = THREE.MathUtils.lerp(0, chit.scatterPos.x, t);
              tz = THREE.MathUtils.lerp(0, chit.scatterPos.z, t);
              ty = envRig.tableTopY + 0.032 + arcY + bounce;
              rotY = chit.scatterYaw + (1 - t) * Math.PI * 2.5;
              rotX = (1 - t) * Math.PI * 1.4;
            }
            fold = 0;
          } else if (s.phase === 'draw') {
            // Scattered waiting on velvet (slightly bobbing invitingly)
            tx = chit.scatterPos.x;
            tz = chit.scatterPos.z;
            ty = envRig.tableTopY + 0.045 + Math.sin(elapsed * 3.5 + idx) * 0.018;
            rotY = chit.scatterYaw;
            fold = 0;
          } else if (isSeatPeeking) {
            // Lift chit toward seat face and unfold partially
            const seatPos = rig.root.position;
            tx = seatPos.x * 0.66;
            tz = seatPos.z * 0.66;
            ty = envRig.tableTopY + 0.64;
            // Face outward toward seat so they read it privately
            rotY = Math.atan2(-seatPos.x, -seatPos.z) + Math.PI;
            rotX = 0.7;
            fold = 0.88;
            scale = 1.25;
          } else if (isSeatRevealed) {
            // Unfolded crisp on table in front of seat, angled slightly upward for dramatic legibility!
            const seatPos = rig.root.position;
            const revealFactor = isActiveSpeaker ? 0.44 : 0.56;
            tx = seatPos.x * revealFactor;
            tz = seatPos.z * revealFactor;
            ty = isActiveSpeaker ? envRig.tableTopY + 0.34 : envRig.tableTopY + 0.045;
            rotY = Math.atan2(-seatPos.x, -seatPos.z);
            rotX = isActiveSpeaker ? -0.45 : -0.05;
            fold = 1.0;
            scale = isActiveSpeaker ? 1.62 : 1.32;
          } else {
            // Folded neatly on player's velvet mat
            tx = rig.chitSeatPos.x;
            tz = rig.chitSeatPos.z;
            ty = envRig.tableTopY + 0.036 + (isHovered ? 0.07 : 0);
            rotY = Math.atan2(-rig.root.position.x, -rig.root.position.z);
            fold = 0;
            scale = isHovered ? 1.15 : 1.0;
          }

          // Dramatic dual-arc flight while two players swap places/chits!
          const swapProgress =
            activeSwapAnim && (activeSwapAnim.fromSeat === idx || activeSwapAnim.toSeat === idx)
              ? (elapsed - activeSwapAnim.startTime) / activeSwapAnim.duration
              : -1;
          if (swapProgress >= 0 && swapProgress <= 1 && activeSwapAnim) {
            const fromRig = seatRigs[activeSwapAnim.fromSeat];
            const toRig = seatRigs[activeSwapAnim.toSeat];
            if (fromRig && toRig) {
              const goingToB = activeSwapAnim.toSeat === idx;
              const startPos = goingToB ? fromRig.chitSeatPos : toRig.chitSeatPos;
              const endPos = goingToB ? toRig.chitSeatPos : fromRig.chitSeatPos;
              const ease = swapProgress < 0.5
                ? 2 * swapProgress * swapProgress
                : 1 - Math.pow(-2 * swapProgress + 2, 2) / 2;
              const arcHeight = Math.sin(ease * Math.PI) * 1.15;
              const sideDir = goingToB ? 1 : -1;
              _v3A.set(endPos.x - startPos.x, 0, endPos.z - startPos.z).normalize();
              const perpX = -_v3A.z * sideDir * Math.sin(ease * Math.PI) * 0.52;
              const perpZ = _v3A.x * sideDir * Math.sin(ease * Math.PI) * 0.52;
              tx = THREE.MathUtils.lerp(startPos.x, endPos.x, ease) + perpX;
              tz = THREE.MathUtils.lerp(startPos.z, endPos.z, ease) + perpZ;
              ty = envRig.tableTopY + 0.14 + arcHeight;
              rotY = ease * Math.PI * 2 * sideDir;
              rotZ = Math.sin(ease * Math.PI) * 0.4 * sideDir;
              scale = 1.28 + Math.sin(ease * Math.PI) * 0.25;
            }
          }

          const moveLambda = s.phase === 'shuffle_toss' || (swapProgress >= 0 && swapProgress <= 1) ? 20 : 6.2;
          chit.root.position.x = THREE.MathUtils.damp(chit.root.position.x, tx, moveLambda, dt);
          chit.root.position.y = THREE.MathUtils.damp(chit.root.position.y, ty, moveLambda, dt);
          chit.root.position.z = THREE.MathUtils.damp(chit.root.position.z, tz, moveLambda, dt);
          chit.root.rotation.x = THREE.MathUtils.damp(chit.root.rotation.x, rotX, 8, dt);
          chit.root.rotation.y = THREE.MathUtils.damp(chit.root.rotation.y, rotY, 8, dt);
          chit.root.rotation.z = THREE.MathUtils.damp(chit.root.rotation.z, rotZ, 8, dt);
          const nextScale = THREE.MathUtils.damp(chit.root.scale.x, scale, 7, dt);
          chit.root.scale.setScalar(nextScale);

          // Physically fold/unfold both hinged parchment halves!
          const foldAngle = (1 - fold) * 1.48;
          chit.leftFlapPivot.rotation.z = THREE.MathUtils.damp(chit.leftFlapPivot.rotation.z, -foldAngle, 7.5, dt);
          chit.rightFlapPivot.rotation.z = THREE.MathUtils.damp(chit.rightFlapPivot.rotation.z, foldAngle, 7.5, dt);
        }
      });

      if (activeSwapAnim && elapsed - activeSwapAnim.startTime > activeSwapAnim.duration) {
        activeSwapAnim = null;
      }

      // Update celebration burst particles
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.life += dt;
        if (b.life >= b.maxLife) {
          burstGroup.remove(b.mesh);
          bursts.splice(i, 1);
          continue;
        }
        b.vel.y -= 6.5 * dt;
        b.mesh.position.addScaledVector(b.vel, dt);
        b.mesh.rotation.x += b.rotSpeed.x * dt;
        b.mesh.rotation.y += b.rotSpeed.y * dt;
        b.mesh.rotation.z += b.rotSpeed.z * dt;
        const sFactor = 1 - b.life / b.maxLife;
        b.mesh.scale.setScalar(Math.max(0.01, sFactor));
      }

      renderer.render(scene, camera);

      // Project character head positions to screen space for clean crisp DOM badges (~20fps max)
      if (now - lastAnchorBroadcast > 48) {
        lastAnchorBroadcast = now;
        const w = container?.clientWidth || window.innerWidth;
        const h = container?.clientHeight || window.innerHeight;
        const anchors: ScreenAnchor[] = seatRigs.map((rig) => {
          _v3Proj.set(rig.root.position.x, 1.98, rig.root.position.z);
          _v3Proj.project(camera);
          const visible = _v3Proj.z < 1 && _v3Proj.z > -1;
          return {
            seatIndex: rig.seatIndex,
            x: (_v3Proj.x * 0.5 + 0.5) * w,
            y: (-_v3Proj.y * 0.5 + 0.5) * h,
            visible,
          };
        });
        s.onAnchorsUpdate(anchors);
      }

      if (isSoftwareGl) afterDraw(() => updateLoop(performance.now()));
      else frameId = requestAnimationFrame(updateLoop);
    }

    frameId = requestAnimationFrame(updateLoop);

    tossResetRef.current = () => {
      tossStartTime = elapsed;
    };

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      controls.removeEventListener('start', onControlStart);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      window.removeEventListener('resize', onResize);
      seatRigs.forEach((r) => r.dispose());
      chitRigs.forEach((c) => c.dispose());
      envRig.dispose();
      burstGeo.dispose();
      envTex.dispose();
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      syncSeatsRef.current = null;
      syncChitRoleRef.current = null;
      triggerSwapRef.current = null;
      triggerCameraGoalRef.current = null;
      spawnBurstRef.current = null;
      tossResetRef.current = null;
    };
  }, []);

  // React to player count or character look changes
  const seatKey = props.players.map((p) => `${p.id}:${p.lookIndex}`).join('|');
  useEffect(() => {
    if (seatKey !== lastSeatKeyRef.current) {
      lastSeatKeyRef.current = seatKey;
      syncSeatsRef.current?.();
    }
  }, [seatKey]);

  // React to round role assignments / point presets updating chit canvas faces
  useEffect(() => {
    // Re-sync chits when a fresh round deals roles
    if (props.phase === 'shuffle_toss' && lastPhaseRef.current !== 'shuffle_toss') {
      syncSeatsRef.current?.();
      tossResetRef.current?.();
      lastChitRolesRef.current = props.roundStates.map((r) => `${r.seatIndex}:${r.roleId}`).join('|');
      return;
    }

    // Trigger 3D flying chit swap BEFORE rebuilding any changed role textures
    if (props.swapEvent && props.swapEvent.id !== lastSwapIdRef.current) {
      lastSwapIdRef.current = props.swapEvent.id;
      triggerSwapRef.current?.(props.swapEvent.fromSeat, props.swapEvent.toSeat);
      // Update textures cleanly for the swapped roles after array swap
      const rsA = props.roundStates[props.swapEvent.fromSeat];
      const rsB = props.roundStates[props.swapEvent.toSeat];
      if (rsA) syncChitRoleRef.current?.(props.swapEvent.fromSeat, rsA.roleId);
      if (rsB) syncChitRoleRef.current?.(props.swapEvent.toSeat, rsB.roleId);
      lastChitRolesRef.current = props.roundStates.map((r) => `${r.seatIndex}:${r.roleId}`).join('|');
      return;
    }

    // Keep online chit textures synced when a hidden role becomes revealed or known
    const rolesKey = props.roundStates.map((r) => `${r.seatIndex}:${r.roleId}`).join('|');
    if (rolesKey !== lastChitRolesRef.current && props.phase !== 'lobby') {
      const prevParts = lastChitRolesRef.current.split('|');
      props.roundStates.forEach((r, idx) => {
        const cur = `${r.seatIndex}:${r.roleId}`;
        if (prevParts[idx] !== cur) {
          syncChitRoleRef.current?.(r.seatIndex, r.roleId);
        }
      });
      lastChitRolesRef.current = rolesKey;
    }
  }, [props.phase, props.roundStates, props.pointPreset, props.swapEvent]);

  // React to camera preset changes or phase-based camera choreography
  useEffect(() => {
    const presetChanged = props.cameraPreset !== lastPresetRef.current;
    const signalChanged = props.cameraResetSignal !== lastCameraSignalRef.current;
    const phaseChanged = props.phase !== lastPhaseRef.current;

    lastPresetRef.current = props.cameraPreset;
    lastCameraSignalRef.current = props.cameraResetSignal;
    lastPhaseRef.current = props.phase;

    if (!triggerCameraGoalRef.current) return;

    if (presetChanged || signalChanged) {
      if (props.cameraPreset === 'overhead') {
        _targetCamPos.set(0, 8.9, 1.8);
        _targetLookAt.set(0, 0.9, 0);
      } else if (props.cameraPreset === 'cinematic') {
        _targetCamPos.set(4.6, 3.8, 6.4);
        _targetLookAt.set(0, 1.15, 0);
      } else {
        _targetCamPos.set(0, 5.2, 7.6);
        _targetLookAt.set(0, 1.05, 0);
      }
      triggerCameraGoalRef.current(_targetCamPos, _targetLookAt);
      return;
    }

    if (phaseChanged) {
      const count = Math.max(1, props.players.length);
      if (props.phase === 'shuffle_toss' || props.phase === 'draw') {
        _targetCamPos.set(0, 4.9, 6.4);
        _targetLookAt.set(0, 0.95, 0);
        triggerCameraGoalRef.current(_targetCamPos, _targetLookAt);
      } else if (
        (props.phase === 'king_reveal' ||
          props.phase === 'queen_reveal' ||
          props.phase === 'minister_reveal' ||
          props.phase === 'police_reveal' ||
          props.phase === 'extra_reveal') &&
        props.activeSeatIndex >= 0
      ) {
        const angle = (props.activeSeatIndex / count) * Math.PI * 2 + Math.PI / 2;
        if (props.selectableSeatIndices.length > 0) {
          // Elevated view behind caller so every suspect around the table is easy to pick
          _targetCamPos.set(Math.cos(angle) * 5.8, 4.5, Math.sin(angle) * 5.8);
          _targetLookAt.set(0, 1.15, 0);
        } else {
          // Dramatic look across the table straight at the speaker!
          _targetCamPos.set(-Math.cos(angle) * 5.2, 3.3, -Math.sin(angle) * 5.2);
          _targetLookAt.set(Math.cos(angle) * 1.4, 1.25, Math.sin(angle) * 1.4);
        }
        triggerCameraGoalRef.current(_targetCamPos, _targetLookAt);
      } else if (props.phase === 'accusation' && props.accuserSeatIndex >= 0) {
        // Elevated detective overview behind accuser showing all suspects clearly
        const angle = (props.accuserSeatIndex / count) * Math.PI * 2 + Math.PI / 2;
        _targetCamPos.set(Math.cos(angle) * 5.8, 4.5, Math.sin(angle) * 5.8);
        _targetLookAt.set(0, 1.15, 0);
        triggerCameraGoalRef.current(_targetCamPos, _targetLookAt);
      } else if (props.phase === 'judgment_reveal' || props.phase === 'round_summary') {
        _targetCamPos.set(0, 5.1, 7.2);
        _targetLookAt.set(0, 1.05, 0);
        triggerCameraGoalRef.current(_targetCamPos, _targetLookAt);
      } else if (props.phase === 'match_over' && props.winnerSeatIndex >= 0) {
        const angle = (props.winnerSeatIndex / count) * Math.PI * 2 + Math.PI / 2;
        _targetCamPos.set(-Math.cos(angle) * 4.8, 2.8, -Math.sin(angle) * 4.8);
        _targetLookAt.set(Math.cos(angle) * 2.2, 1.35, Math.sin(angle) * 2.2);
        triggerCameraGoalRef.current(_targetCamPos, _targetLookAt);
      }
    }
  }, [props.phase, props.activeSeatIndex, props.accuserSeatIndex, props.winnerSeatIndex, props.cameraPreset, props.cameraResetSignal, props.players.length]);

  // Trigger particle bursts
  useEffect(() => {
    if (props.burstRequest && props.burstRequest.id !== lastBurstIdRef.current) {
      lastBurstIdRef.current = props.burstRequest.id;
      spawnBurstRef.current?.(props.burstRequest);
    }
  }, [props.burstRequest]);

  return <div ref={mountRef} className="fixed inset-0 w-full h-full" />;
}
