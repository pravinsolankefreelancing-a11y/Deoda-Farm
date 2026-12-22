import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  DP_ROAD_AFFECTED_POLYGON,
  DP_ROAD_CORRIDOR_POLYGON,
  INTERNAL_ROAD_POLYGONS,
  OPEN_SPACE_POLYGON,
  SITE_BOUNDARY,
  SITE_BOUNDS,
} from '../data/cadData';
import { MapTheme, MergedPlot, PlotStatus, Point2D } from '../types';
import { MasterplanSVG } from './MasterplanSVG';
import { getEffectivePlotColor } from '../utils/plotColors';

export interface CameraHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  resetNorth: () => void;
  resetAll: () => void;
  setViewMode: (mode: '3d' | '2d') => void;
  setAutoRotate: (enabled: boolean) => void;
  flyToPlot: (plot: MergedPlot) => void;
}

interface Masterplan3DProps {
  plots: MergedPlot[];
  selectedPlotId: string | null;
  statusFilter: PlotStatus | 'all';
  colorFilter?: string | null;
  colorLegend?: Record<string, string>;
  showOverlay: boolean;
  theme: MapTheme;
  viewMode: '3d' | '2d';
  onSelectPlot: (plot: MergedPlot) => void;
  onCameraTelemetry: (info: { azimuthDeg: number; zoomPct: number }) => void;
  cameraRef: React.MutableRefObject<CameraHandle | null>;
  webglNotice?: string;
}

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _tint = new THREE.Color();

function polyToShape(poly: Point2D[]): THREE.Shape {
  const shape = new THREE.Shape();
  poly.forEach((p, idx) => {
    // Shape uses (x, -z) because rotateX(-Math.PI / 2) maps shape +Y to world -Z
    if (idx === 0) shape.moveTo(p.x, -p.z);
    else shape.lineTo(p.x, -p.z);
  });
  shape.closePath();
  return shape;
}

function createPlotLabelTexture(plotNumber: string, isLarge: boolean, isDark: boolean): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const fontSize = plotNumber.length >= 3 ? (isLarge ? 88 : 76) : isLarge ? 108 : 94;
    ctx.font = `700 ${fontSize}px "IBM Plex Mono", "Space Grotesk", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.strokeStyle = isDark ? 'rgba(2, 6, 23, 0.96)' : 'rgba(15, 23, 42, 0.88)';
    ctx.lineWidth = isLarge ? 18 : 16;
    ctx.strokeText(plotNumber, size / 2, size / 2 + 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(plotNumber, size / 2, size / 2 + 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createGroundTextTexture(
  text: string,
  subText: string | null,
  color: string,
  width = 512,
  height = 128
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, width, height);
    ctx.font = `700 ${subText ? 34 : 38}px "Space Grotesk", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(text, width / 2, subText ? height * 0.36 : height * 0.5);
    if (subText) {
      ctx.font = `600 24px "IBM Plex Mono", monospace`;
      ctx.globalAlpha = 0.8;
      ctx.fillText(subText, width / 2, height * 0.7);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createHatchTexture(isDark: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = isDark ? '#111827' : '#d5dce4';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = isDark ? '#475569' : '#64748b';
    ctx.lineWidth = 6;
    for (let i = -128; i < 256; i += 24) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 128, 128);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.14, 0.14);
  return tex;
}

function createGridGroundTexture(isDark: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = isDark ? '#060b16' : '#e4eaf1';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = isDark ? 'rgba(51, 65, 85, 0.35)' : 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, 256, 256);
    ctx.strokeStyle = isDark ? 'rgba(30, 41, 59, 0.25)' : 'rgba(148, 163, 184, 0.18)';
    ctx.lineWidth = 1;
    for (let i = 64; i < 256; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(256, i);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  return tex;
}

