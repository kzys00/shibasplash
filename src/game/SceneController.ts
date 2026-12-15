import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { soundEngine } from './audio';
import {
  type BuiltCampusScene,
  type CharacterVisualRig,
  type FloatingWeaponShowcase,
  buildStageEnvironment,
  createCharacterRig,
  createFloatingWeaponShowcase,
  makeContactShadowTexture,
} from './campusBuilder';
import type { NetPacket, PeerNetworkManager } from './network';
import {
  BOMB_INK_COST,
  CPU_LEVEL_SPECS,
  PLAYER_MAX_HP,
  PLAYER_MAX_INK,
  TEAM_COLORS,
  TurfGrid,
  applyActiveTeamPalette,
  applyMouseLookDelta,
  canDamagePlayersInPhase,
  canFireInWaitingRoom,
  coalescePaintTuple,
  decideCpuAction,
  decodeTurfRle,
  determineWinner,
  encodeTurfRle,
  getActiveTeamPalette,
  getCpuPersonaForIndex,
  getGraphicsProfile,
  getSupportHeightAt,
  getTeamSpawnPoint,
  isControlActionHeld,
  isPointBlockedByObstacle,
  loadControlSettings,
  matchesControlBinding,
  packPlayerTuple,
  roundNetFloat,
  shouldFadeCeilingForView,
  shouldRequestPointerLockOnMouseDown,
  stepPlayerState,
  type CompactPaintTuple,
  type CompactPlayerTuple,
  type CompactShootTuple,
} from './rules';
import { WAITING_CLASSROOM_PRACTICE_X, WAITING_CLASSROOM_STAGE, getStageSpec } from './stages';
import {
  ReplayRecorder,
  computeReplayCameraPose,
  findEventCursorAtTime,
  getReplayBgmTrackAtTime,
  sampleReplayFrameAt,
} from './replay';
import type {
  BgmTrackId,
  ControlSettings,
  CpuAiOrder,
  CpuLevel,
  GamePhase,
  HudSnapshot,
  InkBomb,
  InkProjectile,
  KillFeedItem,
  PlayerState,
  ReplayCameraMode,
  ReplayData,
  ReplayPlaybackSnapshot,
  ReplaySfxKind,
  ReplaySpeed,
  RosterMember,
  StageId,
  StageSpec,
  TeamId,
  TeamPalette,
  WeaponId,
} from './types';
import { getWeaponSpec } from './weapons';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  team: TeamId;
}

const MAX_PROJECTILES = 220;
const MAX_BOMBS = 32;
const MAX_PARTICLES = 300;

const _mat4 = new THREE.Matrix4();
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

export class SceneController {
  private container: HTMLElement;
  private network: PeerNetworkManager;
  private onHudUpdate: (hud: HudSnapshot) => void;
  private onPhaseChange: (phase: GamePhase) => void;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private sunLight!: THREE.DirectionalLight;
  private fog: THREE.FogExp2 | null = null;
  private envMap: THREE.Texture | null = null;
  private campus!: BuiltCampusScene;
  private shadowTexture!: THREE.CanvasTexture;
  private isSoftwareGl = false;

  private currentStage: StageSpec = getStageSpec('chuo_courtyard');
  private isWaitingRoomMap = false;
  private showcase: FloatingWeaponShowcase | null = null;
  private showcaseWeapon: WeaponId = 'pen_shooter';
  private showcaseTeam: TeamId = 'orange';
  private turf = new TurfGrid(this.currentStage);
  private turfDirty = false;
  private upperTurfDirty = false;
  private lastTurfUploadMs = 0;

  private players = new Map<string, PlayerState>();
  private rigs = new Map<string, CharacterVisualRig>();
  private localPlayerId = 'local-player';

  private projectiles: InkProjectile[] = [];
  private projInstanced!: THREE.InstancedMesh;
  private nextProjId = 1;

  private bombs: InkBomb[] = [];
  private bombInstanced!: THREE.InstancedMesh;
  private nextBombId = 1;

  private particles: Particle[] = [];
  private partInstanced!: THREE.InstancedMesh;
  private partCursor = 0;

  private killFeed: KillFeedItem[] = [];
  private phase: GamePhase = 'title';
  private countdownTimer = 0;
  private timeRemaining = 90;
  private matchElapsed = 0;
  private winner: TeamId | 'draw' | null = null;
  private hitstopTimer = 0;
  private cameraTrauma = 0;
  private fireCooldown = 0;
  private rollerTrailTimer = 0;
  private cpuFireCooldowns = new Map<string, number>();
  private cpuLevel: CpuLevel = 'normal';
  private controls: ControlSettings = loadControlSettings();
  private lastGeminiTacticMs = 0;
  private geminiRequestInFlight = false;
  private lastGeminiErrorReported: string | null = null;
  private onAiError?: (message: string | null) => void;

  // Input states
  private keysHeld = new Set<string>();
  private jumpQueued = false;
  private bombQueued = false;
  private specialQueued = false;
  private mouseLeftHeld = false;
  private mouseRightHeld = false;
  private touchShootHeld = false;
  private touchSubmergeHeld = false;
  private joyVec = { x: 0, y: 0 };
  private cameraYaw = -Math.PI / 2;
  private cameraPitch = 0.08;
  private isDraggingLook = false;
  private pointerLocked = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private lookTouchId: number | null = null;

  private lastTickMs = performance.now();
  private frameId = 0;
  private disposed = false;
  private lastHudEmit = 0;
  private lastNetSync = 0;
  private lastPaintFlush = 0;
  private lastTimerBroadcast = 0;
  private lastTurfBroadcast = 0;
  private turfRevision = 0;
  private lastBroadcastTurfRevision = -1;
  private pendingPaintEvents: CompactPaintTuple[] = [];
  private lastLocalNetSignature = '';
  private prevSubmerging = false;

  private camPosCurrent = new THREE.Vector3(14, 11.2, 8);
  private camTargetCurrent = new THREE.Vector3(4, 2.2, 0);

  // Replay recording & playback state
  private replayRecorder = new ReplayRecorder();
  private lastReplayData: ReplayData | null = null;
  private matchConfigDurationSec = 90;
  private onReplayReady?: (data: ReplayData | null) => void;
  private onReplayUpdate?: (snap: ReplayPlaybackSnapshot) => void;

  private replayData: ReplayData | null = null;
  private replayPlaying = false;
  private replayTime = 0;
  private replaySpeed: ReplaySpeed = 1;
  private replayCameraMode: ReplayCameraMode = 'follow';
  private replayTargetId = '';
  private replayBgmEnabled = true;
  private replaySplatCursor = 0;
  private replayShotCursor = 0;
  private replayBombCursor = 0;
  private replayBurstCursor = 0;
  private replayCueCursor = 0;
  private replayOrangePct = 0;
  private replayCyanPct = 0;
  private replayTimeRemaining = 0;
  private lastReplayUiEmit = 0;

  // Export lock & saved viewport
  private exportingReplay = false;
  private savedExportViewport: { width: number; height: number; pixelRatio: number } | null = null;

  constructor(
    container: HTMLElement,
    network: PeerNetworkManager,
    onHudUpdate: (hud: HudSnapshot) => void,
    onPhaseChange: (phase: GamePhase) => void,
    onAiError?: (message: string | null) => void,
    onReplayReady?: (data: ReplayData | null) => void,
    onReplayUpdate?: (snap: ReplayPlaybackSnapshot) => void,
  ) {
    this.container = container;
    this.network = network;
    this.onHudUpdate = onHudUpdate;
    this.onPhaseChange = onPhaseChange;
    this.onAiError = onAiError;
    this.onReplayReady = onReplayReady;
    this.onReplayUpdate = onReplayUpdate;

    this.network.setTurfProvider(() => ({
      cells: this.turf.cells,
      upperCells: this.turf.upperCells,
    }));
    soundEngine.setSfxObserver((kind: ReplaySfxKind) => {
      if (this.phase === 'playing' && this.replayRecorder.isRecording()) {
        this.replayRecorder.recordAudioCue(this.matchElapsed, kind);
      }
    });
    soundEngine.setBgmTrack('title');
    this.initThree();
    this.initPools();
    this.bindEvents();
    this.turf.reset(this.currentStage);
    this.redrawTurfCanvasFromGrid();
    this.startLoop();
  }

