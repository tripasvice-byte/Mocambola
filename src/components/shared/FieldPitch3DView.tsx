import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, RotateCw } from 'lucide-react';
import { AfricanLanguage, Club, Player, PlayerPosition } from '../../types';
import { PitchDisciplineIndicator, PlayerDisciplineSummary } from '../../utils/disciplineEngine';

export interface AssignedBand3D {
  key: string;
  short: string;
  label: string;
  count: number;
  basePosition: PlayerPosition;
  players: (Player | undefined)[];
}

interface FieldPitch3DViewProps {
  club?: Club;
  bands: AssignedBand3D[];
  primaryColor: string;
  secondaryColor: string;
  activeBandFilter: 'ALL' | PlayerPosition;
  canEdit: boolean;
  editMode: boolean;
  language: AfricanLanguage;
  disciplineMap: Map<string, PlayerDisciplineSummary>;
  getRealPositionBadge: (p: Player) => string;
  onSelectPlayer: (p: Player) => void;
  onEditSlot: (slotKey: string, bandLabel: string, p?: Player) => void;
}

type CameraPresetId = 'bancada' | 'aerea' | 'diagonal' | 'baliza';

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { pos: [number, number, number]; target: [number, number, number]; pt: string; en: string; fr: string }
> = {
  bancada: {
    pos: [0, 19.5, 25.5],
    target: [0, 0.2, 0],
    pt: 'Bancada 3D',
    en: 'Broadcast 3D',
    fr: 'Tribune 3D',
  },
  aerea: {
    pos: [0, 30, 1.2],
    target: [0, 0, 0],
    pt: 'Aérea',
    en: 'Top View',
    fr: 'Vue Aérienne',
  },
  diagonal: {
    pos: [-22, 11.5, 16],
    target: [2.5, 0.6, 0],
    pt: 'Tática (Atrás)',
    en: 'Tactical',
    fr: 'Tactique',
  },
  baliza: {
    pos: [24, 10.5, 0],
    target: [-2.5, 0.6, 0],
    pt: 'Baliza',
    en: 'Goal View',
    fr: 'But',
  },
};

const DISC_COLORS: Record<PitchDisciplineIndicator, string> = {
  disponivel: '#22C55E',
  advertido: '#FACC15',
  em_risco: '#F97316',
  suspenso: '#EF4444',
};