function createGrassTexture(isDark: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = isDark ? '#0f3d2f' : '#34a853';
    ctx.fillRect(0, 0, 256, 256);
    // Subtle mowing stripes
    ctx.fillStyle = isDark ? 'rgba(16, 185, 129, 0.08)' : 'rgba(255, 255, 255, 0.08)';
    for (let x = 0; x < 256; x += 32) {
      ctx.fillRect(x, 0, 16, 256);
    }
    // Fine organic grain
    for (let i = 0; i < 900; i++) {
      const rx = (i * 73) % 256;
      const ry = (i * 137) % 256;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(rx, ry, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.08, 0.08);
  return tex;
}

function plotColorHex(
  status: PlotStatus,
  customColor: string | undefined,
  showOverlay: boolean,
  isDark: boolean,
  isSelected: boolean,
  isHovered: boolean,
  isDimmed: boolean
): number {
  if (!showOverlay) {
    if (isSelected) return isDark ? 0x3b82f6 : 0x2563eb;
    if (isHovered) return isDark ? 0x334155 : 0x94a3b8;
    return isDark ? 0x1e293b : 0xdbe4ee;
  }
  if (isDimmed) {
    return isDark ? 0x111827 : 0xcbd5e1;
  }
  if (status === 'available' && customColor && /^#[0-9a-fA-F]{6}$/.test(customColor)) {
    _tint.set(customColor);
    if (isSelected) _tint.offsetHSL(0, 0.04, 0.12);
    else if (isHovered) _tint.offsetHSL(0, 0.02, 0.06);
    else if (isDark) _tint.offsetHSL(0, 0, -0.06);
    return _tint.getHex();
  }
  if (status === 'available') {
    if (isSelected) return 0x34d399;
    if (isHovered) return 0x10b981;
    return isDark ? 0x059669 : 0x10b981;
  }
  if (status === 'booked') {
    if (isSelected) return 0xfbbf24;
    if (isHovered) return 0xf59e0b;
    return isDark ? 0xb45309 : 0xf59e0b;
  }
  if (isSelected) return 0xfb7185;
  if (isHovered) return 0xf43f5e;
  return isDark ? 0xbe123c : 0xe11d48;
}

/**
 * Composite low-poly architectural scale-model car (chassis + cabin + 4 wheels + lights)
 * with bottom-center pivot so it rests flush on the road deck.
 */
function createScaleModelCar(
  bodyColor: number,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T
): THREE.Group {
  const car = new THREE.Group();
  const bodyMat = trackMat(new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.35, metalness: 0.55 }));
  const glassMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.85 }));
  const wheelMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9, metalness: 0.05 }));
  const headMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfef3c7 }));
  const tailMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf43f5e }));

  const chassis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 0.72, 2.0)), bodyMat);
  chassis.position.y = 0.65;
  car.add(chassis);

  const cabin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.35, 0.62, 1.72)), glassMat);
  cabin.position.set(-0.2, 1.24, 0);
  car.add(cabin);

  const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.38, 0.38, 0.28, 10));
  wheelGeo.rotateX(Math.PI / 2);
  [
    [-1.3, 0.38, 0.98],
    [1.3, 0.38, 0.98],
    [-1.3, 0.38, -0.98],
    [1.3, 0.38, -0.98],
  ].forEach(([wx, wy, wz]) => {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(wx, wy, wz);
    car.add(w);
  });

  const lightGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.2, 0.42));
  [-0.62, 0.62].forEach((lz) => {
    const hl = new THREE.Mesh(lightGeo, headMat);
    hl.position.set(2.22, 0.68, lz);
    car.add(hl);
    const tl = new THREE.Mesh(lightGeo, tailMat);
    tl.position.set(-2.22, 0.68, lz);
    car.add(tl);
  });
  return car;
}

const DEFAULT_TARGET = new THREE.Vector3(SITE_BOUNDS.centerX, 0, SITE_BOUNDS.centerZ);
const DEFAULT_3D_OFFSET = new THREE.Vector3(-42, 168, 178);
const DEFAULT_2D_OFFSET = new THREE.Vector3(0, 265, 0.5);
const BASE_DISTANCE = DEFAULT_3D_OFFSET.length();