  setControlSettings(next: ControlSettings): void {
    const prevProfile = getGraphicsProfile(this.controls, this.isSoftwareGl);
    this.controls = next;
    const nextProfile = getGraphicsProfile(next, this.isSoftwareGl);
    if (!this.renderer) return;

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, nextProfile.pixelRatioCap));
    this.renderer.shadowMap.enabled = nextProfile.shadowsEnabled;
    if (this.sunLight) {
      this.sunLight.castShadow = nextProfile.shadowsEnabled;
    }
    this.scene.fog = nextProfile.simpleRendering ? null : this.fog;
    this.scene.environment = nextProfile.simpleRendering ? null : this.envMap;

    if (prevProfile.simpleRendering !== nextProfile.simpleRendering) {
      this.applySimpleRenderingRebuild(nextProfile.simpleRendering, nextProfile.shadowsEnabled);
    }
  }

  private createPoolMaterial(colorHex: number, roughness: number, metalness: number, simple: boolean): THREE.Material {
    if (simple) {
      return new THREE.MeshLambertMaterial({ color: colorHex });
    }
    return new THREE.MeshStandardMaterial({ color: colorHex, roughness, metalness });
  }

  private applySimpleRenderingRebuild(simpleRendering: boolean, shadowsEnabled: boolean): void {
    this.campus.dispose();
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.campus = buildStageEnvironment(
      this.scene,
      this.currentStage,
      maxAniso,
      shadowsEnabled,
      simpleRendering,
    );
    this.redrawTurfCanvasFromGrid();

    if (this.projInstanced) {
      (this.projInstanced.material as THREE.Material).dispose();
      this.projInstanced.material = this.createPoolMaterial(0xffffff, 0.2, 0.08, simpleRendering);
    }
    if (this.bombInstanced) {
      (this.bombInstanced.material as THREE.Material).dispose();
      this.bombInstanced.material = this.createPoolMaterial(0xffffff, 0.22, 0.15, simpleRendering);
    }
    if (this.partInstanced) {
      (this.partInstanced.material as THREE.Material).dispose();
      this.partInstanced.material = this.createPoolMaterial(0xffffff, 0.22, 0.05, simpleRendering);
    }

    for (const [id, oldRig] of this.rigs.entries()) {
      const p = this.players.get(id);
      if (!p) continue;
      this.scene.remove(oldRig.root);
      oldRig.dispose();
      const newRig = createCharacterRig(
        p.team,
        p.name,
        p.weapon,
        id === this.localPlayerId,
        shadowsEnabled,
        this.shadowTexture,
        simpleRendering,
      );
      newRig.root.position.set(p.x, p.y, p.z);
      newRig.root.rotation.y = p.yaw;
      newRig.root.visible = p.alive;
      this.scene.add(newRig.root);
      this.rigs.set(id, newRig);
    }

    if (this.showcase) {
      this.scene.remove(this.showcase.root);
      this.showcase.dispose();
      this.showcase = createFloatingWeaponShowcase(
        this.showcaseWeapon,
        this.showcaseTeam,
        simpleRendering,
      );
      this.showcase.root.position.set(-7.5, 2.35, 0);
      this.scene.add(this.showcase.root);
    }
  }

  private initThree(): void {
    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const profile = getGraphicsProfile(this.controls, this.isSoftwareGl);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !profile.simpleRendering,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, profile.pixelRatioCap));
    this.renderer.setSize(
      this.container.clientWidth || window.innerWidth,
      this.container.clientHeight || window.innerHeight,
    );
    this.renderer.shadowMap.enabled = profile.shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const skyColor = new THREE.Color(0xd2ebff);
    this.scene.background = skyColor;
    this.fog = new THREE.FogExp2(0xd2ebff, 0.0065);
    this.scene.fog = profile.simpleRendering ? null : this.fog;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    this.scene.environment = profile.simpleRendering ? null : this.envMap;

    const hemi = new THREE.HemisphereLight(0xa3d5ff, 0x5c6b5e, 0.92);
    hemi.position.set(0, 50, 0);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffdfa8, 1.55);
    sun.position.set(28, 42, 22);
    sun.castShadow = profile.shadowsEnabled;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 130;
    const d = 42;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    this.sunLight = sun;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0x8ecae6, 0.45);
    rim.position.set(-28, 22, -24);
    this.scene.add(rim);

    const aspect =
      (this.container.clientWidth || window.innerWidth) /
      (this.container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(62, aspect, 0.35, 260);

    this.shadowTexture = makeContactShadowTexture();
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.campus = buildStageEnvironment(
      this.scene,
      this.currentStage,
      maxAniso,
      profile.shadowsEnabled,
      profile.simpleRendering,
    );

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private initPools(): void {
    const profile = getGraphicsProfile(this.controls, this.isSoftwareGl);
    const projGeo = new THREE.SphereGeometry(0.24, 8, 6);
    const projMat = this.createPoolMaterial(0xffffff, 0.2, 0.08, profile.simpleRendering);
    this.projInstanced = new THREE.InstancedMesh(projGeo, projMat, MAX_PROJECTILES);
    this.projInstanced.frustumCulled = false;
    this.projInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.projInstanced.count = 0;
    this.scene.add(this.projInstanced);

    for (let i = 0; i < MAX_PROJECTILES; i++) {
      this.projectiles.push({
        id: 0,
        ownerId: '',
        team: 'orange',
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        gravity: 13.5,
        radius: 0.24,
        paintRadius: 1.55,
        damage: 24,
        life: 0,
        dripDist: 0,
        active: false,
      });
      _mat4.makeScale(0, 0, 0);
      this.projInstanced.setMatrixAt(i, _mat4);
      this.projInstanced.setColorAt(i, _color.setHex(0xffffff));
    }

    // Bomb pool (triangular prism/pyramid splat bomb shape)
    const bombGeo = new THREE.ConeGeometry(0.36, 0.52, 4);
    const bombMat = this.createPoolMaterial(0xffffff, 0.22, 0.15, profile.simpleRendering);
    this.bombInstanced = new THREE.InstancedMesh(bombGeo, bombMat, MAX_BOMBS);
    this.bombInstanced.frustumCulled = false;
    this.bombInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.bombInstanced.count = 0;
    this.scene.add(this.bombInstanced);

    for (let i = 0; i < MAX_BOMBS; i++) {
      this.bombs.push({
        id: 0,
        ownerId: '',
        team: 'orange',
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        fuse: 0,
        active: false,
      });
      _mat4.makeScale(0, 0, 0);
      this.bombInstanced.setMatrixAt(i, _mat4);
      this.bombInstanced.setColorAt(i, _color.setHex(0xffffff));
    }

    const partGeo = new THREE.SphereGeometry(0.18, 6, 5);
    const partMat = this.createPoolMaterial(0xffffff, 0.22, 0.05, profile.simpleRendering);
    this.partInstanced = new THREE.InstancedMesh(partGeo, partMat, MAX_PARTICLES);
    this.partInstanced.frustumCulled = false;
    this.partInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.partInstanced.count = 0;
    this.scene.add(this.partInstanced);

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.4,
        scale: 1,
        team: 'orange',
      });
      _mat4.makeScale(0, 0, 0);
      this.partInstanced.setMatrixAt(i, _mat4);
      this.partInstanced.setColorAt(i, _color.setHex(0xffffff));
    }
  }

  loadStage(stageId: StageId): void {
    const nextStage = getStageSpec(stageId);
    if (!this.isWaitingRoomMap && nextStage.id === this.currentStage.id) return;
    this.loadStageSpec(nextStage, false);
  }

  private loadStageSpec(nextStage: StageSpec, waitingRoomFlag: boolean): void {
    if (this.isWaitingRoomMap === waitingRoomFlag && this.currentStage === nextStage) return;

    this.campus.dispose();
    this.isWaitingRoomMap = waitingRoomFlag;
    this.currentStage = nextStage;
    const profile = getGraphicsProfile(this.controls, this.isSoftwareGl);
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.campus = buildStageEnvironment(
      this.scene,
      this.currentStage,
      maxAniso,
      profile.shadowsEnabled,
      profile.simpleRendering,
    );
    this.turf.configureForStage(this.currentStage);
    this.redrawTurfCanvasFromGrid();
  }

  private clearEntities(): void {
    for (const rig of this.rigs.values()) {
      this.scene.remove(rig.root);
      rig.dispose();
    }
    this.rigs.clear();
    this.players.clear();
    for (const p of this.projectiles) p.active = false;
    for (const b of this.bombs) b.active = false;
    for (const pt of this.particles) pt.active = false;
    this.projInstanced.count = 0;
    this.bombInstanced.count = 0;
    this.partInstanced.count = 0;
  }

  private clearShowcase(): void {
    if (this.showcase) {
      this.scene.remove(this.showcase.root);
      this.showcase.dispose();
      this.showcase = null;
    }
  }

  enterTitle(): void {
    this.replayRecorder.cancel();
    this.replayData = null;
    this.replayPlaying = false;
    this.clearShowcase();
    this.clearEntities();
    this.loadStageSpec(getStageSpec('chuo_courtyard'), false);
    this.setPhase('title');
  }

  enterWeaponSelect(weapon: WeaponId, team: TeamId = 'orange'): void {
    this.clearEntities();
    this.loadStageSpec(WAITING_CLASSROOM_STAGE, true);
    this.showcaseWeapon = weapon;
    this.showcaseTeam = team;
    const profile = getGraphicsProfile(this.controls, this.isSoftwareGl);
    if (!this.showcase) {
      this.showcase = createFloatingWeaponShowcase(weapon, team, profile.simpleRendering);
      this.showcase.root.position.set(-7.5, 2.35, 0);
      this.scene.add(this.showcase.root);
    } else {
      this.showcase.setWeapon(weapon, team);
    }
    this.camPosCurrent.set(-3.8, 2.55, 2.8);
    this.camTargetCurrent.set(-7.5, 2.25, 0);
    this.camera.position.copy(this.camPosCurrent);
    this.camera.lookAt(this.camTargetCurrent);
    this.setPhase('weapon_select');
  }

  updateShowcaseWeapon(weapon: WeaponId, team: TeamId = 'orange'): void {
    this.showcaseWeapon = weapon;
    this.showcaseTeam = team;
    this.showcase?.setWeapon(weapon, team);
  }

  enterHostSetup(stageId: StageId = 'chuo_courtyard'): void {
    this.clearShowcase();
    this.clearEntities();
    this.loadStageSpec(getStageSpec(stageId), false);
    this.setPhase('host_setup');
  }

  enterWaitingRoom(localId: string, roster: RosterMember[]): void {
    this.clearShowcase();
    this.clearEntities();
    this.loadStageSpec(WAITING_CLASSROOM_STAGE, true);

    this.localPlayerId = localId;
    this.winner = null;
    this.countdownTimer = 0;
    this.hitstopTimer = 0;
    this.cameraTrauma = 0;
    this.fireCooldown = 0;
    this.rollerTrailTimer = 0;
    this.killFeed = [];
    this.cpuFireCooldowns.clear();
    this.pendingPaintEvents = [];
    this.lastLocalNetSignature = '';
    this.turfRevision = 0;
    this.lastBroadcastTurfRevision = -1;
    this.clearHeldInputs();

    this.turf.reset(this.currentStage);
    this.redrawTurfCanvasFromGrid();

    let orangeSlot = 0;
    let cyanSlot = 0;
    let cpuIdx = 0;

    for (const member of roster) {
      const slot = member.team === 'orange' ? orangeSlot++ : cyanSlot++;
      const spawn = getTeamSpawnPoint(this.currentStage, member.team, slot);
      const isSelf = member.id === localId;
      const p: PlayerState = {
        id: member.id,
        name: member.name,
        team: member.team,
        weapon: member.weapon || 'pen_shooter',
        isCpu: member.isCpu,
        cpuPersona: member.isCpu ? getCpuPersonaForIndex(cpuIdx++) : undefined,
        x: spawn.x,
        y: 0,
        z: spawn.z,
        vx: 0,
        vy: 0,
        vz: 0,
        grounded: true,
        coyoteTimer: 0.1,
        yaw: spawn.yaw,
        pitch: 0.06,
        hp: PLAYER_MAX_HP,
        maxHp: PLAYER_MAX_HP,
        ink: PLAYER_MAX_INK,
        maxInk: PLAYER_MAX_INK,
        specialCharge: 0,
        specialActiveTimer: 0,
        submerging: false,
        shooting: false,
        alive: true,
        respawnTimer: 0,
        invulnTimer: 0,
        hitFlashTimer: 0,
        paintedCells: 0,
        splats: 0,
        joinedAt: member.joinedAt,
      };
      this.players.set(p.id, p);

      const profile = getGraphicsProfile(this.controls, this.isSoftwareGl);
      const rig = createCharacterRig(
        p.team,
        p.name,
        p.weapon,
        isSelf,
        profile.shadowsEnabled,
        this.shadowTexture,
        profile.simpleRendering,
      );
      rig.root.position.set(p.x, p.y, p.z);
      rig.root.rotation.y = p.yaw;
      this.scene.add(rig.root);
      this.rigs.set(p.id, rig);

      if (isSelf) {
        this.cameraYaw = spawn.yaw;
        this.cameraPitch = 0.06;
        this.camPosCurrent.set(
          p.x + Math.sin(this.cameraYaw) * 6.5,
          4.0,
          p.z + Math.cos(this.cameraYaw) * 6.5,
        );
        this.camTargetCurrent.set(p.x + 5, 1.6, p.z);
      }
    }

    this.setPhase('waiting_room');
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);

    const dom = this.renderer.domElement;
    dom.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    dom.addEventListener('contextmenu', this.onContextMenu);
    dom.addEventListener('touchstart', this.onTouchStart, { passive: false });
    dom.addEventListener('touchmove', this.onTouchMove, { passive: false });
    dom.addEventListener('touchend', this.onTouchEnd);
  }

  private onResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private isTypingInInput(): boolean {
    const el = document.activeElement;
    return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement;
  }

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    if (!this.pointerLocked) {
      this.mouseLeftHeld = false;
      this.mouseRightHeld = false;
      this.isDraggingLook = false;
    }
    this.emitHudNow();
  };

  requestPointerLock(): void {
    const dom = this.renderer.domElement;
    if (document.pointerLockElement === dom) return;
    try {
      const maybePromise = dom.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {});
      }
    } catch {
      // Browser/iframe declined pointer lock; drag-look fallback stays active
    }
  }

  private isInteractivePhase(): boolean {
    return this.phase === 'playing' || this.phase === 'waiting_room';
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (this.isTypingInInput()) return;
    if ((e.code === 'Escape' || e.code === 'Tab') && this.pointerLocked) {
      e.preventDefault();
      document.exitPointerLock?.();
      return;
    }
    this.keysHeld.add(e.code);

    if (this.isInteractivePhase()) {
      if (matchesControlBinding(e.code, this.controls.jump)) {
        e.preventDefault();
        this.jumpQueued = true;
      }
      if (matchesControlBinding(e.code, this.controls.bomb)) {
        this.bombQueued = true;
      }
      if (matchesControlBinding(e.code, this.controls.special) || e.code === 'KeyQ') {
        this.specialQueued = true;
      }
      if (matchesControlBinding(e.code, this.controls.nice)) {
        this.triggerNice();
      }
      if (e.code === 'Space' && this.controls.jump !== 'Space') {
        e.preventDefault();
      }
    }

    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.phase === 'playing' && !this.pointerLocked) {
        this.setPhase('paused');
      } else if (this.phase === 'paused') {
        this.setPhase('playing');
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keysHeld.delete(e.code);
  };

  private onWindowBlur = () => {
    this.clearHeldInputs();
  };

  private onVisibilityChange = () => {
    if (document.hidden) {
      this.clearHeldInputs();
    }
  };

  clearHeldInputs(): void {
    this.keysHeld.clear();
    this.jumpQueued = false;
    this.bombQueued = false;
    this.specialQueued = false;
    this.mouseLeftHeld = false;
    this.mouseRightHeld = false;
    this.touchShootHeld = false;
    this.touchSubmergeHeld = false;
    this.isDraggingLook = false;
    this.joyVec.x = 0;
    this.joyVec.y = 0;
  }

  private onContextMenu = (e: MouseEvent) => {
    if (this.isInteractivePhase()) e.preventDefault();
  };

  private onMouseDown = (e: MouseEvent) => {
    if (!this.isInteractivePhase()) return;
    const isTouchOnly =
      'ontouchstart' in window && navigator.maxTouchPoints > 0 && window.innerWidth < 900;
    if (shouldRequestPointerLockOnMouseDown(this.phase, e.button, isTouchOnly)) {
      this.requestPointerLock();
    }
    if (e.button === 0) {
      this.mouseLeftHeld = true;
      this.isDraggingLook = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    } else if (e.button === 2) {
      this.mouseRightHeld = true;
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) {
      this.mouseLeftHeld = false;
      this.isDraggingLook = false;
    } else if (e.button === 2) {
      this.mouseRightHeld = false;
    }
  };

  private onMouseMove = (e: MouseEvent) => {
    if (!this.isInteractivePhase()) return;
    const sens = this.controls.mouseSensitivity || 1.0;
    if (document.pointerLockElement === this.renderer.domElement) {
      const next = applyMouseLookDelta(
        this.cameraYaw,
        this.cameraPitch,
        e.movementX,
        e.movementY,
        0.0026 * sens,
        0.0022 * sens,
      );
      this.cameraYaw = next.yaw;
      this.cameraPitch = next.pitch;
      return;
    }
    if (this.isDraggingLook) {
      const dx = this.lastPointerX ? e.clientX - this.lastPointerX : e.movementX;
      const dy = this.lastPointerY ? e.clientY - this.lastPointerY : e.movementY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      if (Math.abs(dx) < 160 && Math.abs(dy) < 160) {
        const next = applyMouseLookDelta(
          this.cameraYaw,
          this.cameraPitch,
          dx,
          dy,
          0.0032 * sens,
          0.0022 * sens,
        );
        this.cameraYaw = next.yaw;
        this.cameraPitch = next.pitch;
      }
    }
  };

  private onTouchStart = (e: TouchEvent) => {
    if (!this.isInteractivePhase()) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (this.lookTouchId === null) {
        this.lookTouchId = t.identifier;
        this.lastPointerX = t.clientX;
        this.lastPointerY = t.clientY;
      }
    }
  };

  private onTouchMove = (e: TouchEvent) => {
    if (!this.isInteractivePhase() || this.lookTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === this.lookTouchId) {
        const dx = t.clientX - this.lastPointerX;
        const dy = t.clientY - this.lastPointerY;
        this.lastPointerX = t.clientX;
        this.lastPointerY = t.clientY;
        const next = applyMouseLookDelta(this.cameraYaw, this.cameraPitch, dx, dy, 0.005, 0.003);
        this.cameraYaw = next.yaw;
        this.cameraPitch = next.pitch;
      }
    }
  };

  private onTouchEnd = (e: TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === this.lookTouchId) {
        this.lookTouchId = null;
      }
    }
  };

  // External controls (mobile + HUD buttons)
  setVirtualJoystick(x: number, y: number): void {
    this.joyVec.x = x;
    this.joyVec.y = y;
  }

  setTouchShoot(held: boolean): void {
    this.touchShootHeld = held;
  }

  setTouchSubmerge(held: boolean): void {
    this.touchSubmergeHeld = held;
  }

  triggerJump(): void {
    if (this.isInteractivePhase()) this.jumpQueued = true;
  }

  triggerBomb(): void {
    if (this.isInteractivePhase()) this.bombQueued = true;
  }

  triggerSpecial(): void {
    if (this.isInteractivePhase()) this.specialQueued = true;
  }

  triggerNice(): void {
    if (!this.isInteractivePhase()) return;
    const local = this.players.get(this.localPlayerId);
    if (!local) return;
    soundEngine.playNice();
    this.network.sendChat('ナイス！');
    if (this.network.mode !== 'solo') {
      this.network.sendPacket({
        type: 'nice_event',
        senderId: local.id,
        senderName: local.name,
        team: local.team,
      });
    }
  }

  private syncBgmForPhase(next: GamePhase): void {
    if (next === 'title') {
      soundEngine.setBgmDucked(false);
      soundEngine.setBgmTrack('title');
    } else if (next === 'weapon_select' || next === 'host_setup' || next === 'waiting_room') {
      soundEngine.setBgmDucked(false);
      soundEngine.setBgmTrack('lobby');
    } else if (next === 'playing') {
      soundEngine.setBgmDucked(false);
      const track: BgmTrackId = this.timeRemaining <= 30 && this.countdownTimer <= 0 ? 'climax' : 'battle';
      soundEngine.setBgmTrack(track);
    } else if (next === 'paused') {
      soundEngine.setBgmDucked(true);
    } else if (next === 'gameover') {
      soundEngine.setBgmDucked(false);
      const local = this.players.get(this.localPlayerId);
      const didWin = this.winner !== null && this.winner === (local?.team ?? 'orange');
      soundEngine.setBgmTrack(didWin ? 'victory' : 'defeat');
    } else if (next === 'replay') {
      soundEngine.setBgmDucked(false);
      if (!this.replayBgmEnabled || !this.replayPlaying) {
        soundEngine.setBgmTrack(null);
      } else if (this.replayData) {
        soundEngine.setBgmTrack(getReplayBgmTrackAtTime(this.replayData, this.replayTime));
      }
    }
  }

  setPhase(next: GamePhase): void {
    this.phase = next;
    document.body.dataset.state = next;
    if (next !== 'playing' && next !== 'waiting_room') {
      this.clearHeldInputs();
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    } else {
      if (document.activeElement instanceof HTMLElement && !(document.activeElement instanceof HTMLInputElement)) {
        document.activeElement.blur();
      }
    }
    this.syncBgmForPhase(next);
    this.onPhaseChange(next);
    this.emitHudNow();
  }

  private beginReplayRecordingIfNeeded(): void {
    if (this.replayRecorder.isRecording()) return;
    if (this.phase !== 'playing' || this.countdownTimer > 0) return;
    const rosterList = Array.from(this.players.values()).map((p) => ({
      id: p.id,
      name: p.name,
      team: p.team,
      weapon: p.weapon,
      isCpu: p.isCpu,
    }));
    this.replayRecorder.begin({
      stageId: this.currentStage.id,
      stageName: this.currentStage.name,
      matchConfigDurationSec: this.matchConfigDurationSec,
      localPlayerId: this.localPlayerId,
      teamPalette: getActiveTeamPalette(),
      roster: rosterList,
      initialCells: this.turf.cells,
      initialUpperCells: this.turf.upperCells,
    });
    const stats = this.turf.getStats();
    this.replayRecorder.maybeRecordFrame(
      this.matchElapsed,
      this.timeRemaining,
      stats.orangePct,
      stats.cyanPct,
      this.players.values(),
      true,
    );
  }

  startMatch(
    localId: string,
    stageId: StageId,
    roster: RosterMember[],
    durationSec: number,
    initialTimeRemaining: number,
    turfSnapshot?: { cells: Uint8Array; upperCells?: Uint8Array },
    skipCountdown = false,
    teamPalette?: TeamPalette,
    cpuLevel: CpuLevel = 'normal',
  ): void {
    this.replayRecorder.cancel();
    this.replayData = null;
    this.replayPlaying = false;
    this.lastReplayData = null;
    this.onReplayReady?.(null);

    if (teamPalette) {
      applyActiveTeamPalette(teamPalette);
    }
    this.cpuLevel = cpuLevel;
    this.lastGeminiTacticMs = 0;
    this.geminiRequestInFlight = false;
    this.lastGeminiErrorReported = null;
    this.onAiError?.(null);
    this.clearShowcase();
    this.loadStageSpec(getStageSpec(stageId), false);

    this.localPlayerId = localId;
    this.winner = null;
    this.matchConfigDurationSec = durationSec;
    this.timeRemaining = initialTimeRemaining || durationSec;
    this.matchElapsed = 0;
    this.countdownTimer = skipCountdown || Boolean(turfSnapshot) ? 0 : 4.2;
    this.hitstopTimer = 0;
    this.cameraTrauma = 0;
    this.fireCooldown = 0;
    this.rollerTrailTimer = 0;
    this.killFeed = [];
    this.cpuFireCooldowns.clear();
    this.pendingPaintEvents = [];
    this.lastLocalNetSignature = '';
    this.turfRevision = 0;
    this.lastBroadcastTurfRevision = -1;
    this.clearHeldInputs();

    for (const rig of this.rigs.values()) {
      this.scene.remove(rig.root);
      rig.dispose();
    }
    this.rigs.clear();
    this.players.clear();

    for (const p of this.projectiles) p.active = false;
    for (const b of this.bombs) b.active = false;
    for (const pt of this.particles) pt.active = false;
    this.stepProjectiles(0);
    this.stepBombs(0);
    this.stepParticles(0);

    if (turfSnapshot && turfSnapshot.cells.length === this.turf.cells.length) {
      this.turf.reset(this.currentStage);
      this.turf.applySnapshot(turfSnapshot.cells, turfSnapshot.upperCells);
    } else {
      this.turf.reset(this.currentStage);
    }
    this.redrawTurfCanvasFromGrid();

    let orangeSlot = 0;
    let cyanSlot = 0;
    let cpuIdx = 0;

    for (const member of roster) {
      const slot = member.team === 'orange' ? orangeSlot++ : cyanSlot++;
      const spawn = getTeamSpawnPoint(this.currentStage, member.team, slot);
      const isSelf = member.id === localId;
      const p: PlayerState = {
        id: member.id,
        name: member.name,
        team: member.team,
        weapon: member.weapon || 'pen_shooter',
        isCpu: member.isCpu,
        cpuPersona: member.isCpu ? getCpuPersonaForIndex(cpuIdx++) : undefined,
        x: spawn.x,
        y: 0,
        z: spawn.z,
        vx: 0,
        vy: 0,
        vz: 0,
        grounded: true,
        coyoteTimer: 0.1,
        yaw: spawn.yaw,
        pitch: 0.06,
        hp: PLAYER_MAX_HP,
        maxHp: PLAYER_MAX_HP,
        ink: PLAYER_MAX_INK,
        maxInk: PLAYER_MAX_INK,
        specialCharge: 0,
        specialActiveTimer: 0,
        submerging: false,
        shooting: false,
        alive: true,
        respawnTimer: 0,
        invulnTimer: 1.5,
        hitFlashTimer: 0,
        paintedCells: 0,
        splats: 0,
        joinedAt: member.joinedAt,
      };
      this.players.set(p.id, p);

      const profile = getGraphicsProfile(this.controls, this.isSoftwareGl);
      const rig = createCharacterRig(
        p.team,
        p.name,
        p.weapon,
        isSelf,
        profile.shadowsEnabled,
        this.shadowTexture,
        profile.simpleRendering,
      );
      rig.root.position.set(p.x, p.y, p.z);
      rig.root.rotation.y = p.yaw;
      this.scene.add(rig.root);
      this.rigs.set(p.id, rig);

      if (isSelf) {
        this.cameraYaw = spawn.yaw;
        this.cameraPitch = 0.08;
        this.camPosCurrent.set(
          p.x + Math.sin(this.cameraYaw) * 6.5,
          4.2,
          p.z + Math.cos(this.cameraYaw) * 6.5,
        );
        this.camTargetCurrent.set(p.x, 1.5, p.z);
      }
    }

    this.setPhase('playing');
    if (this.countdownTimer <= 0) {
      this.beginReplayRecordingIfNeeded();
    }
    soundEngine.playMatchStart();
  }

  syncRosterDuringMatch(roster: RosterMember[]): void {
    const activeIds = new Set(roster.map((r) => r.id));
    for (const [id, rig] of this.rigs.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(rig.root);
        rig.dispose();
        this.rigs.delete(id);
        this.players.delete(id);
      }
    }

    let cpuIdx = 0;
    for (const member of roster) {
      const existing = this.players.get(member.id);
      if (existing) {
        if (member.team && existing.team !== member.team) {
          existing.team = member.team;
          const rig = this.rigs.get(member.id);
          rig?.updateTeamColor(member.team);
          rig?.updateNameLabel(member.name, member.team, member.id === this.localPlayerId);
        }
        if (member.weapon && existing.weapon !== member.weapon) {
          existing.weapon = member.weapon;
          this.rigs.get(member.id)?.setWeapon(member.weapon);
        }
      } else {
        const spawn = getTeamSpawnPoint(this.currentStage, member.team, 0);
        const p: PlayerState = {
          id: member.id,
          name: member.name,
          team: member.team,
          weapon: member.weapon || 'pen_shooter',
          isCpu: member.isCpu,
          cpuPersona: member.isCpu ? getCpuPersonaForIndex(cpuIdx) : undefined,
          x: spawn.x,
          y: 0,
          z: spawn.z,
          vx: 0,
          vy: 0,
          vz: 0,
          grounded: true,
          coyoteTimer: 0.1,
          yaw: spawn.yaw,
          pitch: 0.06,
          hp: PLAYER_MAX_HP,
          maxHp: PLAYER_MAX_HP,
          ink: PLAYER_MAX_INK,
          maxInk: PLAYER_MAX_INK,
          specialCharge: 0,
          specialActiveTimer: 0,
          submerging: false,
          shooting: false,
          alive: true,
          respawnTimer: 0,
          invulnTimer: 1.5,
          hitFlashTimer: 0,
          paintedCells: 0,
          splats: 0,
          joinedAt: member.joinedAt,
        };
        this.players.set(p.id, p);
        const profile = getGraphicsProfile(this.controls, this.isSoftwareGl);
        const rig = createCharacterRig(
          p.team,
          p.name,
          p.weapon,
          p.id === this.localPlayerId,
          profile.shadowsEnabled,
          this.shadowTexture,
          profile.simpleRendering,
        );
        this.scene.add(rig.root);
        this.rigs.set(p.id, rig);
      }
      if (member.isCpu) cpuIdx++;
    }
  }

  private applyRemotePlayerTuple(tuple: CompactPlayerTuple): void {
    const [id, x, y, z, vx, vy, vz, yaw, pitch, hp, ink, weapon, flags, splats, paintedCells] = tuple;
    if (id === this.localPlayerId) return;
    const p = this.players.get(id);
    if (!p) return;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.yaw = yaw;
    p.pitch = pitch;
    p.hp = hp;
    p.ink = ink;
    if (weapon && p.weapon !== weapon) {
      p.weapon = weapon;
      this.rigs.get(p.id)?.setWeapon(weapon);
    }
    p.specialActiveTimer = (flags & 1) !== 0 ? 0.5 : 0;
    p.submerging = (flags & 2) !== 0;
    p.shooting = (flags & 4) !== 0;
    p.alive = (flags & 8) !== 0;
    p.splats = splats;
    p.paintedCells = paintedCells;
  }

  private queueNetworkPaint(x: number, y: number, z: number, radius: number, team: TeamId): void {
    if (this.network.mode === 'solo') return;
    coalescePaintTuple(this.pendingPaintEvents, x, y, z, radius, team);
  }

  handleRemotePacket(pkt: NetPacket): void {
    if (pkt.type === 'player_state') {
      if (pkt.id === this.localPlayerId) return;
      const p = this.players.get(pkt.id);
      if (!p) return;
      p.x = pkt.x;
      p.y = pkt.y ?? 0;
      p.z = pkt.z;
      p.vx = pkt.vx;
      p.vy = pkt.vy ?? 0;
      p.vz = pkt.vz;
      p.yaw = pkt.yaw;
      p.pitch = pkt.pitch;
      p.hp = pkt.hp;
      p.ink = pkt.ink;
      if (pkt.weapon && p.weapon !== pkt.weapon) {
        p.weapon = pkt.weapon;
        this.rigs.get(p.id)?.setWeapon(pkt.weapon);
      }
      p.specialActiveTimer = pkt.specialActive ? 0.5 : 0;
      p.submerging = pkt.submerging;
      p.shooting = pkt.shooting;
      p.alive = pkt.alive;
      p.splats = pkt.splats;
      p.paintedCells = pkt.paintedCells;
    } else if (pkt.type === 'players_batch') {
      for (const tuple of pkt.states) {
        this.applyRemotePlayerTuple(tuple);
      }
    } else if (pkt.type === 'shoot_event') {
      if (pkt.id === this.localPlayerId) return;
      this.spawnProjectile(
        pkt.id,
        pkt.team,
        pkt.x,
        pkt.y,
        pkt.z,
        pkt.vx,
        pkt.vy,
        pkt.vz,
        pkt.paintRadius,
        pkt.damage,
        pkt.gravity,
        pkt.life,
      );
    } else if (pkt.type === 'shoot_batch') {
      for (const s of pkt.shots) {
        if (s[0] === this.localPlayerId) continue;
        this.spawnProjectile(
          s[0],
          s[1] === 0 ? 'orange' : 'cyan',
          s[2],
          s[3],
          s[4],
          s[5],
          s[6],
          s[7],
          s[8],
          s[9],
          s[10],
          s[11],
        );
      }
    } else if (pkt.type === 'bomb_event') {
      if (pkt.ownerId === this.localPlayerId) return;
      this.spawnBomb(pkt.ownerId, pkt.team, pkt.x, pkt.y, pkt.z, pkt.vx, pkt.vy, pkt.vz);
    } else if (pkt.type === 'special_event') {
      const p = this.players.get(pkt.id);
      if (p) {
        this.spawnBurst(p.x, p.y + 1.4, p.z, pkt.team, 10);
      }
    } else if (pkt.type === 'nice_event') {
      soundEngine.playNice();
    } else if (pkt.type === 'paint_event') {
      this.applySplat(pkt.x, pkt.z, pkt.radius, pkt.team, pkt.y ?? 0);
    } else if (pkt.type === 'paint_batch') {
      for (const item of pkt.splats) {
        this.applySplat(item[0], item[2], item[3], item[4] === 0 ? 'orange' : 'cyan', item[1]);
      }
    } else if (pkt.type === 'damage_event') {
      const target = this.players.get(pkt.targetId);
      if (target && target.id === this.localPlayerId && target.alive && target.invulnTimer <= 0) {
        this.damagePlayer(target, pkt.amount, pkt.attackerId);
      }
    } else if (pkt.type === 'timer_sync') {
      if (!this.network.isHost) {
        this.timeRemaining = pkt.timeRemaining;
      }
    } else if (pkt.type === 'turf_sync') {
      if (!this.network.isHost) {
        const nextCells =
          pkt.turfRle && pkt.turfLen
            ? decodeTurfRle(pkt.turfRle, pkt.turfLen)
            : pkt.cells
              ? new Uint8Array(pkt.cells)
              : null;
        const nextUpper =
          pkt.upperTurfRle && pkt.upperTurfLen
            ? decodeTurfRle(pkt.upperTurfRle, pkt.upperTurfLen)
            : pkt.upperCells
              ? new Uint8Array(pkt.upperCells)
              : undefined;
        if (nextCells && this.turf.applySnapshotIfChanged(nextCells, nextUpper)) {
          this.redrawTurfCanvasFromGrid();
        }
      }
    } else if (pkt.type === 'match_end') {
      if (!this.network.isHost && this.phase === 'playing') {
        this.finishMatch();
      }
    }
  }

  private startLoop(): void {
    this.lastTickMs = performance.now();
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const rawDt = (now - this.lastTickMs) / 1000;
      this.lastTickMs = now;
      if (!this.exportingReplay) {
        const dt = Math.min(Math.max(0, rawDt), 0.05);
        const realDt = Math.min(Math.max(0, rawDt), 0.25);
        this.update(dt, realDt);
        this.renderer.render(this.scene, this.camera);
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    this.frameId = requestAnimationFrame(tick);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private update(dt: number, realDt = dt): void {
    const nowSec = performance.now() / 1000;

    if (this.phase === 'title' || this.phase === 'host_setup') {
      const t = nowSec * 0.22;
      const orbitR = this.currentStage.id === 'mega_campus' ? 28 : 19.5;
      const orbitZ = this.currentStage.id === 'mega_campus' ? 22 : 14.5;
      const desiredX = Math.cos(t) * orbitR;
      const desiredZ = Math.sin(t) * orbitZ;
      const baseHeight = this.phase === 'host_setup' ? 16.5 : 11.8;
      _vec3A.set(desiredX, baseHeight + Math.sin(t * 1.4) * 1.5, desiredZ);
      this.camPosCurrent.lerp(_vec3A, 1 - Math.exp(-3 * dt));
      _vec3B.set(0, 2.2, 0);
      this.camTargetCurrent.lerp(_vec3B, 1 - Math.exp(-4 * dt));
      this.camera.position.copy(this.camPosCurrent);
      this.camera.lookAt(this.camTargetCurrent);
      return;
    }

    if (this.phase === 'weapon_select') {
      this.showcase?.update(nowSec);
      const swayX = -3.8 + Math.sin(nowSec * 0.45) * 0.45;
      const swayZ = 2.8 + Math.cos(nowSec * 0.35) * 0.25;
      _vec3A.set(swayX, 2.55, swayZ);
      this.camPosCurrent.lerp(_vec3A, 1 - Math.exp(-4 * dt));
      _vec3B.set(-7.5, 2.25, 0);
      this.camTargetCurrent.lerp(_vec3B, 1 - Math.exp(-5 * dt));
      this.camera.position.copy(this.camPosCurrent);
      this.camera.lookAt(this.camTargetCurrent);
      return;
    }

    if (this.phase === 'replay') {
      this.updateReplayLoop(realDt);
      return;
    }

    if (this.phase !== 'playing' && this.phase !== 'waiting_room') {
      return;
    }

    // Expire old killfeed entries
    const nowMs = Date.now();
    if (this.killFeed.length > 0 && nowMs - this.killFeed[0].createdAt > 5000) {
      this.killFeed = this.killFeed.filter((k) => nowMs - k.createdAt <= 5000);
    }

    // Intro Team Color + 3-2-1-GO! countdown (wall-clock paced)
    if (this.phase === 'playing' && this.countdownTimer > 0) {
      this.countdownTimer = Math.max(0, this.countdownTimer - realDt);
      this.updateCharacterRigs(dt, nowSec);
      this.updateCamera(dt);
      this.updateLocalCeilingVisibility(dt);
      if (nowSec - this.lastHudEmit > 0.05) {
        this.lastHudEmit = nowSec;
        this.emitHudNow();
      }
      return;
    }

    if (this.phase === 'playing') {
      this.beginReplayRecordingIfNeeded();
    }

    this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.8);
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateCamera(dt);
      return;
    }

    // Match timer (authoritative on host / solo during active 'playing' phase only)
    if (this.phase === 'playing') {
      this.matchElapsed += dt;
      if (this.timeRemaining <= 30 && soundEngine.getBgmTrack() === 'battle') {
        soundEngine.setBgmTrack('climax');
      }
      if (this.network.isHost || this.network.mode === 'solo') {
        this.timeRemaining = Math.max(0, this.timeRemaining - dt);
        if (this.network.mode !== 'solo') {
          if (nowSec - this.lastTimerBroadcast > 1.0) {
            this.lastTimerBroadcast = nowSec;
            this.network.sendPacket({ type: 'timer_sync', timeRemaining: this.timeRemaining }, true);
          }
          if (
            this.turfRevision !== this.lastBroadcastTurfRevision &&
            nowSec - this.lastTurfBroadcast > 7.5
          ) {
            this.lastTurfBroadcast = nowSec;
            this.lastBroadcastTurfRevision = this.turfRevision;
            this.network.sendPacket(
              {
                type: 'turf_sync',
                turfRle: encodeTurfRle(this.turf.cells),
                turfLen: this.turf.cells.length,
                upperTurfRle:
                  this.turf.upperCells.length > 0 ? encodeTurfRle(this.turf.upperCells) : undefined,
                upperTurfLen: this.turf.upperCells.length > 0 ? this.turf.upperCells.length : undefined,
              },
              true,
            );
          }
        }
        if (this.timeRemaining <= 0) {
          if (this.network.mode !== 'solo') {
            const stats = this.turf.getStats();
            this.network.sendPacket({
              type: 'match_end',
              orangeCells: stats.orangeCells,
              cyanCells: stats.cyanCells,
            });
          }
          this.finishMatch();
          return;
        }
      }
    }

    // 1. Update Local Player
    const local = this.players.get(this.localPlayerId);
    if (local) {
      this.stepLocalPlayer(local, dt, nowSec);
    }

    // 2. Update CPUs (Host / Solo only, active during battle; peaceful idle in waiting_room)
    if (this.phase === 'playing' && (this.network.isHost || this.network.mode === 'solo')) {
      const allArr = Array.from(this.players.values());
      const hasCpus = allArr.some((p) => p.isCpu);
      if (hasCpus) {
        this.maybeRefreshGeminiCpuTactics(allArr);
      }
      for (const p of allArr) {
        if (!p.isCpu) continue;
        this.stepCpuPlayer(p, allArr, dt);
      }
    }

    // 2b. Subtle dead-reckoning for remote online players between 15Hz sync packets
    if (this.network.mode !== 'solo') {
      const halfW = this.currentStage.width * 0.5 - 0.5;
      const halfD = this.currentStage.depth * 0.5 - 0.5;
      for (const p of this.players.values()) {
        if (!p.alive || p.id === this.localPlayerId) continue;
        if (p.isCpu && this.network.isHost) continue;
        if (Math.abs(p.vx) > 0.1 || Math.abs(p.vz) > 0.1) {
          p.x = THREE.MathUtils.clamp(p.x + p.vx * dt * 0.45, -halfW, halfW);
          p.z = THREE.MathUtils.clamp(p.z + p.vz * dt * 0.45, -halfD, halfD);
        }
      }
    }

    // 3. Step Projectiles, Bombs & Particles
    this.stepProjectiles(dt);
    this.stepBombs(dt);
    this.stepParticles(dt);

    // 4. Sync Character Visual Rigs
    this.updateCharacterRigs(dt, nowSec);

    // 5. Flush turf canvas updates (coalesced to reduce dynamic GPU texture upload stalls)
    if (this.turfDirty || this.upperTurfDirty) {
      const profile = getGraphicsProfile(this.controls, this.isSoftwareGl);
      const minUploadIntervalMs = profile.simpleRendering ? 85 : 55;
      if (nowMs - this.lastTurfUploadMs >= minUploadIntervalMs) {
        this.lastTurfUploadMs = nowMs;
        if (this.turfDirty) {
          this.campus.turfTexture.needsUpdate = true;
          this.turfDirty = false;
        }
        if (this.upperTurfDirty && this.campus.upperTurfTexture) {
          this.campus.upperTurfTexture.needsUpdate = true;
          this.upperTurfDirty = false;
        }
      }
    }

    // 6. Camera follow & local-only ceiling see-through
    this.updateCamera(dt);
    this.updateLocalCeilingVisibility(dt);

    // 7. Network state & coalesced paint sync (~15Hz normal / ~10.5Hz simple, batched & backpressure-guarded)
    if (this.network.mode !== 'solo') {
      if (this.pendingPaintEvents.length > 0 && nowSec - this.lastPaintFlush >= 0.085) {
        this.lastPaintFlush = nowSec;
        const splats = this.pendingPaintEvents.splice(0, 24);
        this.network.sendPacket({ type: 'paint_batch', splats }, false);
      }

      const syncInterval = this.controls.simpleRendering ? 0.095 : 0.065;
      if (nowSec - this.lastNetSync >= syncInterval) {
        if (this.network.isHost) {
          this.lastNetSync = nowSec;
          const states: CompactPlayerTuple[] = [];
          if (local) states.push(packPlayerTuple(local));
          if (this.phase === 'playing') {
            for (const p of this.players.values()) {
              if (p.isCpu) states.push(packPlayerTuple(p));
            }
          }
          if (states.length > 0) {
            this.network.sendPacket({ type: 'players_batch', states }, true);
          }
        } else if (local) {
          const rx = roundNetFloat(local.x);
          const ry = roundNetFloat(local.y);
          const rz = roundNetFloat(local.z);
          const ryaw = roundNetFloat(local.yaw);
          const sig = `${rx}|${ry}|${rz}|${ryaw}|${local.submerging ? 1 : 0}|${local.shooting ? 1 : 0}|${local.alive ? 1 : 0}|${local.weapon}`;
          const changed = sig !== this.lastLocalNetSignature;
          if (changed || nowSec - this.lastNetSync >= 0.35) {
            this.lastNetSync = nowSec;
            this.lastLocalNetSignature = sig;
            this.network.sendPacket(
              {
                type: 'player_state',
                id: local.id,
                x: rx,
                y: ry,
                z: rz,
                vx: roundNetFloat(local.vx),
                vy: roundNetFloat(local.vy),
                vz: roundNetFloat(local.vz),
                yaw: ryaw,
                pitch: roundNetFloat(local.pitch),
                hp: Math.round(local.hp),
                ink: Math.round(local.ink),
                weapon: local.weapon,
                specialActive: local.specialActiveTimer > 0,
                submerging: local.submerging,
                shooting: local.shooting,
                alive: local.alive,
                splats: local.splats,
                paintedCells: local.paintedCells,
              },
              true,
            );
          }
        }
      }
    }

    // 8. Record replay timeline frame (~20Hz)
    if (this.phase === 'playing' && this.replayRecorder.isRecording()) {
      const stats = this.turf.getStats();
      this.replayRecorder.maybeRecordFrame(
        this.matchElapsed,
        this.timeRemaining,
        stats.orangePct,
        stats.cyanPct,
        this.players.values(),
      );
    }

    // 9. Throttled HUD emission (<= 10Hz)
    if (nowSec - this.lastHudEmit > 0.1) {
      this.lastHudEmit = nowSec;
      this.emitHudNow();
    }
  }

  private stepLocalPlayer(local: PlayerState, dt: number, _nowSec: number): void {
    if (this.keysHeld.has('ArrowLeft')) this.cameraYaw += 2.2 * dt;
    if (this.keysHeld.has('ArrowRight')) this.cameraYaw -= 2.2 * dt;

    let forward = 0;
    let strafe = 0;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) forward += 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) forward -= 1;
    if (this.keysHeld.has('KeyA')) strafe -= 1;
    if (this.keysHeld.has('KeyD')) strafe += 1;

    forward -= this.joyVec.y;
    strafe += this.joyVec.x;

    const sinY = Math.sin(this.cameraYaw);
    const cosY = Math.cos(this.cameraYaw);
    const wishX = -sinY * forward + cosY * strafe;
    const wishZ = -cosY * forward - sinY * strafe;

    const canUseWeapon = this.phase === 'playing' || canFireInWaitingRoom(local.x);
    const shootHeld =
      canUseWeapon &&
      (isControlActionHeld(
        this.controls.shoot,
        this.controls.shootAlt,
        this.keysHeld,
        this.mouseLeftHeld,
        this.mouseRightHeld,
      ) ||
        this.touchShootHeld);
    const submergeHeld =
      isControlActionHeld(
        this.controls.submerge,
        this.controls.submergeAlt,
        this.keysHeld,
        this.mouseLeftHeld,
        this.mouseRightHeld,
      ) || this.touchSubmergeHeld;

    const wantsJump = this.jumpQueued;
    this.jumpQueued = false;

    const wantsBomb = canUseWeapon && this.bombQueued;
    this.bombQueued = false;

    const wantsSpecial = canUseWeapon && this.specialQueued;
    this.specialQueued = false;

    local.yaw = this.cameraYaw;
    local.pitch = this.cameraPitch;

    const floorTeam = this.turf.getCellTeamAt(local.x, local.z, local.y);
    const res = stepPlayerState(
      local,
      { moveX: wishX, moveZ: wishZ, submergeHeld, shootHeld, jumpJustPressed: wantsJump },
      floorTeam,
      dt,
      this.currentStage,
    );

    if (this.phase === 'waiting_room') {
      local.hp = local.maxHp;
      local.ink = Math.min(local.maxInk, local.ink + 35 * dt);
    }

    if (res.jumped) {
      soundEngine.playJump();
      this.spawnBurst(local.x, local.y + 0.1, local.z, local.team, 6);
    }

    if (local.submerging !== this.prevSubmerging) {
      this.prevSubmerging = local.submerging;
      if (local.alive) soundEngine.playSubmerge(local.submerging);
    }

    if (res.diedFromInk) {
      soundEngine.playKo();
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.55);
      this.spawnBurst(local.x, local.y + 0.8, local.z, local.team === 'orange' ? 'cyan' : 'orange', 18);
    }

    // Special Activation (R / Q)
    if (wantsSpecial && local.alive && local.specialCharge >= 100 && local.specialActiveTimer <= 0) {
      local.specialCharge = 0;
      local.specialActiveTimer = 5.0;
      local.ink = local.maxInk;
      soundEngine.playSpecial();
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.25);
      this.spawnBurst(local.x, local.y + 1.4, local.z, local.team, 22);
      if (this.network.mode !== 'solo') {
        this.network.sendPacket({ type: 'special_event', id: local.id, team: local.team });
      }
    }

    // Sub Weapon: Splash Bomb (E)
    if (wantsBomb && local.alive && !local.submerging && local.ink >= BOMB_INK_COST) {
      local.ink = Math.max(0, local.ink - BOMB_INK_COST);
      this.throwBombFromPlayer(local, true);
    }

    // Main Weapon Fire
    const spec = getWeaponSpec(local.weapon);
    const isSpecial = local.specialActiveTimer > 0;
    if (isSpecial) local.ink = local.maxInk;
    const effectiveCost = isSpecial ? 0 : spec.inkCost;
    const effectiveCooldown = isSpecial ? Math.min(0.08, spec.cooldownSec * 0.6) : spec.cooldownSec;

    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    local.shooting = canUseWeapon && shootHeld && !local.submerging && local.alive && local.ink >= effectiveCost;

    if (local.shooting && this.fireCooldown <= 0) {
      this.fireCooldown = effectiveCooldown;
      local.ink = Math.max(0, local.ink - effectiveCost);
      this.fireFromPlayer(local, true);
    }

    // Roller continuous ground trail painting while moving + shooting (1F & 2F)
    this.rollerTrailTimer = Math.max(0, this.rollerTrailTimer - dt);
    const localSupportY = getSupportHeightAt(local.x, local.z, local.y, this.currentStage.obstacles);
    if (
      canUseWeapon &&
      local.shooting &&
      spec.rollerTrailRadius &&
      Math.abs(local.y - localSupportY) <= 0.45 &&
      Math.hypot(local.vx, local.vz) > 1.0 &&
      this.rollerTrailTimer <= 0 &&
      local.ink >= 0.9
    ) {
      this.rollerTrailTimer = 0.075;
      local.ink = Math.max(0, local.ink - 0.85);
      const aheadX = THREE.MathUtils.clamp(
        local.x - sinY * 1.15,
        -this.currentStage.width * 0.5 + 0.3,
        this.currentStage.width * 0.5 - 0.3,
      );
      const aheadZ = THREE.MathUtils.clamp(
        local.z - cosY * 1.15,
        -this.currentStage.depth * 0.5 + 0.3,
        this.currentStage.depth * 0.5 - 0.3,
      );
      const cells = this.applySplat(aheadX, aheadZ, spec.rollerTrailRadius, local.team, local.y);
      local.paintedCells += cells;
      if (local.specialActiveTimer <= 0) {
        local.specialCharge = Math.min(100, local.specialCharge + cells * 0.35);
      }
      this.queueNetworkPaint(aheadX, local.y, aheadZ, spec.rollerTrailRadius, local.team);
    }
  }

  private maybeRefreshGeminiCpuTactics(allPlayers: PlayerState[]): void {
    if (this.geminiRequestInFlight) return;
    const now = performance.now();
    if (this.lastGeminiTacticMs !== 0 && now - this.lastGeminiTacticMs < 8500) {
      return;
    }
    const cpus = allPlayers.filter((p) => p.isCpu);
    if (cpus.length === 0) return;

    this.lastGeminiTacticMs = now;
    this.geminiRequestInFlight = true;
    const stats = this.turf.getStats();
    const humans = allPlayers.filter((p) => !p.isCpu);

    fetch('/api/cpu-tactics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        stageId: this.currentStage.id,
        stageName: this.currentStage.name,
        stageWidth: this.currentStage.width,
        stageDepth: this.currentStage.depth,
        cpuLevel: this.cpuLevel,
        timeRemaining: this.timeRemaining,
        orangePct: stats.orangePct,
        cyanPct: stats.cyanPct,
        cpus: cpus.map((c) => ({
          id: c.id,
          name: c.name,
          team: c.team,
          weapon: c.weapon,
          persona: c.cpuPersona,
          x: c.x,
          y: c.y,
          z: c.z,
          hp: c.hp,
          ink: c.ink,
          alive: c.alive,
        })),
        humans: humans.map((h) => ({
          name: h.name,
          team: h.team,
          weapon: h.weapon,
          x: h.x,
          y: h.y,
          z: h.z,
          alive: h.alive,
        })),
      }),
    })
      .then(async (res) => {
        const rawText = await res.text();
        let data: { orders?: CpuAiOrder[]; error?: string } | null = null;
        try {
          data = JSON.parse(rawText) as { orders?: CpuAiOrder[]; error?: string };
        } catch {
          data = null;
        }
        if (!res.ok) {
          throw new Error(data?.error || `Gemini CPU error (${res.status})`);
        }
        if (!data) {
          throw new Error('Gemini CPU API returned invalid JSON');
        }
        if (this.disposed) return;
        if (this.lastGeminiErrorReported !== null) {
          this.lastGeminiErrorReported = null;
          this.onAiError?.(null);
        }
        if (Array.isArray(data.orders)) {
          for (const order of data.orders) {
            const target = this.players.get(order.id);
            if (target && target.isCpu) {
              target.aiOrder = order;
              target.aiLastUpdatedAt = performance.now();
            }
          }
        }
      })
      .catch((err: unknown) => {
        if (this.disposed) return;
        const msg = err instanceof Error ? err.message : 'Gemini CPU 通信に失敗しました';
        if (this.lastGeminiErrorReported !== msg) {
          this.lastGeminiErrorReported = msg;
          this.onAiError?.(msg);
        }
      })
      .finally(() => {
        this.geminiRequestInFlight = false;
      });
  }

  private stepCpuPlayer(cpu: PlayerState, allPlayers: PlayerState[], dt: number): void {
    const decision = decideCpuAction(
      cpu,
      allPlayers,
      this.turf,
      this.currentStage,
      this.matchElapsed,
      this.cpuLevel,
      dt,
    );
    cpu.yaw = decision.yaw;
    cpu.pitch = decision.pitch;

    const floorTeam = this.turf.getCellTeamAt(cpu.x, cpu.z, cpu.y);
    stepPlayerState(
      cpu,
      {
        moveX: decision.moveX,
        moveZ: decision.moveZ,
        submergeHeld: decision.submerge,
        shootHeld: decision.shoot,
        jumpJustPressed: decision.jump,
      },
      floorTeam,
      dt,
      this.currentStage,
    );

    const spec = getWeaponSpec(cpu.weapon);
    const levelSpec = CPU_LEVEL_SPECS[this.cpuLevel] ?? CPU_LEVEL_SPECS.normal;
    const cd = Math.max(0, (this.cpuFireCooldowns.get(cpu.id) ?? 0) - dt);
    this.cpuFireCooldowns.set(cpu.id, cd);
    cpu.shooting = decision.shoot && !cpu.submerging && cpu.alive && cpu.ink >= spec.inkCost;
    if (cpu.shooting && cd <= 0) {
      this.cpuFireCooldowns.set(cpu.id, spec.cooldownSec * levelSpec.cooldownMult);
      cpu.ink = Math.max(0, cpu.ink - spec.inkCost);
      this.fireFromPlayer(cpu, this.network.mode !== 'solo');
    }

    // Roller trail for CPU marker_roller (1F & 2F)
    const cpuSupportY = getSupportHeightAt(cpu.x, cpu.z, cpu.y, this.currentStage.obstacles);
    if (
      cpu.shooting &&
      spec.rollerTrailRadius &&
      Math.abs(cpu.y - cpuSupportY) <= 0.45 &&
      Math.hypot(cpu.vx, cpu.vz) > 1.2
    ) {
      const aheadX = THREE.MathUtils.clamp(
        cpu.x - Math.sin(cpu.yaw) * 1.0,
        -this.currentStage.width * 0.5 + 0.3,
        this.currentStage.width * 0.5 - 0.3,
      );
      const aheadZ = THREE.MathUtils.clamp(
        cpu.z - Math.cos(cpu.yaw) * 1.0,
        -this.currentStage.depth * 0.5 + 0.3,
        this.currentStage.depth * 0.5 - 0.3,
      );
      const cells = this.applySplat(aheadX, aheadZ, spec.rollerTrailRadius * 0.78, cpu.team, cpu.y);
      cpu.paintedCells += cells;
    }
  }

  private fireFromPlayer(player: PlayerState, broadcastNet: boolean): void {
    const spec = getWeaponSpec(player.weapon);
    const isSpecial = player.specialActiveTimer > 0;
    const sinY = Math.sin(player.yaw);
    const cosY = Math.cos(player.yaw);

    const count = isSpecial ? Math.max(spec.pellets, 3) : spec.pellets;
    const sx = player.x - sinY * 0.65 + cosY * 0.25;
    const sy = player.y + 1.08;
    const sz = player.z - cosY * 0.65 - sinY * 0.25;

    const batchedShots: CompactShootTuple[] = [];
    const teamCode: 0 | 1 = player.team === 'orange' ? 0 : 1;

    for (let i = 0; i < count; i++) {
      const spreadFactor = isSpecial ? Math.max(spec.spread, 0.24) : spec.spread;
      const fanOffset =
        count > 1 ? ((i / (count - 1)) - 0.5) * spreadFactor * 1.6 : (Math.random() - 0.5) * spreadFactor;
      const jitter = (Math.random() - 0.5) * spreadFactor * 0.45;
      const spreadX = fanOffset + jitter;
      const spreadY = (Math.random() - 0.5) * 0.05;

      const dirX = -sinY + spreadX * cosY;
      const dirZ = -cosY - spreadX * sinY;
      const spd = spec.speed * (isSpecial ? 1.15 : 1);
      const vy = 3.6 + player.pitch * 12.0 + spreadY * 4 + (player.weapon === 'glue_slosher' ? 3.8 : 0);
      const vx = dirX * spd;
      const vz = dirZ * spd;
      const pRad = isSpecial ? spec.paintRadius * 1.25 : spec.paintRadius;
      const dmg = isSpecial ? spec.damage * 1.15 : spec.damage;

      this.spawnProjectile(
        player.id,
        player.team,
        sx,
        sy,
        sz,
        vx,
        vy,
        vz,
        pRad,
        dmg,
        spec.gravity,
        spec.lifeSec,
      );

      if (broadcastNet && this.network.mode !== 'solo') {
        batchedShots.push([
          player.id,
          teamCode,
          roundNetFloat(sx),
          roundNetFloat(sy),
          roundNetFloat(sz),
          roundNetFloat(vx),
          roundNetFloat(vy),
          roundNetFloat(vz),
          roundNetFloat(pRad),
          Math.round(dmg),
          roundNetFloat(spec.gravity),
          roundNetFloat(spec.lifeSec),
        ]);
      }
    }

    if (batchedShots.length > 0 && this.network.mode !== 'solo') {
      this.network.sendPacket({ type: 'shoot_batch', shots: batchedShots }, true);
    }

    if (player.id === this.localPlayerId) {
      soundEngine.playShot();
    }
  }

  private throwBombFromPlayer(player: PlayerState, broadcastNet: boolean): void {
    const sinY = Math.sin(player.yaw);
    const cosY = Math.cos(player.yaw);
    const sx = player.x - sinY * 0.7;
    const sy = player.y + 1.35;
    const sz = player.z - cosY * 0.7;
    const throwSpeed = 16.5;
    const vx = -sinY * throwSpeed;
    const vy = 8.2 + player.pitch * 9.0;
    const vz = -cosY * throwSpeed;

    this.spawnBomb(player.id, player.team, sx, sy, sz, vx, vy, vz);
    soundEngine.playBombThrow();

    if (broadcastNet && this.network.mode !== 'solo') {
      this.network.sendPacket({
        type: 'bomb_event',
        ownerId: player.id,
        team: player.team,
        x: sx,
        y: sy,
        z: sz,
        vx,
        vy,
        vz,
      });
    }
  }

  private spawnProjectile(
    ownerId: string,
    team: TeamId,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    paintRadius = 1.55,
    damage = 24,
    gravity = 13.5,
    life = 1.25,
  ): void {
    const slot = this.projectiles.find((p) => !p.active) ?? this.projectiles[0];
    slot.id = this.nextProjId++;
    slot.ownerId = ownerId;
    slot.team = team;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.gravity = gravity;
    slot.paintRadius = paintRadius;
    slot.damage = damage;
    slot.life = life;
    slot.dripDist = 0;
    slot.active = true;
    if (this.phase === 'playing' && this.replayRecorder.isRecording()) {
      this.replayRecorder.recordShot(
        this.matchElapsed,
        ownerId,
        team,
        x,
        y,
        z,
        vx,
        vy,
        vz,
        paintRadius,
        damage,
        gravity,
        life,
      );
    }
  }

  private spawnBomb(
    ownerId: string,
    team: TeamId,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
  ): void {
    const slot = this.bombs.find((b) => !b.active) ?? this.bombs[0];
    slot.id = this.nextBombId++;
    slot.ownerId = ownerId;
    slot.team = team;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.fuse = 1.05;
    slot.active = true;
    if (this.phase === 'playing' && this.replayRecorder.isRecording()) {
      this.replayRecorder.recordBomb(this.matchElapsed, ownerId, team, x, y, z, vx, vy, vz);
    }
  }

  private stepProjectiles(dt: number): void {
    const halfW = this.currentStage.width * 0.5;
    const halfD = this.currentStage.depth * 0.5;
    let activeCount = 0;

    for (let i = 0; i < MAX_PROJECTILES; i++) {
      const p = this.projectiles[i];
      if (!p.active) continue;

      p.life -= dt;
      p.vy -= p.gravity * dt;
      const stepDx = p.vx * dt;
      const stepDz = p.vz * dt;
      p.x += stepDx;
      p.y += p.vy * dt;
      p.z += stepDz;
      p.dripDist += Math.hypot(stepDx, stepDz);

      const isReplay = this.phase === 'replay';
      if (
        !isReplay &&
        p.dripDist >= 3.4 &&
        Math.abs(p.x) <= halfW &&
        Math.abs(p.z) <= halfD &&
        p.y >= 0.2
      ) {
        p.dripDist -= 3.4;
        const dripSupportY = getSupportHeightAt(p.x, p.z, p.y, this.currentStage.obstacles);
        if (p.y - dripSupportY <= 3.6) {
          const dripX = THREE.MathUtils.clamp(p.x, -halfW + 0.25, halfW - 0.25);
          const dripZ = THREE.MathUtils.clamp(p.z, -halfD + 0.25, halfD - 0.25);
          const dripCells = this.applySplat(dripX, dripZ, p.paintRadius * 0.42, p.team, dripSupportY);
          const owner = this.players.get(p.ownerId);
          if (owner && dripCells > 0) {
            owner.paintedCells += dripCells;
            if (owner.specialActiveTimer <= 0) {
              owner.specialCharge = Math.min(100, owner.specialCharge + dripCells * 0.3);
            }
          }
        }
      }

      const allowDamage = !isReplay && canDamagePlayersInPhase(this.phase);
      let hitSomething = false;
      for (const target of this.players.values()) {
        if (!target.alive || target.team === p.team || target.invulnTimer > 0) continue;
        if (target.id === p.ownerId) continue;
        const targetHeight = target.submerging ? 0.65 : 1.65;
        const dx = p.x - target.x;
        const dz = p.z - target.z;
        if (
          dx * dx + dz * dz < 0.9 * 0.9 &&
          p.y >= target.y - 0.15 &&
          p.y <= target.y + targetHeight
        ) {
          hitSomething = true;
          if (!isReplay) {
            this.spawnBurst(p.x, p.y, p.z, p.team, 6);
          }
          if (!allowDamage) {
            break;
          }
          if (p.ownerId === this.localPlayerId) {
            soundEngine.playHit();
          }
          if (
            target.id === this.localPlayerId ||
            (target.isCpu && (this.network.isHost || this.network.mode === 'solo'))
          ) {
            this.damagePlayer(target, p.damage, p.ownerId);
          } else if (p.ownerId === this.localPlayerId && this.network.mode !== 'solo') {
            this.network.sendPacket({
              type: 'damage_event',
              targetId: target.id,
              attackerId: p.ownerId,
              amount: p.damage,
            });
          }
          break;
        }
      }

      const blockCheck = isPointBlockedByObstacle(p.x, p.y, p.z, this.currentStage.obstacles);
      if (
        !hitSomething &&
        (p.y <= 0.1 ||
          Math.abs(p.x) > halfW ||
          Math.abs(p.z) > halfD ||
          blockCheck.blocked)
      ) {
        hitSomething = true;
        if (!isReplay) {
          const clampedX = THREE.MathUtils.clamp(p.x, -halfW + 0.2, halfW - 0.2);
          const clampedZ = THREE.MathUtils.clamp(p.z, -halfD + 0.2, halfD - 0.2);
          let splatY = p.y <= 0.1 ? 0 : p.y;
          if (
            blockCheck.hitObstacle?.kind === 'upper_floor' &&
            p.y >= blockCheck.hitObstacle.height - 0.65
          ) {
            splatY = blockCheck.hitObstacle.height;
          }
          const cells = this.applySplat(clampedX, clampedZ, p.paintRadius, p.team, splatY);
          const owner = this.players.get(p.ownerId);
          if (owner) {
            owner.paintedCells += cells;
            if (owner.specialActiveTimer <= 0) {
              owner.specialCharge = Math.min(100, owner.specialCharge + cells * 0.35);
            }
          }
          this.spawnBurst(clampedX, Math.max(0.2, p.y), clampedZ, p.team, 5);
          if (p.ownerId === this.localPlayerId) {
            soundEngine.playSplatLand();
            this.queueNetworkPaint(clampedX, splatY, clampedZ, p.paintRadius, p.team);
          }
        }
      }

      if (hitSomething || p.life <= 0) {
        p.active = false;
      } else {
        _vec3A.set(p.x, p.y, p.z);
        _scale.set(1, 0.9, 1);
        _mat4.compose(_vec3A, _quat.identity(), _scale);
        this.projInstanced.setMatrixAt(activeCount, _mat4);
        this.projInstanced.setColorAt(activeCount, _color.setHex(TEAM_COLORS[p.team].num));
        activeCount++;
      }
    }

    if (activeCount > 0 || this.projInstanced.count !== 0) {
      this.projInstanced.count = activeCount;
      if (activeCount > 0) {
        this.projInstanced.instanceMatrix.needsUpdate = true;
        if (this.projInstanced.instanceColor) this.projInstanced.instanceColor.needsUpdate = true;
      }
    }
  }

  private stepBombs(dt: number): void {
    const halfW = this.currentStage.width * 0.5;
    const halfD = this.currentStage.depth * 0.5;
    let activeCount = 0;

    for (let i = 0; i < MAX_BOMBS; i++) {
      const b = this.bombs[i];
      if (!b.active) continue;

      b.fuse -= dt;
      b.vy -= 21 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;

      const bombSurfY = getSupportHeightAt(b.x, b.z, b.y, this.currentStage.obstacles);
      if (b.y <= bombSurfY + 0.25) {
        b.y = bombSurfY + 0.25;
        b.vx *= 0.45;
        b.vz *= 0.45;
        b.vy = Math.abs(b.vy) * 0.25;
      }

      b.x = THREE.MathUtils.clamp(b.x, -halfW + 0.4, halfW - 0.4);
      b.z = THREE.MathUtils.clamp(b.z, -halfD + 0.4, halfD - 0.4);

      if (b.fuse <= 0) {
        b.active = false;
        if (this.phase !== 'replay') {
          const cells = this.applySplat(b.x, b.z, 3.9, b.team, b.y);
          const owner = this.players.get(b.ownerId);
          if (owner) {
            owner.paintedCells += cells;
            if (owner.specialActiveTimer <= 0) {
              owner.specialCharge = Math.min(100, owner.specialCharge + cells * 0.4 + 6);
            }
          }
          this.spawnBurst(b.x, b.y + 0.55, b.z, b.team, 24);
          soundEngine.playBombExplode();
          this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.26);

          if (canDamagePlayersInPhase(this.phase)) {
            for (const target of this.players.values()) {
              if (!target.alive || target.team === b.team || target.invulnTimer > 0) continue;
              const dist = Math.hypot(target.x - b.x, target.z - b.z);
              if (dist < 4.2 && Math.abs(target.y - b.y) < 2.6) {
                const dmg = dist < 2.0 ? 85 : 55;
                if (
                  target.id === this.localPlayerId ||
                  (target.isCpu && (this.network.isHost || this.network.mode === 'solo'))
                ) {
                  this.damagePlayer(target, dmg, b.ownerId);
                } else if (b.ownerId === this.localPlayerId && this.network.mode !== 'solo') {
                  this.network.sendPacket({
                    type: 'damage_event',
                    targetId: target.id,
                    attackerId: b.ownerId,
                    amount: dmg,
                  });
                }
              }
            }
          }

          if (b.ownerId === this.localPlayerId) {
            this.queueNetworkPaint(b.x, b.y, b.z, 3.9, b.team);
          }
        }
      } else {
        const pulse = b.fuse < 0.35 ? 1.25 : 1.0;
        _vec3A.set(b.x, b.y, b.z);
        _scale.set(pulse, pulse, pulse);
        _mat4.compose(_vec3A, _quat.identity(), _scale);
        this.bombInstanced.setMatrixAt(activeCount, _mat4);
        this.bombInstanced.setColorAt(activeCount, _color.setHex(TEAM_COLORS[b.team].num));
        activeCount++;
      }
    }

    if (activeCount > 0 || this.bombInstanced.count !== 0) {
      this.bombInstanced.count = activeCount;
      if (activeCount > 0) {
        this.bombInstanced.instanceMatrix.needsUpdate = true;
        if (this.bombInstanced.instanceColor) this.bombInstanced.instanceColor.needsUpdate = true;
      }
    }
  }

  private damagePlayer(target: PlayerState, amount: number, attackerId: string): void {
    if (!canDamagePlayersInPhase(this.phase)) return;
    if (!target.alive || target.invulnTimer > 0) return;
    target.hp = Math.max(0, target.hp - amount);
    target.hitFlashTimer = 0.08;
    if (target.id === this.localPlayerId) {
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.28);
    }

    if (target.hp <= 0) {
      target.alive = false;
      target.respawnTimer = 2.6;
      target.submerging = false;
      target.shooting = false;
      const attacker = this.players.get(attackerId);
      if (attacker) {
        attacker.splats += 1;
        if (attacker.specialActiveTimer <= 0) {
          attacker.specialCharge = Math.min(100, attacker.specialCharge + 18);
        }
        this.applySplat(target.x, target.z, 2.7, attacker.team, target.y);
        this.killFeed.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          attackerName: attacker.name,
          attackerTeam: attacker.team,
          victimName: target.name,
          victimTeam: target.team,
          weaponName: getWeaponSpec(attacker.weapon).name,
          createdAt: Date.now(),
        });
        if (this.killFeed.length > 4) this.killFeed.shift();

        this.queueNetworkPaint(target.x, target.y, target.z, 2.7, attacker.team);
      }
      this.hitstopTimer = 0.045;
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.55);
      this.spawnBurst(target.x, target.y + 1.0, target.z, attacker?.team ?? 'orange', 22);
      soundEngine.playKo();
    }
  }

  private spawnBurst(x: number, y: number, z: number, team: TeamId, count: number): void {
    if (this.phase === 'playing' && this.replayRecorder.isRecording()) {
      this.replayRecorder.recordBurst(this.matchElapsed, x, y, z, team, count);
    }
    const simple = this.controls.simpleRendering || this.isSoftwareGl;
    const actualCount = simple ? Math.max(2, Math.ceil(count * 0.5)) : count;
    for (let k = 0; k < actualCount; k++) {
      const pt = this.particles[this.partCursor];
      this.partCursor = (this.partCursor + 1) % MAX_PARTICLES;
      const angle = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 6.5;
      pt.active = true;
      pt.x = x;
      pt.y = y;
      pt.z = z;
      pt.vx = Math.cos(angle) * spd;
      pt.vy = 2.5 + Math.random() * 5.2;
      pt.vz = Math.sin(angle) * spd;
      pt.life = 0.28 + Math.random() * 0.22;
      pt.maxLife = pt.life;
      pt.scale = 0.7 + Math.random() * 0.85;
      pt.team = team;
    }
  }

  private stepParticles(dt: number): void {
    let activeCount = 0;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const pt = this.particles[i];
      if (!pt.active) continue;
      pt.life -= dt;
      pt.vy -= 14 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z += pt.vz * dt;
      if (pt.life <= 0 || pt.y < 0) {
        pt.active = false;
      } else {
        const s = pt.scale * (pt.life / pt.maxLife);
        _vec3A.set(pt.x, pt.y, pt.z);
        _scale.set(s, s, s);
        _mat4.compose(_vec3A, _quat.identity(), _scale);
        this.partInstanced.setMatrixAt(activeCount, _mat4);
        this.partInstanced.setColorAt(activeCount, _color.setHex(TEAM_COLORS[pt.team].num));
        activeCount++;
      }
    }

    if (activeCount > 0 || this.partInstanced.count !== 0) {
      this.partInstanced.count = activeCount;
      if (activeCount > 0) {
        this.partInstanced.instanceMatrix.needsUpdate = true;
        if (this.partInstanced.instanceColor) this.partInstanced.instanceColor.needsUpdate = true;
      }
    }
  }

  private applySplat(
    worldX: number,
    worldZ: number,
    radius: number,
    team: TeamId,
    worldY = 0,
  ): number {
    if (this.phase === 'waiting_room' && worldX < WAITING_CLASSROOM_PRACTICE_X) {
      return 0;
    }
    const useUpper =
      this.turf.isUpperLayerHeight(worldY) &&
      this.turf.hasUpperPaintableAt(worldX, worldZ) &&
      Boolean(this.campus.upperTurfCanvas);
    const layer: 0 | 1 = useUpper ? 1 : 0;
    const claimed = this.turf.paintCircle(worldX, worldZ, radius, team, layer);
    const targetCanvas = useUpper ? this.campus.upperTurfCanvas! : this.campus.turfCanvas;
    const ctx = targetCanvas.getContext('2d')!;
    const cx = ((worldX + this.turf.halfW) / this.turf.width) * targetCanvas.width;
    const cy = ((worldZ + this.turf.halfD) / this.turf.depth) * targetCanvas.height;
    const pxRadius = (radius / this.turf.width) * targetCanvas.width;

    ctx.fillStyle = TEAM_COLORS[team].hex;
    ctx.beginPath();
    ctx.arc(cx, cy, pxRadius, 0, Math.PI * 2);
    ctx.fill();

    for (let d = 0; d < 4; d++) {
      const a = (d / 4) * Math.PI * 2 + worldX * 1.7 + worldZ * 0.9;
      const dist = pxRadius * (0.68 + ((d * 31) % 10) * 0.035);
      const r = pxRadius * (0.24 + (d % 3) * 0.07);
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist, r, 0, Math.PI * 2);
      ctx.fill();
    }

    if (this.phase === 'playing' && this.replayRecorder.isRecording()) {
      this.replayRecorder.recordSplat(this.matchElapsed, worldX, worldY, worldZ, radius, team);
    }

    if (claimed > 0) {
      this.turfRevision++;
    }
    if (useUpper) {
      this.upperTurfDirty = true;
    } else {
      this.turfDirty = true;
    }
    return claimed;
  }

  private redrawTurfCanvasFromGrid(): void {
    const drawBuffer = (
      canvas: HTMLCanvasElement,
      texture: THREE.CanvasTexture,
      buf: Uint8Array,
    ) => {
      const ctx = canvas.getContext('2d')!;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const cellW = w / this.turf.cols;
      const cellH = h / this.turf.rows;
      const dotR = Math.max(cellW, cellH) * 0.78;

      for (const teamVal of [1, 2] as const) {
        ctx.fillStyle = teamVal === 1 ? TEAM_COLORS.orange.hex : TEAM_COLORS.cyan.hex;
        ctx.beginPath();
        let hasAny = false;
        for (let r = 0; r < this.turf.rows; r++) {
          const cy = (r + 0.5) * cellH;
          const rowOffset = r * this.turf.cols;
          for (let c = 0; c < this.turf.cols; c++) {
            if (buf[rowOffset + c] === teamVal) {
              const cx = (c + 0.5) * cellW;
              ctx.moveTo(cx + dotR, cy);
              ctx.arc(cx, cy, dotR, 0, Math.PI * 2);
              hasAny = true;
            }
          }
        }
        if (hasAny) {
          ctx.fill();
        }
      }
      texture.needsUpdate = true;
    };

    drawBuffer(this.campus.turfCanvas, this.campus.turfTexture, this.turf.cells);
    this.turfDirty = false;
    if (this.campus.upperTurfCanvas && this.campus.upperTurfTexture && this.turf.upperCells.length > 0) {
      drawBuffer(this.campus.upperTurfCanvas, this.campus.upperTurfTexture, this.turf.upperCells);
      this.upperTurfDirty = false;
    }
  }

  private updateCharacterRigs(dt: number, nowSec: number): void {
    const disableAnimation = Boolean(this.controls.disablePlayerAnimation);
    for (const p of this.players.values()) {
      const rig = this.rigs.get(p.id);
      if (!rig) continue;

      rig.root.visible = p.alive;
      if (!p.alive) continue;

      if (disableAnimation) {
        rig.root.position.set(p.x, p.y, p.z);
      } else {
        const lerpK = 1 - Math.exp(-22 * dt);
        rig.root.position.x += (p.x - rig.root.position.x) * lerpK;
        rig.root.position.y += (p.y - rig.root.position.y) * lerpK;
        rig.root.position.z += (p.z - rig.root.position.z) * lerpK;
      }
      rig.root.rotation.y = p.yaw;

      const onOwnInk = this.turf.getCellTeamAt(p.x, p.z, p.y) === p.team;
      const supportY = getSupportHeightAt(p.x, p.z, p.y, this.currentStage.obstacles);
      const isGrounded = Math.abs(p.y - supportY) <= 0.2 && Math.abs(p.vy) <= 1.5;

      rig.updateAnimation(dt, nowSec, {
        vx: p.vx,
        vy: p.vy,
        vz: p.vz,
        grounded: isGrounded,
        submerging: p.submerging,
        onOwnInk,
        shooting: p.shooting,
        hitFlash: p.hitFlashTimer > 0,
        specialActive: p.specialActiveTimer > 0,
        inkFrac: Math.max(0.05, p.ink / p.maxInk),
        team: p.team,
        disableAnimation,
      });
    }
  }

  private updateLocalCeilingVisibility(dt: number, targetPlayer?: PlayerState | null): void {
    const ceilings = this.campus.upperCeilings;
    if (!ceilings || ceilings.length === 0) return;
    const focus = targetPlayer !== undefined ? targetPlayer : this.players.get(this.localPlayerId);
    const camX = this.camera.position.x;
    const camY = this.camera.position.y;
    const camZ = this.camera.position.z;

    for (const entry of ceilings) {
      const shouldFade =
        Boolean(focus) &&
        shouldFadeCeilingForView(
          camX,
          camY,
          camZ,
          focus!.x,
          focus!.y,
          focus!.z,
          entry.obs,
        );
      const targetOpacity = shouldFade ? 0.16 : 1.0;
      entry.currentOpacity = THREE.MathUtils.damp(entry.currentOpacity, targetOpacity, 14, dt);
      if (Math.abs(entry.currentOpacity - targetOpacity) < 0.005) {
        entry.currentOpacity = targetOpacity;
      }
      const op = entry.currentOpacity;
      const isTransparent = op < 0.99;

      for (const mat of entry.deckMaterials) {
        if (mat.transparent !== isTransparent) {
          mat.transparent = isTransparent;
          mat.depthWrite = !isTransparent;
          mat.needsUpdate = true;
        }
        mat.opacity = op;
      }
      if (entry.inkMat) {
        entry.inkMat.opacity = op;
      }
    }
  }

  private updateCamera(dt: number): void {
    const local = this.players.get(this.localPlayerId);
    if (!local) return;

    const halfW = this.currentStage.width * 0.5;
    const halfD = this.currentStage.depth * 0.5;
    const sinY = Math.sin(this.cameraYaw);
    const cosY = Math.cos(this.cameraYaw);

    const anchorX = local.x;
    const anchorY = local.y + (local.submerging ? 1.0 : 1.75);
    const anchorZ = local.z;

    const dist = 6.6;
    const shoulderOffset = 0.62;
    const camHeight = 2.45 - this.cameraPitch * 3.8;

    let desiredX = anchorX + sinY * dist + cosY * shoulderOffset;
    let desiredY = THREE.MathUtils.clamp(anchorY + camHeight, 1.35, 13.5);
    let desiredZ = anchorZ + cosY * dist - sinY * shoulderOffset;

    desiredX = THREE.MathUtils.clamp(desiredX, -halfW + 0.6, halfW - 0.6);
    desiredZ = THREE.MathUtils.clamp(desiredZ, -halfD + 0.6, halfD - 0.6);

    // Smooth 16-step camera-vs-wall occlusion pull-in so indoor classroom/building walls never block or snap view
    for (let s = 1; s <= 16; s++) {
      const frac = s / 16;
      const sx = anchorX + (desiredX - anchorX) * frac;
      const sy = anchorY + (desiredY - anchorY) * frac;
      const sz = anchorZ + (desiredZ - anchorZ) * frac;
      const check = isPointBlockedByObstacle(sx, sy, sz, this.currentStage.obstacles);
      if (check.blocked && check.hitObstacle && !check.hitObstacle.climbable && check.hitObstacle.height >= 2.2) {
        const safeFrac = Math.max(0.24, (s - 1) / 16);
        desiredX = anchorX + (desiredX - anchorX) * safeFrac;
        desiredY = anchorY + (desiredY - anchorY) * safeFrac;
        desiredZ = anchorZ + (desiredZ - anchorZ) * safeFrac;
        break;
      }
    }

    const k = 1 - Math.exp(-16 * dt);
    _vec3A.set(desiredX, desiredY, desiredZ);
    this.camPosCurrent.lerp(_vec3A, k);

    const lookAhead = 7.4 * Math.cos(Math.min(0, this.cameraPitch) * 0.68);
    _vec3B.set(
      anchorX - sinY * lookAhead,
      anchorY + this.cameraPitch * 6.2,
      anchorZ - cosY * lookAhead,
    );
    this.camTargetCurrent.lerp(_vec3B, k);

    const shake = this.cameraTrauma * this.cameraTrauma * 0.25;
    _vec3C.set(
      (Math.random() - 0.5) * shake,
      (Math.random() - 0.5) * shake,
      (Math.random() - 0.5) * shake,
    );

    this.camera.position.copy(this.camPosCurrent).add(_vec3C);
    this.camera.lookAt(this.camTargetCurrent);

    const onOwnInk = this.turf.getCellTeamAt(local.x, local.z, local.y) === local.team;
    const targetFov = local.specialActiveTimer > 0 ? 70 : local.submerging && onOwnInk ? 68 : 62;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-8 * dt));
      this.camera.updateProjectionMatrix();
    }
  }

  private finishMatch(): void {
    const stats = this.turf.getStats();
    this.winner = determineWinner(stats);
    const local = this.players.get(this.localPlayerId);
    const didWin = this.winner === (local?.team ?? 'orange');
    soundEngine.playMatchEnd(didWin);

    if (this.replayRecorder.isRecording()) {
      const scoreboard = Array.from(this.players.values())
        .sort((a, b) => b.paintedCells - a.paintedCells || b.splats - a.splats)
        .map((p) => ({
          id: p.id,
          name: p.name,
          team: p.team,
          weapon: p.weapon,
          isCpu: p.isCpu,
          splats: p.splats,
          paintedCells: p.paintedCells,
        }));
      this.lastReplayData = this.replayRecorder.finalize(
        Math.max(0.5, this.matchElapsed),
        this.winner,
        stats.orangePct,
        stats.cyanPct,
        scoreboard,
        this.players.values(),
      );
      this.onReplayReady?.(this.lastReplayData);
    }

    this.setPhase('gameover');
  }

  getLastReplayData(): ReplayData | null {
    return this.lastReplayData;
  }

  enterReplay(data: ReplayData): void {
    this.replayRecorder.cancel();
    this.clearShowcase();
    this.clearEntities();
    applyActiveTeamPalette(data.teamPalette);
    this.loadStageSpec(getStageSpec(data.stageId), false);
    this.localPlayerId = data.localPlayerId;

    const profile = getGraphicsProfile(this.controls, this.isSoftwareGl);
    for (const member of data.roster) {
      const p: PlayerState = {
        id: member.id,
        name: member.name,
        team: member.team,
        weapon: member.weapon,
        isCpu: member.isCpu,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        grounded: true,
        coyoteTimer: 0,
        yaw: 0,
        pitch: 0,
        hp: PLAYER_MAX_HP,
        maxHp: PLAYER_MAX_HP,
        ink: PLAYER_MAX_INK,
        maxInk: PLAYER_MAX_INK,
        specialCharge: 0,
        specialActiveTimer: 0,
        submerging: false,
        shooting: false,
        alive: true,
        respawnTimer: 0,
        invulnTimer: 0,
        hitFlashTimer: 0,
        paintedCells: 0,
        splats: 0,
        joinedAt: 0,
      };
      this.players.set(p.id, p);
      const rig = createCharacterRig(
        p.team,
        p.name,
        p.weapon,
        member.id === data.localPlayerId,
        profile.shadowsEnabled,
        this.shadowTexture,
        profile.simpleRendering,
      );
      this.scene.add(rig.root);
      this.rigs.set(p.id, rig);
    }

    this.replayData = data;
    this.replayTime = -1;
    this.replayPlaying = true;
    this.replaySpeed = 1;
    this.replayCameraMode = 'follow';
    this.replayTargetId =
      data.roster.find((r) => r.id === data.localPlayerId)?.id ?? data.roster[0]?.id ?? '';
    this.replayBgmEnabled = true;

    this.setPhase('replay');
    this.stepReplayTo(0, 0.016, true, false);
    this.syncBgmForPhase('replay');
    this.emitReplaySnapshot();
  }

  exitReplay(): void {
    this.replayPlaying = false;
    this.replayData = null;
    for (const rig of this.rigs.values()) {
      rig.root.visible = true;
    }
    this.setPhase('gameover');
  }

  setReplayPlaying(playing: boolean): void {
    if (!this.replayData) return;
    if (playing && this.replayTime >= this.replayData.durationSec - 0.02) {
      this.seekReplay(0);
    }
    this.replayPlaying = playing;
    this.syncBgmForPhase('replay');
    this.emitReplaySnapshot();
  }

  setReplaySpeed(speed: ReplaySpeed): void {
    this.replaySpeed = speed;
    this.emitReplaySnapshot();
  }

  setReplayCamera(mode: ReplayCameraMode, targetPlayerId?: string): void {
    this.replayCameraMode = mode;
    if (targetPlayerId && this.players.has(targetPlayerId)) {
      this.replayTargetId = targetPlayerId;
    }
    if (this.phase === 'replay' && this.replayData) {
      this.applyReplayPoseAndCamera(this.replayTime, 0.016, true);
      this.emitReplaySnapshot();
    }
  }

  setReplayBgmEnabled(enabled: boolean): void {
    this.replayBgmEnabled = enabled;
    if (this.phase === 'replay') {
      this.syncBgmForPhase('replay');
      this.emitReplaySnapshot();
    }
  }

  seekReplay(timeSec: number): void {
    if (!this.replayData || this.phase !== 'replay') return;
    const clamped = Math.max(0, Math.min(this.replayData.durationSec, timeSec));
    this.stepReplayTo(clamped, 0.016, true, false);
    this.syncBgmForPhase('replay');
    this.emitReplaySnapshot();
  }

  private updateReplayLoop(realDt: number): void {
    if (!this.replayData) return;
    if (this.replayPlaying) {
      const targetTime = Math.min(
        this.replayData.durationSec,
        this.replayTime + realDt * this.replaySpeed,
      );
      this.stepReplayTo(targetTime, realDt * this.replaySpeed, false, true);
      if (this.replayBgmEnabled) {
        const desiredTrack = getReplayBgmTrackAtTime(this.replayData, this.replayTime);
        if (soundEngine.getBgmTrack() !== desiredTrack) {
          soundEngine.setBgmTrack(desiredTrack);
        }
      }
      if (this.replayTime >= this.replayData.durationSec) {
        this.replayPlaying = false;
        this.syncBgmForPhase('replay');
        this.emitReplaySnapshot();
      }
    } else {
      // Gently allow camera orbit even when paused
      this.applyReplayPoseAndCamera(this.replayTime, realDt, false);
    }

    const nowSec = performance.now() / 1000;
    if (nowSec - this.lastReplayUiEmit > 0.08) {
      this.lastReplayUiEmit = nowSec;
      this.emitReplaySnapshot();
    }
  }

  private stepReplayTo(
    targetTime: number,
    simDt: number,
    forceSeekReset: boolean,
    emitAudio: boolean,
  ): void {
    const data = this.replayData;
    if (!data) return;

    const needsReset =
      forceSeekReset ||
      this.replayTime < 0 ||
      targetTime < this.replayTime - 0.0001 ||
      targetTime - this.replayTime > 0.65;

    if (needsReset) {
      this.turf.reset(this.currentStage);
      this.turf.applySnapshot(data.initialCells, data.initialUpperCells);
      for (let i = 0; i < data.splats.length; i++) {
        const s = data.splats[i];
        if (s.t > targetTime) break;
        const useUpper =
          this.turf.isUpperLayerHeight(s.y) &&
          this.turf.hasUpperPaintableAt(s.x, s.z);
        this.turf.paintCircle(s.x, s.z, s.radius, s.team, useUpper ? 1 : 0);
      }
      this.redrawTurfCanvasFromGrid();

      for (const p of this.projectiles) p.active = false;
      for (const b of this.bombs) b.active = false;
      for (const pt of this.particles) pt.active = false;
      this.stepProjectiles(0);
      this.stepBombs(0);
      this.stepParticles(0);

      this.replaySplatCursor = findEventCursorAtTime(data.splats, targetTime);
      this.replayShotCursor = findEventCursorAtTime(data.shots, targetTime);
      this.replayBombCursor = findEventCursorAtTime(data.bombs, targetTime);
      this.replayBurstCursor = findEventCursorAtTime(data.bursts, targetTime);
      this.replayCueCursor = findEventCursorAtTime(data.audioCues, targetTime);
      this.replayTime = targetTime;
    } else {
      const stepDt = Math.max(0, targetTime - this.replayTime);
      while (
        this.replaySplatCursor < data.splats.length &&
        data.splats[this.replaySplatCursor].t <= targetTime
      ) {
        const s = data.splats[this.replaySplatCursor++];
        this.applySplat(s.x, s.z, s.radius, s.team, s.y);
      }
      while (
        this.replayShotCursor < data.shots.length &&
        data.shots[this.replayShotCursor].t <= targetTime
      ) {
        const sh = data.shots[this.replayShotCursor++];
        this.spawnProjectile(
          sh.ownerId,
          sh.team,
          sh.x,
          sh.y,
          sh.z,
          sh.vx,
          sh.vy,
          sh.vz,
          sh.paintRadius,
          sh.damage,
          sh.gravity,
          sh.life,
        );
      }
      while (
        this.replayBombCursor < data.bombs.length &&
        data.bombs[this.replayBombCursor].t <= targetTime
      ) {
        const bm = data.bombs[this.replayBombCursor++];
        this.spawnBomb(bm.ownerId, bm.team, bm.x, bm.y, bm.z, bm.vx, bm.vy, bm.vz);
      }
      while (
        this.replayBurstCursor < data.bursts.length &&
        data.bursts[this.replayBurstCursor].t <= targetTime
      ) {
        const br = data.bursts[this.replayBurstCursor++];
        this.spawnBurst(br.x, br.y, br.z, br.team, br.count);
      }
      while (
        this.replayCueCursor < data.audioCues.length &&
        data.audioCues[this.replayCueCursor].t <= targetTime
      ) {
        const cue = data.audioCues[this.replayCueCursor++];
        if (emitAudio) {
          const localMember = data.roster.find((r) => r.id === data.localPlayerId);
          const didWin = data.winner === (localMember?.team ?? 'orange');
          soundEngine.playReplayCue(cue.kind, didWin);
        }
      }

      if (stepDt > 0) {
        this.stepProjectiles(stepDt);
        this.stepBombs(stepDt);
        this.stepParticles(stepDt);
      }
      this.replayTime = targetTime;

      const nowMs = performance.now();
      if ((this.turfDirty || this.upperTurfDirty) && (this.exportingReplay || nowMs - this.lastTurfUploadMs >= 45)) {
        this.lastTurfUploadMs = nowMs;
        if (this.turfDirty) {
          this.campus.turfTexture.needsUpdate = true;
          this.turfDirty = false;
        }
        if (this.upperTurfDirty && this.campus.upperTurfTexture) {
          this.campus.upperTurfTexture.needsUpdate = true;
          this.upperTurfDirty = false;
        }
      }
    }

    this.applyReplayPoseAndCamera(targetTime, Math.max(0.001, simDt), needsReset);
  }

  private applyReplayPoseAndCamera(
    timeSec: number,
    animDt: number,
    snapImmediate: boolean,
  ): void {
    const data = this.replayData;
    if (!data) return;
    const frame = sampleReplayFrameAt(data.frames, timeSec);
    if (!frame) return;

    this.replayOrangePct = frame.orangePct;
    this.replayCyanPct = frame.cyanPct;
    this.replayTimeRemaining = frame.timeRemaining;

    const framePlayerMap = new Map(frame.players.map((fp) => [fp.id, fp]));
    for (const p of this.players.values()) {
      const fp = framePlayerMap.get(p.id);
      if (!fp) continue;
      p.x = fp.x;
      p.y = fp.y;
      p.z = fp.z;
      p.vx = fp.vx;
      p.vy = fp.vy;
      p.vz = fp.vz;
      p.yaw = fp.yaw;
      p.pitch = fp.pitch;
      p.hp = fp.hp;
      p.ink = fp.ink;
      p.submerging = fp.submerging;
      p.shooting = fp.shooting;
      p.alive = fp.alive;
      p.specialActiveTimer = fp.specialActive ? 0.5 : 0;
    }

    const prevDisableAnim = this.controls.disablePlayerAnimation;
    if (snapImmediate) {
      // Snap rig transforms directly on seek
      for (const p of this.players.values()) {
        const rig = this.rigs.get(p.id);
        if (rig) {
          rig.root.position.set(p.x, p.y, p.z);
          rig.root.rotation.y = p.yaw;
        }
      }
    }
    this.updateCharacterRigs(animDt, timeSec);
    void prevDisableAnim;

    const targetFrame =
      framePlayerMap.get(this.replayTargetId) ?? frame.players[0] ?? null;
    const pose = computeReplayCameraPose(
      this.replayCameraMode,
      targetFrame,
      this.currentStage,
      timeSec,
    );

    for (const [id, rig] of this.rigs.entries()) {
      const p = this.players.get(id);
      const isHiddenTarget = pose.hideTargetRig && id === targetFrame?.id;
      rig.root.visible = Boolean(p?.alive) && !isHiddenTarget;
    }

    if (snapImmediate || this.replayCameraMode === 'pov' || this.exportingReplay) {
      this.camPosCurrent.set(pose.posX, pose.posY, pose.posZ);
      this.camTargetCurrent.set(pose.lookX, pose.lookY, pose.lookZ);
    } else {
      const k = 1 - Math.exp(-14 * Math.min(0.1, animDt));
      _vec3A.set(pose.posX, pose.posY, pose.posZ);
      _vec3B.set(pose.lookX, pose.lookY, pose.lookZ);
      this.camPosCurrent.lerp(_vec3A, k);
      this.camTargetCurrent.lerp(_vec3B, k);
    }

    this.camera.position.copy(this.camPosCurrent);
    this.camera.lookAt(this.camTargetCurrent);
    if (Math.abs(this.camera.fov - pose.fov) > 0.2) {
      this.camera.fov = pose.fov;
      this.camera.updateProjectionMatrix();
    }

    const focusPlayer = targetFrame ? this.players.get(targetFrame.id) ?? null : null;
    this.updateLocalCeilingVisibility(snapImmediate ? 1 : animDt, focusPlayer);
  }

  private getReplaySnapshot(): ReplayPlaybackSnapshot {
    return {
      playing: this.replayPlaying,
      currentTime: Math.max(0, this.replayTime),
      duration: this.replayData?.durationSec ?? 0,
      speed: this.replaySpeed,
      cameraMode: this.replayCameraMode,
      targetPlayerId: this.replayTargetId,
      timeRemaining: this.replayTimeRemaining,
      orangePct: this.replayOrangePct,
      cyanPct: this.replayCyanPct,
      bgmEnabled: this.replayBgmEnabled,
    };
  }

  private emitReplaySnapshot(): void {
    this.onReplayUpdate?.(this.getReplaySnapshot());
  }

  beginExportSession(width: number, height: number): void {
    this.exportingReplay = true;
    this.replayPlaying = false;
    soundEngine.setBgmPaused(true);
    this.savedExportViewport = {
      width: this.container.clientWidth || window.innerWidth,
      height: this.container.clientHeight || window.innerHeight,
      pixelRatio: this.renderer.getPixelRatio(),
    };
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  renderReplayFrameForExport(
    matchTimeSec: number,
    stepDt: number,
    cameraMode: ReplayCameraMode,
    targetPlayerId: string,
    forceReset: boolean,
  ): { canvas: HTMLCanvasElement; snapshot: ReplayPlaybackSnapshot } {
    this.replayCameraMode = cameraMode;
    if (targetPlayerId && this.players.has(targetPlayerId)) {
      this.replayTargetId = targetPlayerId;
    }
    this.stepReplayTo(matchTimeSec, stepDt, forceReset, false);
    if (this.turfDirty) {
      this.campus.turfTexture.needsUpdate = true;
      this.turfDirty = false;
    }
    if (this.upperTurfDirty && this.campus.upperTurfTexture) {
      this.campus.upperTurfTexture.needsUpdate = true;
      this.upperTurfDirty = false;
    }
    this.renderer.render(this.scene, this.camera);
    return {
      canvas: this.renderer.domElement,
      snapshot: this.getReplaySnapshot(),
    };
  }

  endExportSession(restoreTimeSec: number): void {
    if (this.savedExportViewport) {
      const { width, height, pixelRatio } = this.savedExportViewport;
      this.renderer.setPixelRatio(pixelRatio);
      this.renderer.setSize(width, height, true);
      this.camera.aspect = width / Math.max(1, height);
      this.camera.updateProjectionMatrix();
      this.savedExportViewport = null;
    }
    this.exportingReplay = false;
    if (this.phase === 'replay' && this.replayData) {
      this.stepReplayTo(restoreTimeSec, 0.016, true, false);
      this.syncBgmForPhase('replay');
      this.emitReplaySnapshot();
    }
    soundEngine.setBgmPaused(false);
  }

  private emitHudNow(): void {
    const stats = this.turf.getStats();
    const local = this.players.get(this.localPlayerId);
    const floorTeam = local ? this.turf.getCellTeamAt(local.x, local.z, local.y) : null;
    const scoreboard = Array.from(this.players.values())
      .sort((a, b) => b.paintedCells - a.paintedCells || b.splats - a.splats)
      .map((p) => ({
        id: p.id,
        name: p.name,
        team: p.team,
        weapon: p.weapon,
        isCpu: p.isCpu,
        splats: p.splats,
        paintedCells: p.paintedCells,
      }));

    this.onHudUpdate({
      phase: this.phase,
      stageId: this.currentStage.id,
      stageName: this.currentStage.name,
      countdownTimer: this.countdownTimer,
      timeRemaining: this.timeRemaining,
      orangePct: stats.orangePct,
      cyanPct: stats.cyanPct,
      localName: local?.name ?? this.network.localName,
      localHp: local ? Math.round(local.hp) : 100,
      localMaxHp: local?.maxHp ?? 100,
      localInk: local ? Math.round(local.ink) : 100,
      localMaxInk: local?.maxInk ?? 100,
      localSpecial: local ? Math.round(local.specialCharge) : 0,
      localSpecialActive: local ? local.specialActiveTimer > 0 : false,
      localWeapon: local?.weapon ?? 'pen_shooter',
      localSubmerging: local?.submerging ?? false,
      localOnOwnInk: local ? floorTeam === local.team : false,
      localOnEnemyInk: local ? floorTeam !== null && floorTeam !== local.team : false,
      localAlive: local?.alive ?? true,
      localRespawnTimer: local?.respawnTimer ?? 0,
      localTeam: local?.team ?? 'orange',
      teamPalette: getActiveTeamPalette(),
      localSplats: local?.splats ?? 0,
      localPaintedCells: local?.paintedCells ?? 0,
      waitingInPracticeZone:
        this.phase === 'waiting_room' && local ? canFireInWaitingRoom(local.x) : false,
      pointerLocked: this.pointerLocked,
      winner: this.winner,
      killFeed: [...this.killFeed],
      scoreboard,
    });
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);

    const dom = this.renderer.domElement;
    dom.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    dom.removeEventListener('contextmenu', this.onContextMenu);
    dom.removeEventListener('touchstart', this.onTouchStart);
    dom.removeEventListener('touchmove', this.onTouchMove);
    dom.removeEventListener('touchend', this.onTouchEnd);

    this.clearShowcase();
    for (const rig of this.rigs.values()) rig.dispose();
    this.campus.dispose();
    this.envMap?.dispose();
    this.shadowTexture.dispose();
    this.projInstanced.geometry.dispose();
    (this.projInstanced.material as THREE.Material).dispose();
    this.bombInstanced.geometry.dispose();
    (this.bombInstanced.material as THREE.Material).dispose();
    this.partInstanced.geometry.dispose();
    (this.partInstanced.material as THREE.Material).dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
