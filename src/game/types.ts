export type TeamId = 'orange' | 'cyan';

export interface TeamColorStyle {
  hex: string;
  lightHex: string;
  num: number;
  dark: string;
  tintRgba: string;
  label: string;
  shortLabel: string;
}

export interface TeamPalette {
  id: string;
  name: string;
  orange: TeamColorStyle;
  cyan: TeamColorStyle;
}

export type GamePhase =
  | 'title'
  | 'weapon_select'
  | 'waiting_room'
  | 'host_setup'
  | 'playing'
  | 'paused'
  | 'gameover'
  | 'replay';

export type BgmTrackId = 'title' | 'lobby' | 'battle' | 'climax' | 'victory' | 'defeat';

export type ReplaySpeed = 0.5 | 1 | 1.5 | 2;

export type ReplayCameraMode = 'follow' | 'pov' | 'overhead' | 'orbit';

export type ReplaySfxKind =
  | 'shot'
  | 'splat'
  | 'submerge_in'
  | 'submerge_out'
  | 'hit'
  | 'ko'
  | 'jump'
  | 'bomb_throw'
  | 'bomb_explode'
  | 'special'
  | 'nice'
  | 'match_start'
  | 'match_end';

export type LobbyStage = 'weapon_select' | 'waiting_room' | 'host_setup';

export type RoomMode = 'solo' | 'quickplay' | 'private';

export type CpuPersona = 'flanker' | 'defender' | 'skirmisher';

export type CpuLevel = 'easy' | 'normal' | 'hard';

export type CpuTacticMode =
  | 'paint_flank'
  | 'support_ally'
  | 'push_center'
  | 'contest_zone'
  | 'retreat_ink';

export interface CpuAiOrder {
  id: string;
  mode: CpuTacticMode;
  targetX: number;
  targetZ: number;
  prefer2F: boolean;
  reason: string;
}

export type InputBinding = 'MouseLeft' | 'MouseRight' | string;

export interface GraphicsProfile {
  simpleRendering: boolean;
  disablePlayerAnimation: boolean;
  pixelRatioCap: number;
  shadowsEnabled: boolean;
  turfScale: number;
}

export interface ControlSettings {
  shoot: InputBinding;
  shootAlt: InputBinding | null;
  submerge: InputBinding;
  submergeAlt: InputBinding | null;
  jump: InputBinding;
  bomb: InputBinding;
  special: InputBinding;
  nice: InputBinding;
  mouseSensitivity: number;
  simpleRendering: boolean;
  disablePlayerAnimation: boolean;
}

export type StageId =
  | 'chuo_courtyard'
  | 'school_buildings'
  | 'gym_hall'
  | 'campus_grounds'
  | 'mega_campus';

export type WeaponId =
  | 'pen_shooter'
  | 'marker_roller'
  | 'paint_charger'
  | 'glue_slosher'
  | 'stamp_dualies';

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  motif: string;
  tagline: string;
  inkCost: number;
  cooldownSec: number;
  pellets: number;
  spread: number;
  speed: number;
  gravity: number;
  paintRadius: number;
  damage: number;
  lifeSec: number;
  moveSpeedMult: number;
  rollerTrailRadius?: number;
  stats: {
    paint: number; // 1..5
    range: number; // 1..5
    mobility: number; // 1..5
  };
}

export type ObstacleKind =
  | 'desk'
  | 'easel'
  | 'tobibako'
  | 'wall'
  | 'bench'
  | 'pillar'
  | 'blackboard'
  | 'locker'
  | 'goal'
  | 'bleacher'
  | 'cafetable'
  | 'net'
  | 'platform'
  | 'building_wall'
  | 'stairs'
  | 'upper_floor';

export interface ArenaObstacle {
  id: string;
  kind: ObstacleKind;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  baseY?: number;
  slopeDir?: 'px' | 'nx' | 'pz' | 'nz';
  climbable?: boolean;
  zone?: string;
}

export interface StageSpec {
  id: StageId;
  name: string;
  subtitle: string;
  description: string;
  width: number;
  depth: number;
  gridCols: number;
  gridRows: number;
  upperFloorY?: number;
  theme: 'courtyard' | 'indoor' | 'gym' | 'grounds' | 'mega';
  orangeSpawns: Array<{ x: number; z: number; yaw: number }>;
  cyanSpawns: Array<{ x: number; z: number; yaw: number }>;
  obstacles: ArenaObstacle[];
}

export interface PlayerState {
  id: string;
  name: string;
  team: TeamId;
  weapon: WeaponId;
  isCpu: boolean;
  cpuPersona?: CpuPersona;
  aiOrder?: CpuAiOrder;
  aiLastUpdatedAt?: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  grounded: boolean;
  coyoteTimer: number;
  yaw: number;
  pitch: number;
  hp: number;
  maxHp: number;
  ink: number;
  maxInk: number;
  specialCharge: number; // 0..100
  specialActiveTimer: number;
  submerging: boolean;
  shooting: boolean;
  alive: boolean;
  respawnTimer: number;
  invulnTimer: number;
  hitFlashTimer: number;
  paintedCells: number;
  splats: number;
  joinedAt: number;
}