export function Masterplan3D({
  plots,
  selectedPlotId,
  statusFilter,
  colorFilter = null,
  colorLegend,
  showOverlay,
  theme,
  viewMode,
  onSelectPlot,
  onCameraTelemetry,
  cameraRef,
  webglNotice,
}: Masterplan3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  // Store reactive props in refs so WebGL scene never tears down on UI updates
  const plotsRef = useRef(plots);
  const selectedRef = useRef(selectedPlotId);
  const filterRef = useRef(statusFilter);
  const colorFilterRef = useRef(colorFilter);
  const colorLegendRef = useRef(colorLegend);
  const overlayRef = useRef(showOverlay);
  const themeRef = useRef(theme);
  const viewModeRef = useRef(viewMode);
  const onSelectRef = useRef(onSelectPlot);
  const onTelemetryRef = useRef(onCameraTelemetry);
  const hoveredIdRef = useRef<string | null>(null);

  plotsRef.current = plots;
  selectedRef.current = selectedPlotId;
  filterRef.current = statusFilter;
  colorFilterRef.current = colorFilter;
  colorLegendRef.current = colorLegend;
  overlayRef.current = showOverlay;
  themeRef.current = theme;
  viewModeRef.current = viewMode;
  onSelectRef.current = onSelectPlot;
  onTelemetryRef.current = onCameraTelemetry;

  // Imperative sync hook exposed by scene effect
  const sceneSyncRef = useRef<{
    syncPlots: () => void;
    syncTheme: () => void;
    redrawLabels: () => void;
    setGoal: (pos: THREE.Vector3, target: THREE.Vector3) => void;
    zoomBy: (factor: number) => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    // Read software-GL hint directly from created context (no extra probe canvas!)
    const gl = renderer.getContext();
    const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
    const gpuStr = String(
      gl.getParameter(debugExt ? debugExt.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''
    );
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpuStr);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 500);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    const fog = new THREE.FogExp2(0x04070f, 0.0021);
    scene.fog = fog;
    scene.background = new THREE.Color(0x04070f);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.28;
    pmrem.dispose();

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 500;
    const camera = new THREE.PerspectiveCamera(42, width / height, 2, 1200);
    camera.position.copy(DEFAULT_TARGET).add(DEFAULT_3D_OFFSET);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(DEFAULT_TARGET);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2.08;
    controls.minPolarAngle = 0.01;
    controls.minDistance = 42;
    controls.maxDistance = 430;
    controls.screenSpacePanning = false;
    controls.autoRotate = false;
    controls.autoRotateSpeed = 0.65;
    controls.update();

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const animateAmbient = !isSoftwareGl && !prefersReducedMotion;

    // Lighting rig (warm key + cool hemisphere + subtle rim)
    const hemiLight = new THREE.HemisphereLight(0xb9d0f2, 0x162033, 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.8);
    keyLight.position.set(140, 220, 120);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.left = -160;
    keyLight.shadow.camera.right = 160;
    keyLight.shadow.camera.top = 180;
    keyLight.shadow.camera.bottom = -180;
    keyLight.shadow.camera.near = 20;
    keyLight.shadow.camera.far = 520;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.04;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7ca6e8, 0.55);
    rimLight.position.set(-140, 100, -140);
    scene.add(rimLight);

    // Track resources for clean disposal
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      materials.push(m);
      return m;
    };
    const trackTex = <T extends THREE.Texture>(t: T): T => {
      textures.push(t);
      return t;
    };

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // 1. Extended Ground Plane
    const darkGridTex = trackTex(createGridGroundTexture(true));
    const lightGridTex = trackTex(createGridGroundTexture(false));
    darkGridTex.anisotropy = maxAniso;
    lightGridTex.anisotropy = maxAniso;

    const groundMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: darkGridTex,
        roughness: 0.96,
        metalness: 0.0,
      })
    );
    const groundMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1100, 1100)), groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.set(SITE_BOUNDS.centerX, -0.35, SITE_BOUNDS.centerZ);
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    // 2. Site Base Plinth
    const siteShape = polyToShape(SITE_BOUNDARY);
    const siteGeo = trackGeo(
      new THREE.ExtrudeGeometry(siteShape, { depth: 0.35, bevelEnabled: true, bevelSize: 0.2, bevelThickness: 0.1, bevelSegments: 2 })
    );
    siteGeo.rotateX(-Math.PI / 2);
    const siteMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0d1526, roughness: 0.92, metalness: 0.05 })
    );
    const siteMesh = new THREE.Mesh(siteGeo, siteMat);
    siteMesh.position.y = -0.32;
    siteMesh.receiveShadow = true;
    scene.add(siteMesh);

    // Perimeter Boundary Curb Line
    const boundaryPts = [...SITE_BOUNDARY, SITE_BOUNDARY[0]].map((p) => new THREE.Vector3(p.x, 0.35, p.z));
    const boundaryLineMat = trackMat(new THREE.LineBasicMaterial({ color: 0x475569 }));
    const boundaryLine = new THREE.Line(trackGeo(new THREE.BufferGeometry().setFromPoints(boundaryPts)), boundaryLineMat);
    scene.add(boundaryLine);

    // 3. 36.00 m Wide D.P. Road Corridor
    const dpRoadShape = polyToShape(DP_ROAD_CORRIDOR_POLYGON);
    const dpRoadGeo = trackGeo(new THREE.ShapeGeometry(dpRoadShape));
    dpRoadGeo.rotateX(-Math.PI / 2);
    const dpRoadMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x161f30, roughness: 0.9, metalness: 0.04, polygonOffset: true, polygonOffsetFactor: -1 })
    );
    const dpRoadMesh = new THREE.Mesh(dpRoadGeo, dpRoadMat);
    dpRoadMesh.position.y = -0.15;
    dpRoadMesh.receiveShadow = true;
    scene.add(dpRoadMesh);

    // D.P. Road Centerline Dash
    const dpCenterPts = [
      new THREE.Vector3(-25, -0.05, 229.5 + 25 * (54 / 97.4) + 17),
      new THREE.Vector3(125, -0.05, 229.5 - 125 * (54 / 97.4) + 17),
    ];
    const dashLineMat = trackMat(
      new THREE.LineDashedMaterial({ color: 0x94a3b8, dashSize: 4, gapSize: 3, transparent: true, opacity: 0.55 })
    );
    const dpDash = new THREE.Line(trackGeo(new THREE.BufferGeometry().setFromPoints(dpCenterPts)), dashLineMat);
    dpDash.computeLineDistances();
    scene.add(dpDash);

    // Hatched D.P. Road Affected Area
    const hatchDarkTex = trackTex(createHatchTexture(true));
    const hatchLightTex = trackTex(createHatchTexture(false));
    hatchDarkTex.anisotropy = maxAniso;
    hatchLightTex.anisotropy = maxAniso;

    const dpAffectShape = polyToShape(DP_ROAD_AFFECTED_POLYGON);
    const dpAffectGeo = trackGeo(new THREE.ShapeGeometry(dpAffectShape));
    dpAffectGeo.rotateX(-Math.PI / 2);
    const dpAffectMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: hatchDarkTex,
        roughness: 0.92,
        metalness: 0.02,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    );
    const dpAffectMesh = new THREE.Mesh(dpAffectGeo, dpAffectMat);
    dpAffectMesh.position.y = 0.08;
    dpAffectMesh.receiveShadow = true;
    scene.add(dpAffectMesh);

    // 4. Internal Roads (9.00m & 7.50m)
    const roadMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1a2538,
        roughness: 0.88,
        metalness: 0.04,
      })
    );
    const roadLabelMeshes: { mesh: THREE.Mesh; text: string; sub: string | null }[] = [];

    INTERNAL_ROAD_POLYGONS.forEach((road) => {
      const rShape = polyToShape(road.polygon);
      const rGeo = trackGeo(new THREE.ShapeGeometry(rShape));
      rGeo.rotateX(-Math.PI / 2);
      const rMesh = new THREE.Mesh(rGeo, roadMat);
      rMesh.position.y = 0.12;
      rMesh.receiveShadow = true;
      scene.add(rMesh);

      const lblTex = trackTex(createGroundTextTexture(road.widthLabel, null, '#cbd5e1', 512, 96));
      lblTex.anisotropy = maxAniso;
      const lblMat = trackMat(
        new THREE.MeshBasicMaterial({ map: lblTex, transparent: true, depthWrite: false, opacity: 0.82 })
      );
      const lblMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(34, 6.4)), lblMat);
      lblMesh.rotation.x = -Math.PI / 2;
      lblMesh.rotation.z = -road.rotation;
      lblMesh.position.set(road.center.x, 0.25, road.center.z);
      scene.add(lblMesh);
      roadLabelMeshes.push({ mesh: lblMesh, text: road.widthLabel, sub: null });
    });

    // Surrounding Survey & Approach Road Labels
    const ctxLabels: { text: string; sub: string | null; x: number; z: number; rot: number; w: number; h: number }[] = [
      { text: '36.00 M. WIDE D.P. ROAD', sub: null, x: 46, z: 220, rot: -0.5, w: 68, h: 12 },
      { text: 'AREA AFFECTED IN D.P. ROAD', sub: '1,000 SQ.M.', x: 48, z: 194, rot: -0.46, w: 54, h: 11 },
      { text: 'GUT NO. 18 (pt)', sub: 'GUT NO. 19 (pt) NORTH', x: 48, z: -9, rot: 0, w: 46, h: 11 },
      { text: 'GUT NO. 17 (pt)', sub: 'EAST BOUNDARY', x: 105, z: 96, rot: -Math.PI / 2, w: 46, h: 11 },
      { text: 'GUT NO. 18 (pt)', sub: 'PAITHAN–AURANGABAD RD', x: -12, z: 108, rot: -Math.PI / 2, w: 54, h: 12 },
    ];
    const contextLabelMeshes: { mesh: THREE.Mesh; text: string; sub: string | null }[] = [];
    ctxLabels.forEach((l) => {
      const t = trackTex(createGroundTextTexture(l.text, l.sub, '#94a3b8', 512, 128));
      t.anisotropy = maxAniso;
      const m = trackMat(new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0.78 }));
      const plane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(l.w, l.h)), m);
      plane.rotation.x = -Math.PI / 2;
      plane.rotation.z = -l.rot;
      plane.position.set(l.x, 0.22, l.z);
      scene.add(plane);
      contextLabelMeshes.push({ mesh: plane, text: l.text, sub: l.sub });
    });

    // 5. Open Space / Landscaped Central Park
    const grassDarkTex = trackTex(createGrassTexture(true));
    const grassLightTex = trackTex(createGrassTexture(false));
    grassDarkTex.anisotropy = maxAniso;
    grassLightTex.anisotropy = maxAniso;

    const parkShape = polyToShape(OPEN_SPACE_POLYGON);
    const parkGeo = trackGeo(
      new THREE.ExtrudeGeometry(parkShape, { depth: 0.45, bevelEnabled: true, bevelSize: 0.25, bevelThickness: 0.12, bevelSegments: 2 })
    );
    parkGeo.rotateX(-Math.PI / 2);
    const parkMat = trackMat(
      new THREE.MeshStandardMaterial({ map: grassDarkTex, roughness: 0.92, metalness: 0.0 })
    );
    const parkMesh = new THREE.Mesh(parkGeo, parkMat);
    parkMesh.position.y = 0.05;
    parkMesh.receiveShadow = true;
    scene.add(parkMesh);

    // Park Walking Track Ring
    const trackRingGeo = trackGeo(new THREE.RingGeometry(7.2, 9.0, 32));
    const trackRingMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: -1 })
    );
    const trackRing = new THREE.Mesh(trackRingGeo, trackRingMat);
    trackRing.rotation.x = -Math.PI / 2;
    trackRing.position.set(56.4, 0.62, 139.0);
    scene.add(trackRing);

    // Subtle Animated Park Plaza Pulse Ring
    const parkPulseMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
      })
    );
    const parkPulseRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(9.2, 9.75, 40)), parkPulseMat);
    parkPulseRing.rotation.x = -Math.PI / 2;
    parkPulseRing.position.set(56.4, 0.64, 139.0);
    scene.add(parkPulseRing);

    // Animated Selection Beacon Ring (tracks currently selected plot)
    const beaconMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const beaconRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(4.8, 5.7, 36)), beaconMat);
    beaconRing.rotation.x = -Math.PI / 2;
    beaconRing.position.set(0, 1.8, 0);
    beaconRing.visible = false;
    scene.add(beaconRing);

    // Stylized Scale-Model Vehicles cruising along 36.00m D.P. Road
    const dpRoadSlope = -54 / 97.4;
    const dpRoadAngle = Math.atan2(dpRoadSlope, 1);
    const vehicleSpecs = [
      { color: 0xe2e8f0, phase: 0.08, speed: 0.048, laneOffset: 11.5, dir: 1 },
      { color: 0x38bdf8, phase: 0.56, speed: 0.042, laneOffset: 11.5, dir: 1 },
      { color: 0xfbbf24, phase: 0.28, speed: 0.052, laneOffset: 22.5, dir: -1 },
    ];
    const vehicles = vehicleSpecs.map((spec) => {
      const car = createScaleModelCar(spec.color, trackGeo, trackMat);
      car.rotation.y = spec.dir === 1 ? -dpRoadAngle : Math.PI - dpRoadAngle;
      scene.add(car);
      return { car, ...spec };
    });

    // Pergola Pavilion inside Open Space (composite multi-part structure)
    const pergola = new THREE.Group();
    pergola.position.set(56.4, 0.56, 139.0);
    const deckMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88, metalness: 0.05 }));
    const postMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.7 }));
    const roofMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x8a6544, roughness: 0.75, metalness: 0.1 }));

    const deck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.5, 0.28, 5.2)), deckMat);
    deck.position.y = 0.14;
    pergola.add(deck);

    const postGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.2, 2.8, 8));
    [
      [-3.1, -2.0],
      [3.1, -2.0],
      [-3.1, 2.0],
      [3.1, 2.0],
    ].forEach(([px, pz]) => {
      const p = new THREE.Mesh(postGeo, postMat);
      p.position.set(px, 1.54, pz);
      pergola.add(p);
    });

    const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.2, 0.26, 6.0)), roofMat);
    roof.position.y = 3.05;
    roof.castShadow = !isSoftwareGl;
    pergola.add(roof);
    scene.add(pergola);

    // Open Space label plaque
    const osTex = trackTex(createGroundTextTexture('OPEN SPACE PARK', '1,800 SQ.M.*', '#d1fae5', 512, 128));
    osTex.anisotropy = maxAniso;
    const osLabelMat = trackMat(new THREE.MeshBasicMaterial({ map: osTex, transparent: true, depthWrite: false }));
    const osLabel = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(22, 5.5)), osLabelMat);
    osLabel.rotation.x = -Math.PI / 2;
    osLabel.position.set(56.4, 0.72, 124.5);
    scene.add(osLabel);

    // 6. Instanced Multi-Part Avenue & Park Trees (trunks + lower/upper foliage crowns)
    const treePositions: [number, number, number][] = [
      // Inside Open Space perimeter
      [46.5, 0.56, 115], [52.5, 0.56, 114], [60.5, 0.56, 115], [66.5, 0.56, 116],
      [46.5, 0.56, 128], [66.8, 0.56, 129], [46.5, 0.56, 148], [67.8, 0.56, 149],
      [46.8, 0.56, 162], [54.5, 0.56, 160], [63.5, 0.56, 158], [68.0, 0.56, 161],
      // Along 9.0m spine road edges
      [19.2, 0.12, 14], [19.2, 0.12, 36], [19.2, 0.12, 58], [19.2, 0.12, 80],
      [19.2, 0.12, 102], [19.2, 0.12, 124], [19.2, 0.12, 146], [19.2, 0.12, 168],
      // Surrounding green belt
      [-6, -0.2, 18], [-7, -0.2, 48], [-6, -0.2, 82], [-8, -0.2, 134], [-6, -0.2, 164],
      [96, -0.2, 22], [98, -0.2, 56], [100, -0.2, 92], [102, -0.2, 128], [103, -0.2, 158],
      [18, -0.2, -7], [48, -0.2, -6], [76, -0.2, -6],
    ];

    const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.28, 2.4, 7));
    const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x523b2c, roughness: 0.92, metalness: 0 }));
    const crownGeo = trackGeo(new THREE.DodecahedronGeometry(1.75, 1));
    const crownMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0 }));
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treePositions.length);
    crowns.castShadow = !isSoftwareGl;
    trunks.castShadow = !isSoftwareGl;
    const treeScales: number[] = [];

    treePositions.forEach(([tx, ty, tz], i) => {
      const scale = 0.85 + ((i * 29) % 30) / 100;
      treeScales.push(scale);
      _dummy.position.set(tx, ty + 1.2 * scale, tz);
      _dummy.scale.set(scale, scale, scale);
      _dummy.rotation.set(0, i * 1.1, 0);
      _dummy.updateMatrix();
      trunks.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(tx, ty + 3.0 * scale, tz);
      _dummy.scale.set(scale * 1.08, scale * 0.92, scale * 1.05);
      _dummy.updateMatrix();
      crowns.setMatrixAt(i, _dummy.matrix);
      _tint.setHex(i % 3 === 0 ? 0x1e6f4f : i % 3 === 1 ? 0x26855c : 0x185c42);
      crowns.setColorAt(i, _tint);
    });
    trunks.computeBoundingSphere();
    crowns.computeBoundingSphere();
    crowns.frustumCulled = false;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    scene.add(trunks);
    scene.add(crowns);

    // 7. All 54 Raised 3D Plot Meshes & Crisp Outlined Label Planes
    const plotEntries: {
      plot: MergedPlot;
      mesh: THREE.Mesh;
      mat: THREE.MeshStandardMaterial;
      edge: THREE.LineSegments;
      edgeMat: THREE.LineBasicMaterial;
      label: THREE.Mesh;
      labelMat: THREE.MeshBasicMaterial;
      labelTex: THREE.CanvasTexture;
      currentY: number;
      targetY: number;
      introDelay: number;
    }[] = [];

    const clickableMeshes: THREE.Mesh[] = [];

    plotsRef.current.forEach((plot) => {
      const shape = polyToShape(plot.polygon);
      const geo = trackGeo(
        new THREE.ExtrudeGeometry(shape, {
          depth: plot.plotType === 'large' ? 1.5 : 1.15,
          bevelEnabled: true,
          bevelSize: 0.14,
          bevelThickness: 0.12,
          bevelSegments: 2,
        })
      );
      geo.rotateX(-Math.PI / 2);

      const mat = trackMat(
        new THREE.MeshStandardMaterial({
          color: plotColorHex(plot.status, plot.color, overlayRef.current, true, false, false, false),
          roughness: 0.54,
          metalness: 0.08,
        })
      );
      const mesh = new THREE.Mesh(geo, mat);
      const initialY = animateAmbient ? -1.4 : 0.08;
      mesh.position.y = initialY;
      mesh.castShadow = !isSoftwareGl;
      mesh.receiveShadow = true;
      mesh.userData.plotId = plot.id;
      mesh.layers.set(0);
      scene.add(mesh);
      clickableMeshes.push(mesh);

      const edgesGeo = trackGeo(new THREE.EdgesGeometry(geo, 30));
      const edgeMat = trackMat(new THREE.LineBasicMaterial({ color: 0x020617, transparent: true, opacity: 0.85 }));
      const edge = new THREE.LineSegments(edgesGeo, edgeMat);
      edge.position.y = initialY + 0.01;
      scene.add(edge);

      const labelTex = trackTex(createPlotLabelTexture(plot.plotNumber, plot.plotType === 'large', true));
      labelTex.anisotropy = maxAniso;
      const labelMat = trackMat(
        new THREE.MeshBasicMaterial({
          map: labelTex,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        })
      );
      const labelSize = plot.plotType === 'large' ? 11.5 : 7.8;
      const label = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(labelSize, labelSize)), labelMat);
      label.rotation.x = -Math.PI / 2;
      label.position.set(plot.center.x, initialY + (plot.plotType === 'large' ? 1.72 : 1.37), plot.center.z);
      scene.add(label);

      const distFromPark = Math.hypot(plot.center.x - 56.4, plot.center.z - 139.0);
      const introDelay = Math.min(0.85, distFromPark * 0.0055);
      plotEntries.push({
        plot,
        mesh,
        mat,
        edge,
        edgeMat,
        label,
        labelMat,
        labelTex,
        currentY: initialY,
        targetY: 0.08,
        introDelay,
      });
    });

    // Camera transition state & animation scheduler
    let frameId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    let transitionActive = false;
    let autoRotateActive = false;
    const goalPos = new THREE.Vector3();
    const goalTarget = new THREE.Vector3();
    const startTime = performance.now();
    let lastTime = startTime;
    let lastTelemetryTime = 0;

    const emitTelemetry = (force = false) => {
      const now = performance.now();
      if (!force && now - lastTelemetryTime < 120) return;
      lastTelemetryTime = now;
      camera.getWorldDirection(_camForward);
      const az = (Math.atan2(_camForward.x, -_camForward.z) * 180) / Math.PI;
      const dist = camera.position.distanceTo(controls.target);
      const zoomPct = Math.round(Math.max(25, Math.min(450, (BASE_DISTANCE / Math.max(dist, 1)) * 100)));
      onTelemetryRef.current({ azimuthDeg: az, zoomPct });
    };

    const syncPlots = () => {
      const latestMap = new Map(plotsRef.current.map((p) => [p.id, p]));
      const sel = selectedRef.current;
      const hov = hoveredIdRef.current;
      const flt = filterRef.current;
      const clrFlt = colorFilterRef.current ? colorFilterRef.current.toLowerCase() : null;
      const legend = colorLegendRef.current;
      const ov = overlayRef.current;
      const isDark = themeRef.current === 'dark';

      let selectedEntry: (typeof plotEntries)[number] | null = null;
      for (const entry of plotEntries) {
        const latest = latestMap.get(entry.plot.id) ?? entry.plot;
        entry.plot = latest;
        const isSelected = sel === latest.id;
        const isHovered = hov === latest.id;
        const effectiveColor = getEffectivePlotColor(latest, legend) ?? undefined;
        const statusMiss = flt !== 'all' && latest.status !== flt;
        const colorMiss = clrFlt !== null && effectiveColor !== clrFlt;
        const isDimmed = statusMiss || colorMiss;

        const hex = plotColorHex(latest.status, effectiveColor, ov, isDark, isSelected, isHovered, isDimmed);
        entry.mat.color.setHex(hex);
        entry.mat.emissive.setHex(isSelected ? hex : isHovered ? hex : 0x000000);
        entry.mat.emissiveIntensity = isSelected ? 0.3 : isHovered ? 0.14 : 0;

        entry.edgeMat.color.setHex(isSelected ? 0xffffff : isHovered ? 0xf8fafc : isDark ? 0x020617 : 0x1e293b);
        entry.edgeMat.opacity = isSelected ? 1 : isDimmed ? 0.25 : 0.85;

        entry.targetY = isSelected ? 0.82 : isHovered ? 0.38 : 0.08;
        if (!animateAmbient) {
          entry.currentY = entry.targetY;
          entry.mesh.position.y = entry.currentY;
          entry.edge.position.y = entry.currentY + 0.01;
          entry.label.position.y = entry.currentY + (latest.plotType === 'large' ? 1.72 : 1.37);
        }
        entry.labelMat.opacity = isDimmed ? 0.28 : 1;
        if (isSelected) selectedEntry = entry;
      }

      if (selectedEntry) {
        beaconRing.visible = true;
        const selEffColor = getEffectivePlotColor(selectedEntry.plot, legend) ?? undefined;
        const hex = plotColorHex(
          selectedEntry.plot.status,
          selEffColor,
          ov,
          isDark,
          true,
          false,
          false
        );
        beaconMat.color.setHex(hex);
        beaconRing.position.set(selectedEntry.plot.center.x, 0.25, selectedEntry.plot.center.z);
        if (!animateAmbient) {
          beaconRing.scale.set(1.15, 1.15, 1);
          beaconMat.opacity = 0.65;
        }
      } else {
        beaconRing.visible = false;
      }
      requestRender();
    };

    const redrawLabels = () => {
      const isDark = themeRef.current === 'dark';
      for (const entry of plotEntries) {
        const newTex = trackTex(createPlotLabelTexture(entry.plot.plotNumber, entry.plot.plotType === 'large', isDark));
        newTex.anisotropy = maxAniso;
        entry.labelMat.map = newTex;
        entry.labelMat.needsUpdate = true;
        entry.labelTex = newTex;
      }
      requestRender();
    };

    const syncTheme = () => {
      const isDark = themeRef.current === 'dark';
      const bgHex = isDark ? 0x04070f : 0xe9eef4;
      scene.background = new THREE.Color(bgHex);
      fog.color.setHex(bgHex);
      fog.density = isDark ? 0.0021 : 0.0014;
      scene.environmentIntensity = isDark ? 0.28 : 0.55;
      renderer.toneMappingExposure = isDark ? 1.05 : 0.96;

      hemiLight.color.setHex(isDark ? 0xb9d0f2 : 0xffffff);
      hemiLight.groundColor.setHex(isDark ? 0x162033 : 0xb8c5d6);
      hemiLight.intensity = isDark ? 0.95 : 1.1;
      keyLight.intensity = isDark ? 1.8 : 1.55;

      groundMat.map = isDark ? darkGridTex : lightGridTex;
      groundMat.needsUpdate = true;
      siteMat.color.setHex(isDark ? 0x0d1526 : 0xf1f5f9);
      boundaryLineMat.color.setHex(isDark ? 0x475569 : 0x334155);
      dpRoadMat.color.setHex(isDark ? 0x161f30 : 0x94a3b8);
      dpAffectMat.map = isDark ? hatchDarkTex : hatchLightTex;
      dpAffectMat.needsUpdate = true;
      roadMat.color.setHex(isDark ? 0x1a2538 : 0xcbd5e1);
      parkMat.map = isDark ? grassDarkTex : grassLightTex;
      parkMat.needsUpdate = true;
      trackRingMat.color.setHex(isDark ? 0x334155 : 0xe2e8f0);

      roadLabelMeshes.forEach((rl) => {
        const tex = trackTex(createGroundTextTexture(rl.text, rl.sub, isDark ? '#cbd5e1' : '#1e293b', 512, 96));
        tex.anisotropy = maxAniso;
        (rl.mesh.material as THREE.MeshBasicMaterial).map = tex;
        (rl.mesh.material as THREE.MeshBasicMaterial).needsUpdate = true;
      });
      contextLabelMeshes.forEach((cl) => {
        const tex = trackTex(createGroundTextTexture(cl.text, cl.sub, isDark ? '#94a3b8' : '#334155', 512, 128));
        tex.anisotropy = maxAniso;
        (cl.mesh.material as THREE.MeshBasicMaterial).map = tex;
        (cl.mesh.material as THREE.MeshBasicMaterial).needsUpdate = true;
      });

      syncPlots();
      redrawLabels();
    };

    const setGoal = (pos: THREE.Vector3, target: THREE.Vector3) => {
      goalPos.copy(pos);
      goalTarget.copy(target);
      transitionActive = true;
      if (isSoftwareGl) {
        camera.position.copy(pos);
        controls.target.copy(target);
        transitionActive = false;
        controls.update();
      }
      requestRender();
    };

    const zoomBy = (factor: number) => {
      _vec3A.copy(camera.position).sub(controls.target);
      const nextLen = THREE.MathUtils.clamp(_vec3A.length() * factor, controls.minDistance, controls.maxDistance);
      _vec3A.normalize().multiplyScalar(nextLen);
      setGoal(_vec3B.copy(controls.target).add(_vec3A).clone(), controls.target.clone());
    };

    const afterDraw = (cb: () => void) => {
      const glCtx = renderer.getContext() as WebGL2RenderingContext;
      if (glCtx && typeof glCtx.fenceSync === 'function') {
        const sync = glCtx.fenceSync(glCtx.SYNC_GPU_COMMANDS_COMPLETE, 0);
        glCtx.flush();
        const poll = () => {
          const st = sync && glCtx.getSyncParameter(sync, glCtx.SYNC_STATUS);
          if (st === glCtx.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) glCtx.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const updateAmbientAnimations = (elapsedSec: number, dt: number) => {
      // 1. Smoothly damp plot lifts & radial entrance wave
      for (const entry of plotEntries) {
        const goal = elapsedSec < entry.introDelay ? -1.4 : entry.targetY;
        const nextY = THREE.MathUtils.damp(entry.currentY, goal, elapsedSec < 1.8 ? 5.2 : 11, dt);
        if (Math.abs(nextY - entry.currentY) > 0.0008) {
          entry.currentY = nextY;
          entry.mesh.position.y = nextY;
          entry.edge.position.y = nextY + 0.01;
          entry.label.position.y = nextY + (entry.plot.plotType === 'large' ? 1.72 : 1.37);
        }
      }

      // 2. Subtle park plaza ripple ring
      const parkWave = (elapsedSec * 0.42) % 1;
      const pScale = 1 + parkWave * 0.36;
      parkPulseRing.scale.set(pScale, pScale, 1);
      parkPulseMat.opacity = (1 - parkWave) * 0.38;

      // 3. Expanding selection beacon ring around active plot
      if (beaconRing.visible) {
        const bWave = (elapsedSec * 0.7) % 1;
        const bScale = 0.85 + bWave * 0.9;
        beaconRing.scale.set(bScale, bScale, 1);
        beaconMat.opacity = (1 - bWave) * 0.78;
      }

      // 4. Gentle wind sway across tree crowns
      for (let i = 0; i < treePositions.length; i++) {
        const [tx, ty, tz] = treePositions[i];
        const scale = treeScales[i];
        const swayX = Math.sin(elapsedSec * 1.15 + i * 0.9) * 0.14 * scale;
        const swayZ = Math.cos(elapsedSec * 0.95 + i * 0.6) * 0.1 * scale;
        _dummy.position.set(tx + swayX, ty + 3.0 * scale, tz + swayZ);
        _dummy.scale.set(scale * 1.08, scale * 0.92, scale * 1.05);
        _dummy.rotation.set(0, i * 1.1, Math.sin(elapsedSec * 1.15 + i * 0.9) * 0.035);
        _dummy.updateMatrix();
        crowns.setMatrixAt(i, _dummy.matrix);
      }
      crowns.instanceMatrix.needsUpdate = true;

      // 5. Cruise miniature vehicles smoothly along 36m D.P. Road
      for (const v of vehicles) {
        const raw = (v.phase + elapsedSec * v.speed) % 1;
        const u = v.dir === 1 ? raw : 1 - raw;
        const vx = -22 + u * 144;
        const vz = 229.5 - vx * (54 / 97.4) + v.laneOffset;
        v.car.position.set(vx, -0.08, vz);
      }
    };

    // Place cars at initial positions immediately so static / software-GL frame looks populated
    for (const v of vehicles) {
      const vx = -22 + v.phase * 144;
      const vz = 229.5 - vx * (54 / 97.4) + v.laneOffset;
      v.car.position.set(vx, -0.08, vz);
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        const elapsedSec = (now - startTime) / 1000;
        lastTime = now;
        renderDirty = false;

        if (transitionActive) {
          const k = 1 - Math.exp(-7 * dt);
          camera.position.lerp(goalPos, k);
          controls.target.lerp(goalTarget, k);
          if (camera.position.distanceTo(goalPos) < 0.4 && controls.target.distanceTo(goalTarget) < 0.3) {
            camera.position.copy(goalPos);
            controls.target.copy(goalTarget);
            transitionActive = false;
          }
        }

        if (animateAmbient) {
          updateAmbientAnimations(elapsedSec, dt);
        }

        controls.update();
        renderer.render(scene, camera);
        emitTelemetry(transitionActive);

        const done = () => {
          renderBusy = false;
          if (!disposed && (renderDirty || transitionActive || animateAmbient || autoRotateActive)) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    // Cancel scripted fly-to when user grabs controls
    const onControlStart = () => {
      transitionActive = false;
    };
    const onControlChange = () => {
      requestRender();
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('change', onControlChange);

    // Raycasting for plot hover & click selection
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let lastHoverTime = 0;

    const updatePointer = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (ev: PointerEvent) => {
      pointerDownPos = { x: ev.clientX, y: ev.clientY };
    };

    const onPointerMove = (ev: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverTime < 45) return;
      lastHoverTime = now;
      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      const nextId = hits.length > 0 ? String(hits[0].object.userData.plotId || '') : null;
      if (nextId !== hoveredIdRef.current) {
        hoveredIdRef.current = nextId;
        renderer.domElement.style.cursor = nextId ? 'pointer' : 'grab';
        syncPlots();
      }
    };

    const onPointerUp = (ev: PointerEvent) => {
      const dx = ev.clientX - pointerDownPos.x;
      const dy = ev.clientY - pointerDownPos.y;
      if (dx * dx + dy * dy > 36) return; // drag, not click
      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const pid = String(hits[0].object.userData.plotId || '');
        const found = plotsRef.current.find((p) => p.id === pid);
        if (found) onSelectRef.current(found);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Resize observer
    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 500;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);

    // Redraw 3D labels once webfonts finish loading
    let fontsCancelled = false;
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (!fontsCancelled) redrawLabels();
      });
    }

    // Bind imperative camera handle
    sceneSyncRef.current = { syncPlots, syncTheme, redrawLabels, setGoal, zoomBy };
    cameraRef.current = {
      zoomIn: () => zoomBy(0.76),
      zoomOut: () => zoomBy(1.3),
      resetNorth: () => {
        const offset = viewModeRef.current === '2d' ? DEFAULT_2D_OFFSET : DEFAULT_3D_OFFSET;
        setGoal(DEFAULT_TARGET.clone().add(offset), DEFAULT_TARGET.clone());
      },
      resetAll: () => {
        const offset = viewModeRef.current === '2d' ? DEFAULT_2D_OFFSET : DEFAULT_3D_OFFSET;
        setGoal(DEFAULT_TARGET.clone().add(offset), DEFAULT_TARGET.clone());
      },
      setViewMode: (mode) => {
        const offset = mode === '2d' ? DEFAULT_2D_OFFSET : DEFAULT_3D_OFFSET;
        setGoal(controls.target.clone().add(offset), controls.target.clone());
      },
      setAutoRotate: (enabled) => {
        autoRotateActive = enabled && !isSoftwareGl;
        controls.autoRotate = autoRotateActive;
        requestRender();
      },
      flyToPlot: (plot) => {
        const target = new THREE.Vector3(plot.center.x, 1.0, plot.center.z);
        const offset = viewModeRef.current === '2d' ? new THREE.Vector3(0, 72, 0.2) : new THREE.Vector3(-18, 48, 52);
        setGoal(target.clone().add(offset), target);
      },
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Initial render
    syncTheme();
    requestRender();

    return () => {
      disposed = true;
      fontsCancelled = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      envTarget.dispose();
      renderer.dispose();
      cameraRef.current = null;
      sceneSyncRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    sceneSyncRef.current?.syncPlots();
  }, [plots, selectedPlotId, statusFilter, colorFilter, colorLegend, showOverlay]);

  useEffect(() => {
    sceneSyncRef.current?.syncTheme();
  }, [theme]);

  if (webglFailed) {
    return (
      <div className="relative w-full h-full">
        <MasterplanSVG
          plots={plots}
          selectedPlotId={selectedPlotId}
          statusFilter={statusFilter}
          colorFilter={colorFilter}
          colorLegend={colorLegend}
          showOverlay={showOverlay}
          theme={theme}
          onSelectPlot={onSelectPlot}
          zoomScale={1}
        />
        {webglNotice && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-md bg-slate-900/95 border border-slate-700 text-xs text-slate-300 pointer-events-none">
            {webglNotice}
          </div>
        )}
      </div>
    );
  }

  return <div ref={mountRef} className="w-full h-full overflow-hidden touch-none" />;
}