// Reusable math scratch objects (zero GC in render loop)
const _targetCamPos = new THREE.Vector3();
const _targetCtrlPos = new THREE.Vector3();
const _pointerVec = new THREE.Vector2();

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createPitchTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1280;
  const ctx = canvas.getContext('2d')!;

  const W = canvas.width;
  const H = canvas.height;

  // Lush stadium apron outer grass
  ctx.fillStyle = '#155A10';
  ctx.fillRect(0, 0, W, H);

  // Subtle mowing stripes inside pitch boundary
  const padX = 110;
  const padY = 90;
  const pitchW = W - padX * 2;
  const pitchH = H - padY * 2;
  const stripeCount = 14;
  const stripeW = pitchW / stripeCount;

  for (let i = 0; i < stripeCount; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#1E7E14' : '#268E1A';
    ctx.fillRect(padX + i * stripeW, padY, stripeW + 1, pitchH);
  }

  // Subtle micro turf grain
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let y = padY; y < padY + pitchH; y += 8) {
    if ((y / 8) % 2 === 0) {
      ctx.fillRect(padX, y, pitchW, 2);
    }
  }

  // Crisp white FIFA pitch markings
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.lineWidth = 7;

  // Outer touchline & goal lines
  ctx.strokeRect(padX, padY, pitchW, pitchH);

  // Halfway line + center circle + center spot
  const cx = W / 2;
  const cy = H / 2;
  ctx.beginPath();
  ctx.moveTo(cx, padY);
  ctx.lineTo(cx, padY + pitchH);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 145, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 11, 0, Math.PI * 2);
  ctx.fill();

  // Penalty areas (left & right)
  const penW = 265;
  const penH = 590;
  const sixW = 92;
  const sixH = 290;

  ctx.strokeRect(padX, cy - penH / 2, penW, penH);
  ctx.strokeRect(padX, cy - sixH / 2, sixW, sixH);
  ctx.beginPath();
  ctx.arc(padX + 185, cy, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(padX + 185, cy, 138, -0.66, 0.66);
  ctx.stroke();

  ctx.strokeRect(padX + pitchW - penW, cy - penH / 2, penW, penH);
  ctx.strokeRect(padX + pitchW - sixW, cy - sixH / 2, sixW, sixH);
  ctx.beginPath();
  ctx.arc(padX + pitchW - 185, cy, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(padX + pitchW - 185, cy, 138, Math.PI - 0.66, Math.PI + 0.66);
  ctx.stroke();

  // Corner arcs
  const cr = 34;
  ctx.beginPath();
  ctx.arc(padX, padY, cr, 0, Math.PI / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(padX, padY + pitchH, cr, -Math.PI / 2, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(padX + pitchW, padY, cr, Math.PI / 2, Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(padX + pitchW, padY + pitchH, cr, Math.PI, Math.PI * 1.5);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createNameplateTexture(
  jersey: string,
  shortName: string,
  posBadge: string,
  discColor: string,
  dimmed: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 112;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const cardX = 12;
  const cardY = 12;
  const cardW = canvas.width - 24;
  const cardH = canvas.height - 24;
  const radius = 14;

  ctx.globalAlpha = dimmed ? 0.45 : 0.96;
  ctx.fillStyle = '#071B3E';
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, radius);
  ctx.fill();

  ctx.lineWidth = 3;
  ctx.strokeStyle = '#38BDF8';
  ctx.stroke();

  // Jersey badge pill left
  ctx.fillStyle = '#0057C2';
  ctx.beginPath();
  ctx.roundRect(cardX + 10, cardY + 12, 62, cardH - 24, 10);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 30px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(jersey, cardX + 41, cardY + cardH / 2 + 1);

  // Player short name
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 26px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(shortName, cardX + 84, cardY + 32);

  // Real position tag
  ctx.fillStyle = '#BAE6FD';
  ctx.font = '700 20px system-ui, -apple-system, sans-serif';
  ctx.fillText(posBadge, cardX + 84, cardY + 64);

  // Discipline status circle right
  ctx.fillStyle = discColor;
  ctx.beginPath();
  ctx.arc(cardX + cardW - 24, cardY + cardH / 2, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#FFFFFF';
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildGoalMesh(side: -1 | 1, maxAniso: number): THREE.Group {
  const goalGroup = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.25,
    metalness: 0.35,
  });

  const postHeight = 1.65;
  const goalWidth = 4.6;
  const goalDepth = 1.45;
  const postR = 0.075;

  const postGeo = new THREE.CylinderGeometry(postR, postR, postHeight, 12);
  const leftPost = new THREE.Mesh(postGeo, postMat);
  leftPost.position.set(0, postHeight / 2, -goalWidth / 2);
  leftPost.castShadow = true;

  const rightPost = new THREE.Mesh(postGeo, postMat);
  rightPost.position.set(0, postHeight / 2, goalWidth / 2);
  rightPost.castShadow = true;

  const crossbarGeo = new THREE.CylinderGeometry(postR, postR, goalWidth + postR * 2, 12);
  crossbarGeo.rotateX(Math.PI / 2);
  const crossbar = new THREE.Mesh(crossbarGeo, postMat);
  crossbar.position.set(0, postHeight, 0);
  crossbar.castShadow = true;

  // Back frame uprights & bar
  const backX = side * goalDepth;
  const backL = new THREE.Mesh(postGeo, postMat);
  backL.position.set(backX, postHeight / 2, -goalWidth / 2);
  const backR = new THREE.Mesh(postGeo, postMat);
  backR.position.set(backX, postHeight / 2, goalWidth / 2);
  const backTop = new THREE.Mesh(crossbarGeo, postMat);
  backTop.position.set(backX, postHeight, 0);

  // Subtle net planes
  const netCanvas = document.createElement('canvas');
  netCanvas.width = 64;
  netCanvas.height = 64;
  const nCtx = netCanvas.getContext('2d')!;
  nCtx.strokeStyle = 'rgba(255,255,255,0.55)';
  nCtx.lineWidth = 2;
  for (let i = 0; i <= 64; i += 16) {
    nCtx.beginPath();
    nCtx.moveTo(i, 0);
    nCtx.lineTo(i, 64);
    nCtx.stroke();
    nCtx.beginPath();
    nCtx.moveTo(0, i);
    nCtx.lineTo(64, i);
    nCtx.stroke();
  }
  const netTex = new THREE.CanvasTexture(netCanvas);
  netTex.colorSpace = THREE.SRGBColorSpace;
  netTex.wrapS = THREE.RepeatWrapping;
  netTex.wrapT = THREE.RepeatWrapping;
  netTex.repeat.set(6, 3);
  netTex.anisotropy = maxAniso;

  const netMat = new THREE.MeshStandardMaterial({
    map: netTex,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    depthWrite: false,
    roughness: 0.9,
  });

  const backNet = new THREE.Mesh(new THREE.PlaneGeometry(goalWidth, postHeight), netMat);
  backNet.rotation.y = Math.PI / 2;
  backNet.position.set(backX, postHeight / 2, 0);

  const roofNet = new THREE.Mesh(new THREE.PlaneGeometry(goalDepth, goalWidth), netMat);
  roofNet.rotation.x = Math.PI / 2;
  roofNet.position.set(backX / 2, postHeight, 0);

  goalGroup.add(leftPost, rightPost, crossbar, backL, backR, backTop, backNet, roofNet);
  return goalGroup;
}

function buildPlayerFigure(params: {
  player: Player;
  jerseyColor: string;
  shortsColor: string;
  discStatus: PitchDisciplineIndicator;
  dimmed: boolean;
  isGoalie: boolean;
  posBadge: string;
  editHighlight: boolean;
}): THREE.Group {
  const { player, jerseyColor, shortsColor, discStatus, dimmed, isGoalie, posBadge, editHighlight } =
    params;
  const group = new THREE.Group();

  const opacity = dimmed ? 0.36 : 1;
  const kitPrimary = isGoalie ? '#0EA5E9' : jerseyColor || '#0057C2';
  const kitSecondary = isGoalie ? '#071B3E' : shortsColor || '#FFFFFF';
  const discColor = DISC_COLORS[discStatus];

  const diskMat = new THREE.MeshStandardMaterial({
    color: 0x0a2558,
    roughness: 0.4,
    metalness: 0.55,
    transparent: dimmed,
    opacity,
  });
  const ringMat = new THREE.MeshStandardMaterial({
    color: editHighlight ? '#FACC15' : discColor,
    emissive: editHighlight ? '#FACC15' : discColor,
    emissiveIntensity: dimmed ? 0.15 : 0.65,
    roughness: 0.3,
    metalness: 0.4,
    transparent: dimmed,
    opacity,
  });
  const jerseyMat = new THREE.MeshStandardMaterial({
    color: kitPrimary,
    roughness: 0.62,
    metalness: 0.08,
    transparent: dimmed,
    opacity,
  });
  const shortsMat = new THREE.MeshStandardMaterial({
    color: kitSecondary,
    roughness: 0.68,
    metalness: 0.05,
    transparent: dimmed,
    opacity,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: '#8D5524',
    roughness: 0.55,
    metalness: 0.02,
    transparent: dimmed,
    opacity,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: '#111827',
    roughness: 0.35,
    metalness: 0.25,
    transparent: dimmed,
    opacity,
  });

  // 1. Grounded tactical pedestal + disciplinary status ring
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.1, 24), diskMat);
  pedestal.position.y = 0.05;
  pedestal.receiveShadow = true;
  pedestal.castShadow = true;

  const statusRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.065, 12, 32), ringMat);
  statusRing.rotation.x = Math.PI / 2;
  statusRing.position.y = 0.09;

  // 2. Boots & Socks (left + right legs)
  const bootGeo = new THREE.BoxGeometry(0.22, 0.14, 0.34);
  const legGeo = new THREE.CylinderGeometry(0.11, 0.09, 0.55, 10);

  const leftBoot = new THREE.Mesh(bootGeo, bootMat);
  leftBoot.position.set(-0.16, 0.16, 0.04);
  leftBoot.castShadow = true;
  const rightBoot = new THREE.Mesh(bootGeo, bootMat);
  rightBoot.position.set(0.16, 0.16, 0.04);
  rightBoot.castShadow = true;

  const leftLeg = new THREE.Mesh(legGeo, shortsMat);
  leftLeg.position.set(-0.16, 0.48, 0);
  leftLeg.castShadow = true;
  const rightLeg = new THREE.Mesh(legGeo, shortsMat);
  rightLeg.position.set(0.16, 0.48, 0);
  rightLeg.castShadow = true;

  // 3. Shorts / Pelvis
  const shorts = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.33, 0.36, 16), shortsMat);
  shorts.position.y = 0.88;
  shorts.castShadow = true;

  // 4. Sculpted Kit Torso + Shoulders + Arms
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.27, 0.64, 18), jerseyMat);
  torso.position.y = 1.36;
  torso.castShadow = true;

  const armGeo = new THREE.CylinderGeometry(0.09, 0.075, 0.52, 10);
  const leftArm = new THREE.Mesh(armGeo, jerseyMat);
  leftArm.position.set(-0.41, 1.36, 0);
  leftArm.rotation.z = 0.18;
  leftArm.castShadow = true;

  const rightArm = new THREE.Mesh(armGeo, jerseyMat);
  rightArm.position.set(0.41, 1.36, 0);
  rightArm.rotation.z = -0.18;
  rightArm.castShadow = true;

  // 5. Collar & Head
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.14, 0.035, 8, 20),
    new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.4, transparent: dimmed, opacity })
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.69;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 16), skinMat);
  head.position.y = 1.94;
  head.castShadow = true;

  // 6. Floating Tactical Sprite Nameplate
  const fullName = player.name.trim();
  const parts = fullName.split(/\s+/);
  const shortDisplay =
    fullName.length > 13 && parts.length > 1
      ? `${parts[0]} ${parts[parts.length - 1].slice(0, 1)}.`
      : parts.length > 2
      ? `${parts[0]} ${parts[parts.length - 1]}`
      : fullName;

  const labelTex = createNameplateTexture(
    String(player.number || '—'),
    shortDisplay,
    posBadge,
    discColor,
    dimmed
  );
  const spriteMat = new THREE.SpriteMaterial({
    map: labelTex,
    transparent: true,
    depthTest: false,
  });
  const labelSprite = new THREE.Sprite(spriteMat);
  labelSprite.scale.set(2.45, 0.76, 1);
  labelSprite.position.set(0, 2.65, 0);
  labelSprite.renderOrder = 20;

  group.add(
    pedestal,
    statusRing,
    leftBoot,
    rightBoot,
    leftLeg,
    rightLeg,
    shorts,
    torso,
    leftArm,
    rightArm,
    collar,
    head,
    labelSprite
  );

  // Face opposing goal (+X)
  group.rotation.y = Math.PI / 2;
  return group;
}