export interface InkProjectile {
  id: number;
  ownerId: string;
  team: TeamId;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  radius: number;
  paintRadius: number;
  damage: number;
  life: number;
  dripDist: number;
  active: boolean;
}

export interface InkBomb {
  id: number;
  ownerId: string;
  team: TeamId;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  fuse: number;
  active: boolean;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  team: TeamId | 'system';
  text: string;
  timestamp: number;
}

export interface KillFeedItem {
  id: string;
  attackerName: string;
  attackerTeam: TeamId;
  victimName: string;
  victimTeam: TeamId;
  weaponName: string;
  createdAt: number;
}

export interface MatchConfig {
  stageId: StageId;
  durationSec: number;
  cpuCount: number; // 0..(MAX_ROOM_PLAYERS - humans), manually added
  cpuLevel: CpuLevel;
  mode: RoomMode;
}

export interface RosterMember {
  id: string;
  name: string;
  team: TeamId;
  weapon: WeaponId;
  ready: boolean;
  isHost: boolean;
  isCpu: boolean;
  joinedAt: number;
}

export interface TurfStats {
  orangeCells: number;
  cyanCells: number;
  neutralCells: number;
  totalPaintable: number;
  orangePct: number;
  cyanPct: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  stageId: StageId;
  stageName: string;
  countdownTimer: number; // > 0 during Team Intro + 3-2-1-GO!
  timeRemaining: number;
  orangePct: number;
  cyanPct: number;
  localName: string;
  localHp: number;
  localMaxHp: number;
  localInk: number;
  localMaxInk: number;
  localSpecial: number;
  localSpecialActive: boolean;
  localWeapon: WeaponId;
  localSubmerging: boolean;
  localOnOwnInk: boolean;
  localOnEnemyInk: boolean;
  localAlive: boolean;
  localRespawnTimer: number;
  localTeam: TeamId;
  teamPalette: TeamPalette;
  localSplats: number;
  localPaintedCells: number;
  waitingInPracticeZone: boolean;
  pointerLocked: boolean;
  winner: TeamId | 'draw' | null;
  killFeed: KillFeedItem[];
  scoreboard: Array<{
    id: string;
    name: string;
    team: TeamId;
    weapon: WeaponId;
    isCpu: boolean;
    splats: number;
    paintedCells: number;
  }>;
}

export interface ReplayRosterMember {
  id: string;
  name: string;
  team: TeamId;
  weapon: WeaponId;
  isCpu: boolean;
}

export interface ReplayPlayerFrame {
  id: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  hp: number;
  ink: number;
  submerging: boolean;
  shooting: boolean;
  alive: boolean;
  specialActive: boolean;
}

export interface ReplayFrame {
  t: number;
  timeRemaining: number;
  orangePct: number;
  cyanPct: number;
  players: ReplayPlayerFrame[];
}

export interface ReplaySplatEvent {
  t: number;
  x: number;
  y: number;
  z: number;
  radius: number;
  team: TeamId;
}

export interface ReplayShotEvent {
  t: number;
  ownerId: string;
  team: TeamId;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  paintRadius: number;
  damage: number;
  gravity: number;
  life: number;
}

export interface ReplayBombEvent {
  t: number;
  ownerId: string;
  team: TeamId;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

export interface ReplayBurstEvent {
  t: number;
  x: number;
  y: number;
  z: number;
  team: TeamId;
  count: number;
}

export interface ReplayAudioCue {
  t: number;
  kind: ReplaySfxKind;
}

export interface ReplayData {
  id: string;
  recordedAt: number;
  stageId: StageId;
  stageName: string;
  durationSec: number; // actual recorded match duration
  matchConfigDurationSec: number;
  localPlayerId: string;
  teamPalette: TeamPalette;
  winner: TeamId | 'draw';
  orangePct: number;
  cyanPct: number;
  roster: ReplayRosterMember[];
  scoreboard: HudSnapshot['scoreboard'];
  initialCells: Uint8Array;
  initialUpperCells: Uint8Array;
  frames: ReplayFrame[];
  splats: ReplaySplatEvent[];
  shots: ReplayShotEvent[];
  bombs: ReplayBombEvent[];
  bursts: ReplayBurstEvent[];
  audioCues: ReplayAudioCue[];
}

export interface ReplayPlaybackSnapshot {
  playing: boolean;
  currentTime: number;
  duration: number;
  speed: ReplaySpeed;
  cameraMode: ReplayCameraMode;
  targetPlayerId: string;
  timeRemaining: number;
  orangePct: number;
  cyanPct: number;
  bgmEnabled: boolean;
}