function disposeGroup(group: THREE.Group) {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Sprite) {
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (!m) return;
        const std = m as THREE.MeshStandardMaterial;
        if (std.map) std.map.dispose();
        if (std.emissiveMap) std.emissiveMap.dispose();
        m.dispose();
      });
    }
  });
  group.clear();
}

export const FieldPitch3DView: React.FC<FieldPitch3DViewProps> = ({
  club,
  bands,
  primaryColor,
  secondaryColor,
  activeBandFilter,
  canEdit,
  editMode,
  language,
  disciplineMap,
  getRealPositionBadge,
  onSelectPlayer,
  onEditSlot,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [preset, setPreset] = useState<CameraPresetId>('bancada');
  const [autoRotate, setAutoRotate] = useState(false);
  const [hudCollapsed, setHudCollapsed] = useState(false);
  const [hoveredName, setHoveredName] = useState<string | null>(null);

  const callbacksRef = useRef({
    onSelectPlayer,
    onEditSlot,
    canEdit,
    editMode,
  });
  callbacksRef.current = { onSelectPlayer, onEditSlot, canEdit, editMode };

  const sceneRefs = useRef<{
    renderer?: THREE.WebGLRenderer;
    scene?: THREE.Scene;
    camera?: THREE.PerspectiveCamera;
    controls?: OrbitControls;
    stadiumGroup?: THREE.Group;
    playersGroup?: THREE.Group;
    clickables: THREE.Object3D[];
    transitioning: boolean;
    isSoftwareGl: boolean;
    requestRender?: () => void;
    applyPreset?: (id: CameraPresetId) => void;
    setAutoRotateFlag?: (v: boolean) => void;
  }>({
    clickables: [],
    transitioning: false,
    isSoftwareGl: false,
  });

  // 1) Initialize WebGLRenderer, Scene, Lights, RoomEnvironment, OrbitControls ONCE
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 360);
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const skyColor = new THREE.Color('#0B1E3F');
    scene.background = skyColor;
    scene.fog = new THREE.Fog('#0B1E3F', 42, 95);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.3, 180);
    const initPreset = CAMERA_PRESETS.bancada;
    camera.position.set(...initPreset.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...initPreset.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 9;
    controls.maxDistance = 48;
    controls.maxPolarAngle = Math.PI / 2.08;
    controls.minPolarAngle = 0.08;
    controls.update();

    // 3-Point Warm/Cool Stadium Lighting Rig
    const hemiLight = new THREE.HemisphereLight('#93C5FD', '#1B4D18', 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFF7ED', 2.2);
    keyLight.position.set(18, 28, 16);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 5;
    keyLight.shadow.camera.far = 75;
    keyLight.shadow.camera.left = -22;
    keyLight.shadow.camera.right = 22;
    keyLight.shadow.camera.top = 18;
    keyLight.shadow.camera.bottom = -18;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#60A5FA', 0.9);
    rimLight.position.set(-20, 14, -18);
    scene.add(rimLight);

    // Outer stadium concrete apron extending to fog
    const outerApron = new THREE.Mesh(
      new THREE.CircleGeometry(75, 48),
      new THREE.MeshStandardMaterial({
        color: '#0E1F3A',
        roughness: 0.92,
        metalness: 0.05,
      })
    );
    outerApron.rotation.x = -Math.PI / 2;
    outerApron.position.y = -0.08;
    outerApron.receiveShadow = true;
    scene.add(outerApron);

    const stadiumGroup = new THREE.Group();
    const playersGroup = new THREE.Group();
    scene.add(stadiumGroup, playersGroup);

    sceneRefs.current.renderer = renderer;
    sceneRefs.current.scene = scene;
    sceneRefs.current.camera = camera;
    sceneRefs.current.controls = controls;
    sceneRefs.current.stadiumGroup = stadiumGroup;
    sceneRefs.current.playersGroup = playersGroup;
    sceneRefs.current.isSoftwareGl = isSoftwareGl;

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let autoRotateActive = false;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const requestRender = () => {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        renderDirty = false;
        const delta = Math.min((now - lastTime) / 1000, 0.08);
        lastTime = now;

        let needsMoreFrames = false;

        if (sceneRefs.current.transitioning) {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, 7, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, 7, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, 7, delta);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetCtrlPos.x, 7, delta);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetCtrlPos.y, 7, delta);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetCtrlPos.z, 7, delta);

          if (
            camera.position.distanceToSquared(_targetCamPos) < 0.002 &&
            controls.target.distanceToSquared(_targetCtrlPos) < 0.002
          ) {
            camera.position.copy(_targetCamPos);
            controls.target.copy(_targetCtrlPos);
            sceneRefs.current.transitioning = false;
          } else {
            needsMoreFrames = true;
          }
        }

        const ctrlChanged = controls.update();
        if (ctrlChanged || autoRotateActive) {
          needsMoreFrames = true;
        }

        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty || needsMoreFrames) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    sceneRefs.current.requestRender = requestRender;
    sceneRefs.current.applyPreset = (id: CameraPresetId) => {
      const p = CAMERA_PRESETS[id];
      _targetCamPos.set(...p.pos);
      _targetCtrlPos.set(...p.target);
      sceneRefs.current.transitioning = true;
      lastTime = performance.now();
      requestRender();
    };
    sceneRefs.current.setAutoRotateFlag = (flag: boolean) => {
      autoRotateActive = flag && !isSoftwareGl;
      controls.autoRotate = autoRotateActive;
      controls.autoRotateSpeed = 1.25;
      if (autoRotateActive) requestRender();
    };

    controls.addEventListener('start', () => {
      sceneRefs.current.transitioning = false;
    });
    controls.addEventListener('change', requestRender);

    // Raycasting for Click & Throttled Hover
    const raycaster = new THREE.Raycaster();
    let downPos = { x: 0, y: 0 };
    let lastHoverCheck = 0;

    const handlePointerDown = (ev: PointerEvent) => {
      downPos = { x: ev.clientX, y: ev.clientY };
    };

    const handlePointerMove = (ev: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 50) return;
      lastHoverCheck = now;

      const rect = renderer.domElement.getBoundingClientRect();
      _pointerVec.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      _pointerVec.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(_pointerVec, camera);
      const hits = raycaster.intersectObjects(sceneRefs.current.clickables, true);
      if (hits.length > 0) {
        let obj: THREE.Object3D | null = hits[0].object;
        while (obj && !obj.userData.player && !obj.userData.slotKey) {
          obj = obj.parent;
        }
        renderer.domElement.style.cursor = 'pointer';
        setHoveredName(obj?.userData.hoverLabel || null);
      } else {
        renderer.domElement.style.cursor = 'grab';
        setHoveredName(null);
      }
    };

    const handlePointerUp = (ev: PointerEvent) => {
      const dx = ev.clientX - downPos.x;
      const dy = ev.clientY - downPos.y;
      if (Math.hypot(dx, dy) > 6) return; // Was a drag/orbit, not a click

      const rect = renderer.domElement.getBoundingClientRect();
      _pointerVec.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      _pointerVec.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(_pointerVec, camera);
      const hits = raycaster.intersectObjects(sceneRefs.current.clickables, true);
      if (hits.length === 0) return;

      let obj: THREE.Object3D | null = hits[0].object;
      while (obj && !obj.userData.slotKey) {
        obj = obj.parent;
      }
      if (!obj) return;

      const { slotKey, bandLabel, player } = obj.userData as {
        slotKey: string;
        bandLabel: string;
        player?: Player;
      };

      const { canEdit: allowEdit, editMode: inEdit, onEditSlot: editCb, onSelectPlayer: selectCb } =
        callbacksRef.current;

      if (allowEdit && inEdit) {
        editCb(slotKey, bandLabel, player);
      } else if (player) {
        selectCb(player);
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(entry.contentRect.width, 280);
        const h = Math.max(entry.contentRect.height, 320);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      }
    });
    resizeObserver.observe(container);

    requestRender();

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();
      disposeGroup(stadiumGroup);
      disposeGroup(playersGroup);
      outerApron.geometry.dispose();
      (outerApron.material as THREE.Material).dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, []);

  // 2) Build/Update Stadium Environment & 3D Squad Tokens cleanly when props change
  useEffect(() => {
    const { renderer, stadiumGroup, playersGroup, requestRender } = sceneRefs.current;
    if (!renderer || !stadiumGroup || !playersGroup) return;

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Rebuild stadium markings & ad perimeter boards with club colors
    disposeGroup(stadiumGroup);
    const pitchLen = 33.5;
    const pitchWid = 21.5;

    const pitchTex = createPitchTexture(maxAniso);
    const pitchPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(pitchLen, pitchWid),
      new THREE.MeshStandardMaterial({
        map: pitchTex,
        roughness: 0.88,
        metalness: 0.02,
      })
    );
    pitchPlane.rotation.x = -Math.PI / 2;
    pitchPlane.position.y = 0;
    pitchPlane.receiveShadow = true;
    stadiumGroup.add(pitchPlane);

    // Goalposts on left (-X) and right (+X)
    const playableHalfX = 14.8;
    const leftGoal = buildGoalMesh(-1, maxAniso);
    leftGoal.position.set(-playableHalfX, 0, 0);
    const rightGoal = buildGoalMesh(1, maxAniso);
    rightGoal.position.set(playableHalfX, 0, 0);
    stadiumGroup.add(leftGoal, rightGoal);

    // Perimeter LED perimeter boards in club colors
    const boardMatA = new THREE.MeshStandardMaterial({
      color: primaryColor || '#0057C2',
      roughness: 0.45,
      metalness: 0.25,
    });
    const boardMatB = new THREE.MeshStandardMaterial({
      color: secondaryColor || '#FFFFFF',
      roughness: 0.45,
      metalness: 0.25,
    });
    const segLen = 5.4;
    for (let i = 0; i < 6; i += 1) {
      const segX = -13.5 + i * segLen;
      const mat = i % 2 === 0 ? boardMatA : boardMatB;
      const boardN = new THREE.Mesh(new THREE.BoxGeometry(segLen - 0.15, 0.72, 0.16), mat);
      boardN.position.set(segX, 0.36, -11.4);
      boardN.castShadow = true;
      const boardS = boardN.clone();
      boardS.position.set(segX, 0.36, 11.4);
      stadiumGroup.add(boardN, boardS);
    }

    // Stadium floodlight pylons at the 4 corners
    const towerMat = new THREE.MeshStandardMaterial({
      color: '#334155',
      roughness: 0.5,
      metalness: 0.65,
    });
    const lampMat = new THREE.MeshStandardMaterial({
      color: '#FEF9C3',
      emissive: '#FEF08A',
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });
    [
      [-18.5, -13.5],
      [18.5, -13.5],
      [-18.5, 13.5],
      [18.5, 13.5],
    ].forEach(([tx, tz]) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 10.5, 10), towerMat);
      pole.position.set(tx, 5.25, tz);
      const bank = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.7, 0.35), lampMat);
      bank.position.set(tx, 10.5, tz);
      bank.lookAt(0, 0, 0);
      stadiumGroup.add(pole, bank);
    });

    // Rebuild 3D Squad Player Figures & Vacant Tactical Rings
    disposeGroup(playersGroup);
    const clickables: THREE.Object3D[] = [];

    const bandCount = Math.max(1, bands.length);
    const minX = -12.6;
    const maxX = 10.8;

    bands.forEach((band, bIdx) => {
      const xPos =
        bandCount === 1 ? 0 : minX + (bIdx / (bandCount - 1)) * (maxX - minX);
      const dimmed = activeBandFilter !== 'ALL' && band.basePosition !== activeBandFilter;
      const slots = band.players;
      const visibleIndices = slots
        .map((pl, idx) => (pl || (canEdit && editMode) ? idx : -1))
        .filter((idx) => idx >= 0);

      const n = visibleIndices.length;
      if (n === 0) return;

      const spreadZ = Math.min(15.2, Math.max(5.5, (n - 1) * 4.1));
      visibleIndices.forEach((slotIdx, orderIdx) => {
        const p = slots[slotIdx];
        const zPos = n === 1 ? 0 : -spreadZ / 2 + (orderIdx / (n - 1)) * spreadZ;
        const slotKey = `${band.key}:${slotIdx}`;
        const bandLabel = `${band.label} (${band.short})`;

        if (!p) {
          if (!(canEdit && editMode)) return;
          const vacantGroup = new THREE.Group();
          const vacantRing = new THREE.Mesh(
            new THREE.RingGeometry(0.55, 0.76, 28),
            new THREE.MeshStandardMaterial({
              color: '#FACC15',
              emissive: '#FACC15',
              emissiveIntensity: 0.45,
              side: THREE.DoubleSide,
              transparent: true,
              opacity: dimmed ? 0.25 : 0.78,
            })
          );
          vacantRing.rotation.x = -Math.PI / 2;
          vacantRing.position.y = 0.04;
          vacantGroup.add(vacantRing);
          vacantGroup.position.set(xPos, 0, zPos);
          vacantGroup.userData = {
            slotKey,
            bandLabel,
            hoverLabel: `${band.short} — Atribuir Jogador`,
          };
          playersGroup.add(vacantGroup);
          clickables.push(vacantGroup);
          return;
        }

        const disc = disciplineMap.get(p.id);
        const discStatus: PitchDisciplineIndicator = disc?.disciplineStatus || 'disponivel';
        const figure = buildPlayerFigure({
          player: p,
          jerseyColor: primaryColor,
          shortsColor: secondaryColor,
          discStatus,
          dimmed,
          isGoalie: band.basePosition === 'GR',
          posBadge: getRealPositionBadge(p),
          editHighlight: canEdit && editMode,
        });
        figure.position.set(xPos, 0, zPos);
        figure.userData = {
          slotKey,
          bandLabel,
          player: p,
          hoverLabel: `#${p.number} ${p.name} (${getRealPositionBadge(p)})`,
        };
        playersGroup.add(figure);
        clickables.push(figure);
      });
    });

    sceneRefs.current.clickables = clickables;
    requestRender?.();
  }, [
    bands,
    primaryColor,
    secondaryColor,
    activeBandFilter,
    canEdit,
    editMode,
    disciplineMap,
    club?.shortName,
    getRealPositionBadge,
  ]);

  const handlePresetClick = (id: CameraPresetId) => {
    setPreset(id);
    sceneRefs.current.applyPreset?.(id);
  };

  const handleToggleAutoRotate = () => {
    const next = !autoRotate;
    setAutoRotate(next);
    sceneRefs.current.setAutoRotateFlag?.(next);
  };

  return (
    <div className="relative w-full h-[460px] sm:h-[520px] rounded-lg overflow-hidden border-2 border-[#0F4D0B] bg-[#0B1E3F] shadow-inner">
      {/* Dedicated empty Three.js WebGL canvas mount container */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Top-Left Minimal Spec & Hover Badge (No backdrop-blur over WebGL!) */}
      <div className="pointer-events-none absolute top-3 left-3 flex flex-col gap-1.5">
        <div className="px-3 py-1.5 rounded bg-[#071B3E]/92 border border-sky-400/40 text-white text-[11px] font-bold shadow">
          Vista Tática 3D · {club?.shortName || 'Moçambola'} — Arraste para rodar · Scroll para zoom
        </div>
        {hoveredName && (
          <div className="px-2.5 py-1 rounded bg-[#0057C2] text-white text-xs font-extrabold shadow self-start">
            {hoveredName}
          </div>
        )}
      </div>

      {/* Collapsible Bottom Control Dock (Zero Viewport Occlusion, No backdrop-blur) */}
      <div
        className={`absolute left-1/2 -translate-x-1/2 bottom-3 w-[min(760px,95%)] transition-transform duration-200 ${
          hudCollapsed ? 'translate-y-[calc(100%-26px)]' : 'translate-y-0'
        }`}
      >
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setHudCollapsed((v) => !v)}
            className="inline-flex items-center gap-1 px-3 py-0.5 rounded-t-md bg-[#071B3E] border border-b-0 border-sky-400/45 text-[10px] font-bold text-sky-200 hover:text-white cursor-pointer"
          >
            {hudCollapsed ? (
              <>
                <ChevronUp className="w-3 h-3" /> Mostrar Câmara 3D
              </>
            ) : (
              <>
                <ChevronDown className="w-3 h-3" /> Ocultar Controlos
              </>
            )}
          </button>
        </div>

        <div className="rounded-lg bg-[#071B3E]/95 border border-sky-400/45 px-3 py-2 flex flex-wrap items-center justify-between gap-2 shadow-xl text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            {(Object.keys(CAMERA_PRESETS) as CameraPresetId[]).map((id) => {
              const cfg = CAMERA_PRESETS[id];
              const label =
                language === 'en' ? cfg.en : language === 'fr' ? cfg.fr : cfg.pt;
              const active = preset === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handlePresetClick(id)}
                  className={`px-2.5 py-1 rounded text-[11px] font-bold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1D7BF2] text-white'
                      : 'bg-white/10 text-sky-100 hover:bg-white/20'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleToggleAutoRotate}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-bold border transition-colors cursor-pointer ${
              autoRotate
                ? 'bg-[#FACC15] text-[#0F172A] border-[#FACC15]'
                : 'bg-white/10 text-white border-white/25 hover:bg-white/20'
            }`}
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>Rotação Auto</span>
          </button>
        </div>
      </div>
    </div>
  );
};
