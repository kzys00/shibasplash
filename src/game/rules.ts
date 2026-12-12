import { WAITING_CLASSROOM_PRACTICE_X, getStageSpec } from './stages';
import { getWeaponSpec } from './weapons';
import type {
  ArenaObstacle,
  ControlSettings,
  CpuLevel,
  CpuPersona,
  GamePhase,
  GraphicsProfile,
  InputBinding,
  PlayerState,
  RosterMember,
  StageSpec,
  TeamColorStyle,
  TeamId,
  TeamPalette,
  TurfStats,
  WeaponId,
} from './types';

export const PLAYER_RADIUS = 0.52;
export const PLAYER_MAX_HP = 100;
export const PLAYER_MAX_INK = 100;

export const BASE_RUN_SPEED = 11.2;
export const SWIM_SPEED_OWN_INK = 17.5;
export const ENEMY_INK_SPEED_MULT = 0.55;
export const ENEMY_INK_DPS = 18;
export const INK_REGEN_PASSIVE = 10.0;
export const INK_REGEN_SWIM_OWN = 58.0;
export const HP_REGEN_SWIM_OWN = 32.0;
export const BOMB_INK_COST = 42;
export const JUMP_VELOCITY = 11.2;
export const PLAYER_GRAVITY = 22.0;

export const QUICKPLAY_ROOM_PREFIX = 'shibakashiwa-splash-qp-';
export const PRIVATE_ROOM_PREFIX = 'shibakashiwa-splash-rm-';
export const MAX_ROOM_PLAYERS = 8;

export interface CpuLevelSpec {
  id: CpuLevel;
  label: string;
  desc: string;
  aimJitterRad: number;
  cooldownMult: number;
  engageDistMult: number;
  turnRate: number;
  strafeMult: number;
  shootDutyCycle: number;
  jumpProbThreshold: number;
}

export const CPU_LEVEL_SPECS: Record<CpuLevel, CpuLevelSpec> = {
  easy: {
    id: 'easy',
    label: 'やさしい',
    desc: 'のんびり塗り重視・命中控えめ',
    aimJitterRad: 0.28,
    cooldownMult: 2.55,
    engageDistMult: 0.65,
    turnRate: 4.5,
    strafeMult: 0.35,
    shootDutyCycle: 0.64,
    jumpProbThreshold: 0.994,
  },
  normal: {
    id: 'normal',
    label: 'ふつう',
    desc: 'バランス型・全体的にやさしめ',
    aimJitterRad: 0.16,
    cooldownMult: 1.9,
    engageDistMult: 0.8,
    turnRate: 7.0,
    strafeMult: 0.6,
    shootDutyCycle: 0.8,
    jumpProbThreshold: 0.985,
  },
  hard: {
    id: 'hard',
    label: 'つよい',
    desc: '陣地確保＆連係重視',
    aimJitterRad: 0.08,
    cooldownMult: 1.5,
    engageDistMult: 0.95,
    turnRate: 10.5,
    strafeMult: 0.85,
    shootDutyCycle: 0.92,
    jumpProbThreshold: 0.97,
  },
};

export const CONTROLS_STORAGE_KEY = 'shibakashiwa-controls-v1';

export const DEFAULT_CONTROL_SETTINGS: ControlSettings = {
  shoot: 'MouseLeft',
  shootAlt: 'KeyF',
  submerge: 'ShiftLeft',
  submergeAlt: 'MouseRight',
  jump: 'Space',
  bomb: 'KeyE',
  special: 'KeyR',
  nice: 'KeyC',
  mouseSensitivity: 1.0,
  simpleRendering: false,
  disablePlayerAnimation: false,
};

export const KEY_PAINT_CONTROL_PRESET: ControlSettings = {
  shoot: 'KeyJ',
  shootAlt: 'KeyF',
  submerge: 'ShiftLeft',
  submergeAlt: 'KeyK',
  jump: 'Space',
  bomb: 'KeyE',
  special: 'KeyR',
  nice: 'KeyC',
  mouseSensitivity: 1.0,
  simpleRendering: false,
  disablePlayerAnimation: false,
};

export function getGraphicsProfile(
  settings: Pick<ControlSettings, 'simpleRendering' | 'disablePlayerAnimation'>,
  isSoftwareGl = false,
): GraphicsProfile {
  const simple = Boolean(settings.simpleRendering || isSoftwareGl);
  return {
    simpleRendering: simple,
    disablePlayerAnimation: Boolean(settings.disablePlayerAnimation),
    pixelRatioCap: simple ? 1 : 1.5,
    shadowsEnabled: !simple,
    turfScale: simple ? 0.65 : 1.0,
  };
}

export function applyGraphicsPreset(
  current: ControlSettings,
  preset: 'standard' | 'light',
): ControlSettings {
  if (preset === 'light') {
    return {
      ...current,
      simpleRendering: true,
      disablePlayerAnimation: true,
    };
  }
  return {
    ...current,
    simpleRendering: false,
    disablePlayerAnimation: false,
  };
}

export function parseControlSettings(raw: string | null | undefined): ControlSettings {
  try {
    if (!raw) return { ...DEFAULT_CONTROL_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<ControlSettings>;
    return {
      shoot: typeof parsed.shoot === 'string' && parsed.shoot ? parsed.shoot : DEFAULT_CONTROL_SETTINGS.shoot,
      shootAlt: parsed.shootAlt === null ? null : typeof parsed.shootAlt === 'string' ? parsed.shootAlt : DEFAULT_CONTROL_SETTINGS.shootAlt,
      submerge: typeof parsed.submerge === 'string' && parsed.submerge ? parsed.submerge : DEFAULT_CONTROL_SETTINGS.submerge,
      submergeAlt:
        parsed.submergeAlt === null
          ? null
          : typeof parsed.submergeAlt === 'string'
            ? parsed.submergeAlt
            : DEFAULT_CONTROL_SETTINGS.submergeAlt,
      jump: typeof parsed.jump === 'string' && parsed.jump ? parsed.jump : DEFAULT_CONTROL_SETTINGS.jump,
      bomb: typeof parsed.bomb === 'string' && parsed.bomb ? parsed.bomb : DEFAULT_CONTROL_SETTINGS.bomb,
      special: typeof parsed.special === 'string' && parsed.special ? parsed.special : DEFAULT_CONTROL_SETTINGS.special,
      nice: typeof parsed.nice === 'string' && parsed.nice ? parsed.nice : DEFAULT_CONTROL_SETTINGS.nice,
      mouseSensitivity:
        typeof parsed.mouseSensitivity === 'number' && Number.isFinite(parsed.mouseSensitivity)
          ? Math.max(0.4, Math.min(2.2, parsed.mouseSensitivity))
          : 1.0,
      simpleRendering: Boolean(parsed.simpleRendering),
      disablePlayerAnimation: Boolean(parsed.disablePlayerAnimation),
    };
  } catch {
    return { ...DEFAULT_CONTROL_SETTINGS };
  }
}

export function loadControlSettings(): ControlSettings {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...DEFAULT_CONTROL_SETTINGS };
  }
  try {
    return parseControlSettings(window.localStorage.getItem(CONTROLS_STORAGE_KEY));
  } catch {
    return { ...DEFAULT_CONTROL_SETTINGS };
  }
}

export function saveControlSettings(settings: ControlSettings): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(CONTROLS_STORAGE_KEY, JSON.stringify(settings));
    }
  } catch {
    // ignore storage errors
  }
}

export function formatInputBindingLabel(binding: InputBinding | null): string {
  if (!binding) return 'なし';
  if (binding === 'MouseLeft') return '左クリック';
  if (binding === 'MouseRight') return '右クリック';
  if (binding === 'Space') return 'Space';
  if (binding === 'ShiftLeft' || binding === 'ShiftRight') return 'Shift';
  if (binding === 'ControlLeft' || binding === 'ControlRight') return 'Ctrl';
  if (binding === 'Enter') return 'Enter';
  if (binding.startsWith('Key')) return binding.slice(3);
  if (binding.startsWith('Digit')) return binding.slice(5);
  return binding;
}

export function matchesControlBinding(
  code: string,
  primary: InputBinding,
  alt: InputBinding | null = null,
): boolean {
  const eq = (bind: InputBinding | null) => {
    if (!bind) return false;
    if (bind === code) return true;
    if (bind === 'ShiftLeft' && code === 'ShiftRight') return true;
    if (bind === 'ShiftRight' && code === 'ShiftLeft') return true;
    return false;
  };
  return eq(primary) || eq(alt);
}

export function isControlActionHeld(
  primary: InputBinding,
  alt: InputBinding | null,
  keysHeld: Set<string>,
  mouseLeftHeld: boolean,
  mouseRightHeld: boolean,
): boolean {
  const check = (bind: InputBinding | null) => {
    if (!bind) return false;
    if (bind === 'MouseLeft') return mouseLeftHeld;
    if (bind === 'MouseRight') return mouseRightHeld;
    if (bind === 'ShiftLeft' || bind === 'ShiftRight') {
      return keysHeld.has('ShiftLeft') || keysHeld.has('ShiftRight');
    }
    return keysHeld.has(bind);
  };
  return check(primary) || check(alt);
}

export const TEAM_COLOR_PALETTES: TeamPalette[] = [
  {
    id: 'orange_cyan',
    name: 'オレンジ × シアン',
    orange: {
      hex: '#ff5a1f',
      lightHex: '#ff966b',
      num: 0xff5a1f,
      dark: '#b83206',
      tintRgba: 'rgba(255, 90, 31, 0.14)',
      label: 'オレンジチーム',
      shortLabel: 'オレンジ',
    },
    cyan: {
      hex: '#00b4d8',
      lightHex: '#6be3ff',
      num: 0x00b4d8,
      dark: '#007799',
      tintRgba: 'rgba(0, 180, 216, 0.14)',
      label: 'シアンチーム',
      shortLabel: 'シアン',
    },
  },
  {
    id: 'pink_lime',
    name: 'ピンク × ライム',
    orange: {
      hex: '#ff2e93',
      lightHex: '#ff7ec0',
      num: 0xff2e93,
      dark: '#a8145d',
      tintRgba: 'rgba(255, 46, 147, 0.14)',
      label: 'ネオンピンクチーム',
      shortLabel: 'ピンク',
    },
    cyan: {
      hex: '#64df19',
      lightHex: '#a5f76e',
      num: 0x64df19,
      dark: '#388a07',
      tintRgba: 'rgba(100, 223, 25, 0.16)',
      label: 'ライムグリーンチーム',
      shortLabel: 'ライム',
    },
  },
  {
    id: 'yellow_purple',
    name: 'イエロー × パープル',
    orange: {
      hex: '#ffb703',
      lightHex: '#ffe066',
      num: 0xffb703,
      dark: '#b07800',
      tintRgba: 'rgba(255, 183, 3, 0.17)',
      label: 'サンイエローチーム',
      shortLabel: 'イエロー',
    },
    cyan: {
      hex: '#8338ec',
      lightHex: '#b988ff',
      num: 0x8338ec,
      dark: '#5719b3',
      tintRgba: 'rgba(131, 56, 236, 0.14)',
      label: 'グレープパープルチーム',
      shortLabel: 'パープル',
    },
  },
  {
    id: 'blue_coral',
    name: 'ブルー × レッド',
    orange: {
      hex: '#2563eb',
      lightHex: '#7da8ff',
      num: 0x2563eb,
      dark: '#1843a8',
      tintRgba: 'rgba(37, 99, 235, 0.14)',
      label: 'コバルトブルーチーム',
      shortLabel: 'ブルー',
    },
    cyan: {
      hex: '#ff4757',
      lightHex: '#ff8a96',
      num: 0xff4757,
      dark: '#b51d2b',
      tintRgba: 'rgba(255, 71, 87, 0.14)',
      label: 'チェリーレッドチーム',
      shortLabel: 'レッド',
    },
  },
  {
    id: 'mint_magenta',
    name: 'ミント × マゼンタ',
    orange: {
      hex: '#06d6a0',
      lightHex: '#6df5cf',
      num: 0x06d6a0,
      dark: '#038c68',
      tintRgba: 'rgba(6, 214, 160, 0.15)',
      label: 'ミントエメラルドチーム',
      shortLabel: 'ミント',
    },
    cyan: {
      hex: '#d90479',
      lightHex: '#ff66ba',
      num: 0xd90479,
      dark: '#940051',
      tintRgba: 'rgba(217, 4, 121, 0.14)',
      label: 'マゼンタチーム',
      shortLabel: 'マゼンタ',
    },
  },
  {
    id: 'violet_gold',
    name: 'バイオレット × ゴールド',
    orange: {
      hex: '#6d28d9',
      lightHex: '#ab82ff',
      num: 0x6d28d9,
      dark: '#48149e',
      tintRgba: 'rgba(109, 40, 217, 0.14)',
      label: 'バイオレットチーム',
      shortLabel: 'バイオレット',
    },
    cyan: {
      hex: '#f59e0b',
      lightHex: '#fcd34d',
      num: 0xf59e0b,
      dark: '#a86700',
      tintRgba: 'rgba(245, 158, 11, 0.16)',
      label: 'ゴールデンチーム',
      shortLabel: 'ゴールド',
    },
  },
  {
    id: 'sky_berry',
    name: 'スカイ × ベリー',
    orange: {
      hex: '#0ea5e9',
      lightHex: '#7dd3fc',
      num: 0x0ea5e9,
      dark: '#0369a1',
      tintRgba: 'rgba(14, 165, 233, 0.14)',
      label: 'スカイブルーチーム',
      shortLabel: 'スカイ',
    },
    cyan: {
      hex: '#f43f5e',
      lightHex: '#fda4af',
      num: 0xf43f5e,
      dark: '#be123c',
      tintRgba: 'rgba(244, 63, 94, 0.14)',
      label: 'ベリーピンクチーム',
      shortLabel: 'ベリー',
    },
  },
];

export const DEFAULT_TEAM_PALETTE: TeamPalette = TEAM_COLOR_PALETTES[0];

let activeTeamPalette: TeamPalette = {
  id: DEFAULT_TEAM_PALETTE.id,
  name: DEFAULT_TEAM_PALETTE.name,
  orange: { ...DEFAULT_TEAM_PALETTE.orange },
  cyan: { ...DEFAULT_TEAM_PALETTE.cyan },
};

export const TEAM_COLORS: Record<TeamId, TeamColorStyle> = {
  orange: { ...DEFAULT_TEAM_PALETTE.orange },
  cyan: { ...DEFAULT_TEAM_PALETTE.cyan },
};

export function getActiveTeamPalette(): TeamPalette {
  return activeTeamPalette;
}

export function applyActiveTeamPalette(palette: TeamPalette): TeamPalette {
  activeTeamPalette = {
    id: palette.id,
    name: palette.name,
    orange: { ...palette.orange },
    cyan: { ...palette.cyan },
  };
  TEAM_COLORS.orange = { ...palette.orange };
  TEAM_COLORS.cyan = { ...palette.cyan };
  return activeTeamPalette;
}

export function pickRandomTeamPalette(
  excludeId?: string,
  rng: () => number = Math.random,
): TeamPalette {
  const pool = excludeId
    ? TEAM_COLOR_PALETTES.filter((p) => p.id !== excludeId)
    : TEAM_COLOR_PALETTES;
  const candidates = pool.length > 0 ? pool : TEAM_COLOR_PALETTES;
  const chosen = candidates[Math.floor(rng() * candidates.length)] ?? DEFAULT_TEAM_PALETTE;
  const swapSides = rng() < 0.5;
  return {
    id: chosen.id,
    name: chosen.name,
    orange: { ...(swapSides ? chosen.cyan : chosen.orange) },
    cyan: { ...(swapSides ? chosen.orange : chosen.cyan) },
  };
}

export function getTeamSpawnPoint(
  stage: StageSpec,
  team: TeamId,
  slotIndex = 0,
): { x: number; z: number; yaw: number } {
  const list = team === 'orange' ? stage.orangeSpawns : stage.cyanSpawns;
  return list[Math.abs(slotIndex) % list.length];
}

export function getStairsSurfaceY(obs: ArenaObstacle, x: number, z: number): number {
  const startY = obs.baseY ?? 0;
  const endY = obs.height;
  const halfW = obs.width * 0.5;
  const halfD = obs.depth * 0.5;
  let t = 0;
  if (obs.slopeDir === 'nx') {
    t = ((obs.x + halfW) - x) / Math.max(0.01, obs.width);
  } else if (obs.slopeDir === 'pz') {
    t = (z - (obs.z - halfD)) / Math.max(0.01, obs.depth);
  } else if (obs.slopeDir === 'nz') {
    t = ((obs.z + halfD) - z) / Math.max(0.01, obs.depth);
  } else {
    t = (x - (obs.x - halfW)) / Math.max(0.01, obs.width);
  }
  const clamped = Math.max(0, Math.min(1, t));
  return startY + clamped * (endY - startY);
}

/**
 * TurfGrid stores 0 = neutral, 1 = orange, 2 = cyan, 255 = blocked / void.
 * Supports Layer 0 (1F ground) and optional Layer 1 (2F upper_floor decks).
 */
export class TurfGrid {
  width: number;
  depth: number;
  halfW: number;
  halfD: number;
  cols: number;
  rows: number;
  upperFloorY?: number;
  cells: Uint8Array;
  upperCells: Uint8Array;
  private paintableLayer0 = 0;
  private paintableLayer1 = 0;

  constructor(stage: StageSpec = getStageSpec('chuo_courtyard')) {
    this.width = stage.width;
    this.depth = stage.depth;
    this.halfW = stage.width / 2;
    this.halfD = stage.depth / 2;
    this.cols = stage.gridCols;
    this.rows = stage.gridRows;
    this.upperFloorY = stage.upperFloorY;
    this.cells = new Uint8Array(this.cols * this.rows);
    this.upperCells =
      this.upperFloorY !== undefined ? new Uint8Array(this.cols * this.rows) : new Uint8Array(0);
    this.markObstacles(stage.obstacles);
  }

  configureForStage(stage: StageSpec): void {
    this.width = stage.width;
    this.depth = stage.depth;
    this.halfW = stage.width / 2;
    this.halfD = stage.depth / 2;
    this.cols = stage.gridCols;
    this.rows = stage.gridRows;
    this.upperFloorY = stage.upperFloorY;
    this.cells = new Uint8Array(this.cols * this.rows);
    this.upperCells =
      this.upperFloorY !== undefined ? new Uint8Array(this.cols * this.rows) : new Uint8Array(0);
    this.reset(stage);
  }

  private markObstacles(obstacles: ArenaObstacle[]): void {
    let blocked0 = 0;
    const hasUpper = this.upperFloorY !== undefined && this.upperCells.length > 0;
    const upperY = this.upperFloorY ?? 999;
    let paintable1 = 0;

    if (hasUpper) {
      this.upperCells.fill(255);
    }

    for (let r = 0; r < this.rows; r++) {
      const wz = this.rowToWorldZ(r);
      for (let c = 0; c < this.cols; c++) {
        const wx = this.colToWorldX(c);
        const idx = r * this.cols + c;

        // Ground layer 0 blocked only by non-climbable obstacles touching y=0
        const inside0 = obstacles.some(
          (obs) =>
            !obs.climbable &&
            (obs.baseY ?? 0) < 0.8 &&
            Math.abs(wx - obs.x) <= obs.width * 0.5 &&
            Math.abs(wz - obs.z) <= obs.depth * 0.5,
        );
        if (inside0) {
          this.cells[idx] = 255;
          blocked0++;
        }

        // Upper floor layer 1 paintable only inside upper_floor footprints (and not inside 2F walls)
        if (hasUpper) {
          const onUpperDeck = obstacles.some(
            (obs) =>
              obs.kind === 'upper_floor' &&
              Math.abs(wx - obs.x) <= obs.width * 0.5 &&
              Math.abs(wz - obs.z) <= obs.depth * 0.5,
          );
          if (onUpperDeck) {
            const blockedUpper = obstacles.some(
              (obs) =>
                !obs.climbable &&
                obs.height > upperY + 0.15 &&
                (obs.baseY ?? 0) <= upperY + 0.25 &&
                Math.abs(wx - obs.x) <= obs.width * 0.5 &&
                Math.abs(wz - obs.z) <= obs.depth * 0.5,
            );
            if (!blockedUpper) {
              this.upperCells[idx] = 0;
              paintable1++;
            }
          }
        }
      }
    }
    this.paintableLayer0 = Math.max(1, this.cols * this.rows - blocked0);
    this.paintableLayer1 = paintable1;
  }

  reset(stage: StageSpec): void {
    this.cells.fill(0);
    if (this.upperCells.length > 0) this.upperCells.fill(255);
    this.markObstacles(stage.obstacles);
    for (const sp of stage.orangeSpawns) {
      this.paintCircle(sp.x, sp.z, 2.4, 'orange', 0);
    }
    for (const sp of stage.cyanSpawns) {
      this.paintCircle(sp.x, sp.z, 2.4, 'cyan', 0);
    }
  }

  worldXToCol(x: number): number {
    const norm = (x + this.halfW) / this.width;
    return Math.max(0, Math.min(this.cols - 1, Math.floor(norm * this.cols)));
  }

  worldZToRow(z: number): number {
    const norm = (z + this.halfD) / this.depth;
    return Math.max(0, Math.min(this.rows - 1, Math.floor(norm * this.rows)));
  }

  colToWorldX(col: number): number {
    return ((col + 0.5) / this.cols) * this.width - this.halfW;
  }

  rowToWorldZ(row: number): number {
    return ((row + 0.5) / this.rows) * this.depth - this.halfD;
  }

  isUpperLayerHeight(y: number): boolean {
    return this.upperFloorY !== undefined && this.upperCells.length > 0 && y >= this.upperFloorY - 0.55;
  }

  hasUpperPaintableAt(x: number, z: number): boolean {
    if (this.upperCells.length === 0) return false;
    if (x < -this.halfW || x > this.halfW || z < -this.halfD || z > this.halfD) return false;
    const c = this.worldXToCol(x);
    const r = this.worldZToRow(z);
    return this.upperCells[r * this.cols + c] !== 255;
  }

  getCellTeamAt(x: number, z: number, y = 0): TeamId | null {
    if (x < -this.halfW || x > this.halfW || z < -this.halfD || z > this.halfD) {
      return null;
    }
    const c = this.worldXToCol(x);
    const r = this.worldZToRow(z);
    const idx = r * this.cols + c;
    const buf = this.isUpperLayerHeight(y) && this.upperCells[idx] !== 255 ? this.upperCells : this.cells;
    const v = buf[idx];
    if (v === 1) return 'orange';
    if (v === 2) return 'cyan';
    return null;
  }

  paintCircle(
    worldX: number,
    worldZ: number,
    radius: number,
    team: TeamId,
    layer: 0 | 1 = 0,
  ): number {
    const targetBuf = layer === 1 && this.upperCells.length > 0 ? this.upperCells : this.cells;
    const val = team === 'orange' ? 1 : 2;
    const minC = Math.max(0, this.worldXToCol(worldX - radius));
    const maxC = Math.min(this.cols - 1, this.worldXToCol(worldX + radius));
    const minR = Math.max(0, this.worldZToRow(worldZ - radius));
    const maxR = Math.min(this.rows - 1, this.worldZToRow(worldZ + radius));
    const rSq = radius * radius;
    let newlyPainted = 0;

    for (let r = minR; r <= maxR; r++) {
      const wz = this.rowToWorldZ(r);
      const dz = wz - worldZ;
      for (let c = minC; c <= maxC; c++) {
        const idx = r * this.cols + c;
        if (targetBuf[idx] === 255) continue;
        const wx = this.colToWorldX(c);
        const dx = wx - worldX;
        if (dx * dx + dz * dz <= rSq) {
          if (targetBuf[idx] !== val) {
            targetBuf[idx] = val;
            newlyPainted++;
          }
        }
      }
    }
    return newlyPainted;
  }

  getStats(): TurfStats {
    let orangeCells = 0;
    let cyanCells = 0;
    for (let i = 0; i < this.cells.length; i++) {
      const v = this.cells[i];
      if (v === 1) orangeCells++;
      else if (v === 2) cyanCells++;
    }
    for (let i = 0; i < this.upperCells.length; i++) {
      const v = this.upperCells[i];
      if (v === 1) orangeCells++;
      else if (v === 2) cyanCells++;
    }
    const totalPaintable = Math.max(1, this.paintableLayer0 + this.paintableLayer1);
    const neutralCells = Math.max(0, totalPaintable - orangeCells - cyanCells);
    return {
      orangeCells,
      cyanCells,
      neutralCells,
      totalPaintable,
      orangePct: Math.round((orangeCells / totalPaintable) * 1000) / 10,
      cyanPct: Math.round((cyanCells / totalPaintable) * 1000) / 10,
    };
  }

  applySnapshot(data: Uint8Array, upperData?: Uint8Array): void {
    if (data.length === this.cells.length) {
      this.cells.set(data);
    }
    if (upperData && upperData.length === this.upperCells.length) {
      this.upperCells.set(upperData);
    }
  }

  applySnapshotIfChanged(data: Uint8Array, upperData?: Uint8Array): boolean {
    let changed = false;
    if (data.length === this.cells.length) {
      for (let i = 0; i < data.length; i++) {
        if (this.cells[i] !== data[i]) {
          this.cells.set(data);
          changed = true;
          break;
        }
      }
    }
    if (upperData && upperData.length === this.upperCells.length) {
      for (let i = 0; i < upperData.length; i++) {
        if (this.upperCells[i] !== upperData[i]) {
          this.upperCells.set(upperData);
          changed = true;
          break;
        }
      }
    }
    return changed;
  }
}

export function roundNetFloat(value: number): number {
  return Math.round(value * 100) / 100;
}

export function encodeTurfRle(buf: Uint8Array): number[] {
  if (buf.length === 0) return [];
  const out: number[] = [];
  let prev = buf[0];
  let count = 1;
  for (let i = 1; i < buf.length; i++) {
    const val = buf[i];
    if (val === prev) {
      count++;
    } else {
      out.push(prev, count);
      prev = val;
      count = 1;
    }
  }
  out.push(prev, count);
  return out;
}

export function decodeTurfRle(rle: number[], targetLength: number): Uint8Array {
  const out = new Uint8Array(targetLength);
  let cursor = 0;
  for (let i = 0; i + 1 < rle.length && cursor < targetLength; i += 2) {
    const val = rle[i] & 0xff;
    const count = Math.max(0, rle[i + 1] | 0);
    const end = Math.min(targetLength, cursor + count);
    out.fill(val, cursor, end);
    cursor = end;
  }
  return out;
}

/**
 * Compact tuple: [id, x, y, z, vx, vy, vz, yaw, pitch, hp, ink, weapon, flags(special:1,submerge:2,shoot:4,alive:8), splats, paintedCells]
 */
export type CompactPlayerTuple = [
  string,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  WeaponId,
  number,
  number,
  number,
];

/**
 * Compact tuple: [ownerId, team(0=orange,1=cyan), x, y, z, vx, vy, vz, paintRadius, damage, gravity, life]
 */
export type CompactShootTuple = [
  string,
  0 | 1,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

/**
 * Compact tuple: [x, y, z, radius, team(0=orange,1=cyan)]
 */
export type CompactPaintTuple = [number, number, number, number, 0 | 1];

export function packPlayerTuple(p: PlayerState): CompactPlayerTuple {
  const flags =
    (p.specialActiveTimer > 0 ? 1 : 0) |
    (p.submerging ? 2 : 0) |
    (p.shooting ? 4 : 0) |
    (p.alive ? 8 : 0);
  return [
    p.id,
    roundNetFloat(p.x),
    roundNetFloat(p.y),
    roundNetFloat(p.z),
    roundNetFloat(p.vx),
    roundNetFloat(p.vy),
    roundNetFloat(p.vz),
    roundNetFloat(p.yaw),
    roundNetFloat(p.pitch),
    Math.round(p.hp),
    Math.round(p.ink),
    p.weapon,
    flags,
    p.splats,
    p.paintedCells,
  ];
}

export function coalescePaintTuple(
  queue: CompactPaintTuple[],
  x: number,
  y: number,
  z: number,
  radius: number,
  team: TeamId,
): void {
  const teamCode: 0 | 1 = team === 'orange' ? 0 : 1;
  const rx = roundNetFloat(x);
  const ry = roundNetFloat(y);
  const rz = roundNetFloat(z);
  const rRad = roundNetFloat(radius);

  for (let i = queue.length - 1; i >= Math.max(0, queue.length - 8); i--) {
    const item = queue[i];
    if (item[4] !== teamCode) continue;
    if (Math.abs(item[1] - ry) > 0.7) continue;
    const dx = item[0] - rx;
    const dz = item[2] - rz;
    if (dx * dx + dz * dz <= 0.45 * 0.45) {
      item[3] = Math.max(item[3], rRad);
      return;
    }
  }
  queue.push([rx, ry, rz, rRad, teamCode]);
}

export function getSupportHeightAt(
  x: number,
  z: number,
  currentY: number,
  obstacles: ArenaObstacle[],
): number {
  let supportY = 0;
  for (const obs of obstacles) {
    if (!obs.climbable) continue;
    if (obs.kind === 'stairs') {
      if (
        Math.abs(x - obs.x) <= obs.width * 0.5 + PLAYER_RADIUS * 0.4 &&
        Math.abs(z - obs.z) <= obs.depth * 0.5 + PLAYER_RADIUS * 0.4
      ) {
        const surfY = getStairsSurfaceY(obs, x, z);
        if (currentY >= surfY - 0.85 && surfY > supportY) {
          supportY = surfY;
        }
      }
      continue;
    }

    if (
      Math.abs(x - obs.x) <= obs.width * 0.5 + PLAYER_RADIUS * 0.45 &&
      Math.abs(z - obs.z) <= obs.depth * 0.5 + PLAYER_RADIUS * 0.45
    ) {
      if (currentY >= obs.height - 0.48 && obs.height > supportY) {
        supportY = obs.height;
      }
    }
  }
  return supportY;
}

export function resolveObstacleCollision(
  x: number,
  y: number,
  z: number,
  radius: number,
  stage: StageSpec,
): { x: number; z: number } {
  const halfArenaW = stage.width * 0.5;
  const halfArenaD = stage.depth * 0.5;
  let nx = Math.max(-halfArenaW + radius, Math.min(halfArenaW - radius, x));
  let nz = Math.max(-halfArenaD + radius, Math.min(halfArenaD - radius, z));

  for (const obs of stage.obstacles) {
    const obsBaseY = obs.baseY ?? 0;
    // Allow walking underneath elevated floors / bridges / raised walls
    if (obsBaseY >= y + 1.65) {
      continue;
    }
    // Allow walking above obstacle top
    if (y >= obs.height - 0.08) {
      continue;
    }
    if (obs.kind === 'stairs') {
      const surfY = getStairsSurfaceY(obs, nx, nz);
      if (y >= surfY - 0.85) {
        continue;
      }
    } else if (obs.climbable && y >= obs.height - 0.48) {
      continue;
    }

    const halfW = obs.width * 0.5;
    const halfD = obs.depth * 0.5;
    const closestX = Math.max(obs.x - halfW, Math.min(obs.x + halfW, nx));
    const closestZ = Math.max(obs.z - halfD, Math.min(obs.z + halfD, nz));
    const dx = nx - closestX;
    const dz = nz - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        nx += (dx / dist) * push;
        nz += (dz / dist) * push;
      } else {
        const overlapX = halfW + radius - Math.abs(nx - obs.x);
        const overlapZ = halfD + radius - Math.abs(nz - obs.z);
        if (overlapX < overlapZ) {
          nx += nx >= obs.x ? overlapX : -overlapX;
        } else {
          nz += nz >= obs.z ? overlapZ : -overlapZ;
        }
      }
    }
  }

  nx = Math.max(-halfArenaW + radius, Math.min(halfArenaW - radius, nx));
  nz = Math.max(-halfArenaD + radius, Math.min(halfArenaD - radius, nz));
  return { x: nx, z: nz };
}

export function isPointBlockedByObstacle(
  x: number,
  y: number,
  z: number,
  obstacles: ArenaObstacle[],
): { blocked: boolean; hitObstacle?: ArenaObstacle } {
  for (const obs of obstacles) {
    const obsBaseY = obs.baseY ?? 0;
    if (
      Math.abs(x - obs.x) <= obs.width * 0.5 &&
      Math.abs(z - obs.z) <= obs.depth * 0.5
    ) {
      const maxH = obs.kind === 'stairs' ? getStairsSurfaceY(obs, x, z) : obs.height;
      if (y >= obsBaseY && y <= maxH) {
        return { blocked: true, hitObstacle: obs };
      }
    }
  }
  return { blocked: false };
}

export interface MovementInput {
  moveX: number;
  moveZ: number;
  submergeHeld: boolean;
  shootHeld: boolean;
  jumpJustPressed?: boolean;
}

export function stepPlayerState(
  player: PlayerState,
  input: MovementInput,
  floorTeam: TeamId | null,
  dt: number,
  stage: StageSpec,
): { onOwnInk: boolean; onEnemyInk: boolean; diedFromInk: boolean; jumped: boolean } {
  if (!player.alive) {
    player.respawnTimer = Math.max(0, player.respawnTimer - dt);
    if (player.respawnTimer <= 0) {
      const spawn = getTeamSpawnPoint(stage, player.team, player.joinedAt);
      player.x = spawn.x;
      player.z = spawn.z;
      player.y = 0;
      player.vx = 0;
      player.vy = 0;
      player.vz = 0;
      player.grounded = true;
      player.coyoteTimer = 0;
      player.yaw = spawn.yaw;
      player.hp = player.maxHp;
      player.ink = player.maxInk;
      player.alive = true;
      player.invulnTimer = 1.6;
      player.submerging = false;
    }
    return { onOwnInk: false, onEnemyInk: false, diedFromInk: false, jumped: false };
  }

  player.invulnTimer = Math.max(0, player.invulnTimer - dt);
  player.hitFlashTimer = Math.max(0, player.hitFlashTimer - dt);
  if (player.specialActiveTimer > 0) {
    player.specialActiveTimer = Math.max(0, player.specialActiveTimer - dt);
  }

  const onOwnInk = floorTeam === player.team;
  const onEnemyInk = floorTeam !== null && floorTeam !== player.team;
  const canSubmerge = input.submergeHeld && !input.shootHeld;
  player.submerging = canSubmerge;

  const weaponSpec = getWeaponSpec(player.weapon);
  let targetSpeed = BASE_RUN_SPEED * weaponSpec.moveSpeedMult;
  if (canSubmerge && onOwnInk) {
    targetSpeed = SWIM_SPEED_OWN_INK;
  } else if (onEnemyInk) {
    targetSpeed = BASE_RUN_SPEED * ENEMY_INK_SPEED_MULT;
  }

  const len = Math.hypot(input.moveX, input.moveZ);
  const dirX = len > 1e-4 ? input.moveX / Math.max(1, len) : 0;
  const dirZ = len > 1e-4 ? input.moveZ / Math.max(1, len) : 0;

  const damp = 1 - Math.exp(-15 * dt);
  player.vx += (dirX * targetSpeed - player.vx) * damp;
  player.vz += (dirZ * targetSpeed - player.vz) * damp;

  // Coyote time & Jump
  if (player.grounded) {
    player.coyoteTimer = 0.12;
  } else {
    player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
  }

  let jumped = false;
  if (input.jumpJustPressed && player.coyoteTimer > 0) {
    player.vy = JUMP_VELOCITY;
    player.grounded = false;
    player.coyoteTimer = 0;
    jumped = true;
  }

  // Vertical integration & multi-floor platform grounding
  player.vy -= PLAYER_GRAVITY * dt;
  player.y += player.vy * dt;

  const resolved = resolveObstacleCollision(
    player.x + player.vx * dt,
    player.y,
    player.z + player.vz * dt,
    PLAYER_RADIUS,
    stage,
  );
  player.x = resolved.x;
  player.z = resolved.z;

  const supportY = getSupportHeightAt(player.x, player.z, player.y, stage.obstacles);
  if (player.y <= supportY) {
    player.y = supportY;
    if (player.vy < 0) player.vy = 0;
    player.grounded = true;
  } else {
    player.grounded = false;
  }

  // Ink & HP recovery
  if (canSubmerge && onOwnInk) {
    player.ink = Math.min(player.maxInk, player.ink + INK_REGEN_SWIM_OWN * dt);
    player.hp = Math.min(player.maxHp, player.hp + HP_REGEN_SWIM_OWN * dt);
  } else if (!input.shootHeld) {
    player.ink = Math.min(player.maxInk, player.ink + INK_REGEN_PASSIVE * dt);
  }

  // Enemy ink hazard damage (on floor at 1F or 2F deck)
  const onWalkableSurface = Math.abs(player.y - supportY) <= 0.16;
  let diedFromInk = false;
  if (onEnemyInk && onWalkableSurface && player.invulnTimer <= 0) {
    player.hp = Math.max(0, player.hp - ENEMY_INK_DPS * dt);
    if (player.hp <= 0) {
      player.alive = false;
      player.respawnTimer = 2.6;
      player.submerging = false;
      player.shooting = false;
      diedFromInk = true;
    }
  }

  return { onOwnInk, onEnemyInk, diedFromInk, jumped };
}

export function determineWinner(stats: TurfStats): TeamId | 'draw' {
  if (stats.orangeCells > stats.cyanCells) return 'orange';
  if (stats.cyanCells > stats.orangeCells) return 'cyan';
  return 'draw';
}

export function generateRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

export function selectNextHost(members: RosterMember[]): RosterMember | null {
  const humans = members.filter((m) => !m.isCpu);
  if (humans.length === 0) return null;
  const sorted = [...humans].sort((a, b) => {
    if (a.joinedAt !== b.joinedAt) return a.joinedAt - b.joinedAt;
    return a.id.localeCompare(b.id);
  });
  return sorted[0];
}

export function assignBalancedTeam(members: RosterMember[]): TeamId {
  let orange = 0;
  let cyan = 0;
  for (const m of members) {
    if (m.team === 'orange') orange++;
    else cyan++;
  }
  return orange <= cyan ? 'orange' : 'cyan';
}

export function buildCpuMembers(
  humans: RosterMember[],
  requestedCpuCount: number,
): RosterMember[] {
  const maxAllowed = Math.max(0, MAX_ROOM_PLAYERS - humans.length);
  const clamped = Math.max(0, Math.min(maxAllowed, requestedCpuCount));
  const combined: RosterMember[] = [...humans];
  const cpus: RosterMember[] = [];
  const cpuNames = [
    'カイ (CPU)',
    'ミオ (CPU)',
    'レン (CPU)',
    'サクラ (CPU)',
    'ハル (CPU)',
    'ソラ (CPU)',
    'ユイ (CPU)',
    'タクミ (CPU)',
  ];
  const cpuWeapons: WeaponId[] = [
    'pen_shooter',
    'marker_roller',
    'paint_charger',
    'glue_slosher',
    'stamp_dualies',
  ];

  for (let i = 0; i < clamped; i++) {
    const team = assignBalancedTeam(combined);
    const cpu: RosterMember = {
      id: `cpu-${i + 1}`,
      name: cpuNames[i % cpuNames.length],
      team,
      weapon: cpuWeapons[(i + 1) % cpuWeapons.length],
      ready: true,
      isHost: false,
      isCpu: true,
      joinedAt: 900000 + i,
    };
    combined.push(cpu);
    cpus.push(cpu);
  }
  return cpus;
}

/**
 * Randomly shuffles all human players into balanced teams and assigns balanced CPUs
 * with randomized weapon selections so every match mixes teammates and opponents.
 */
export function randomizeTeamsForMatch(
  roster: RosterMember[],
  requestedCpuCount: number,
  rng: () => number = Math.random,
): RosterMember[] {
  const humans = roster.filter((m) => !m.isCpu).map((m) => ({ ...m }));
  for (let i = humans.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [humans[i], humans[j]] = [humans[j], humans[i]];
  }

  const firstTeam: TeamId = rng() < 0.5 ? 'orange' : 'cyan';
  const secondTeam: TeamId = firstTeam === 'orange' ? 'cyan' : 'orange';
  const shuffledHumans = humans.map((m, idx) => ({
    ...m,
    team: idx % 2 === 0 ? firstTeam : secondTeam,
  }));

  const maxAllowed = Math.max(0, MAX_ROOM_PLAYERS - shuffledHumans.length);
  const clamped = Math.max(0, Math.min(maxAllowed, requestedCpuCount));
  const combined: RosterMember[] = [...shuffledHumans];
  const cpus: RosterMember[] = [];
  const cpuNames = [
    'カイ (CPU)',
    'ミオ (CPU)',
    'レン (CPU)',
    'サクラ (CPU)',
    'ハル (CPU)',
    'ソラ (CPU)',
    'ユイ (CPU)',
    'タクミ (CPU)',
  ];
  const cpuWeapons: WeaponId[] = [
    'pen_shooter',
    'marker_roller',
    'paint_charger',
    'glue_slosher',
    'stamp_dualies',
  ];
  const nameOffset = Math.floor(rng() * cpuNames.length);
  const weaponOffset = Math.floor(rng() * cpuWeapons.length);

  for (let i = 0; i < clamped; i++) {
    const team = assignBalancedTeam(combined);
    const cpu: RosterMember = {
      id: `cpu-${i + 1}`,
      name: cpuNames[(i + nameOffset) % cpuNames.length],
      team,
      weapon: cpuWeapons[(i + weaponOffset) % cpuWeapons.length],
      ready: true,
      isHost: false,
      isCpu: true,
      joinedAt: 900000 + i,
    };
    combined.push(cpu);
    cpus.push(cpu);
  }

  return [...shuffledHumans, ...cpus];
}

export function areAllHumansReady(members: RosterMember[]): boolean {
  const humans = members.filter((m) => !m.isCpu);
  return humans.length > 0 && humans.every((m) => m.ready);
}

export function canFireInWaitingRoom(x: number): boolean {
  return x >= WAITING_CLASSROOM_PRACTICE_X;
}

export function canDamagePlayersInPhase(phase: GamePhase): boolean {
  return phase === 'playing';
}

export function applyMouseLookDelta(
  yaw: number,
  pitch: number,
  dx: number,
  dy: number,
  sensitivityYaw = 0.0026,
  sensitivityPitch = 0.0022,
): { yaw: number; pitch: number } {
  const nextYaw = yaw - dx * sensitivityYaw;
  const nextPitch = Math.max(-0.88, Math.min(0.58, pitch - dy * sensitivityPitch));
  return { yaw: nextYaw, pitch: nextPitch };
}

export function shouldRequestPointerLockOnMouseDown(
  phase: GamePhase,
  button: number,
  isTouchOnly = false,
): boolean {
  return button === 0 && !isTouchOnly && (phase === 'playing' || phase === 'waiting_room');
}

export function getCpuPersonaForIndex(index: number): CpuPersona {
  const personas: CpuPersona[] = ['flanker', 'defender', 'skirmisher'];
  return personas[index % personas.length];
}

export interface CpuDecision {
  moveX: number;
  moveZ: number;
  yaw: number;
  pitch: number;
  shoot: boolean;
  submerge: boolean;
  jump: boolean;
}

function steerAngleToward(current: number, target: number, maxStep: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (Math.abs(diff) <= maxStep) return target;
  return current + Math.sign(diff) * maxStep;
}

export function decideCpuAction(
  cpu: PlayerState,
  allPlayers: PlayerState[],
  turf: TurfGrid,
  stage: StageSpec,
  timeElapsed: number,
  cpuLevel: CpuLevel = 'normal',
  dt = 0.05,
): CpuDecision {
  if (!cpu.alive) {
    return { moveX: 0, moveZ: 0, yaw: cpu.yaw, pitch: 0, shoot: false, submerge: false, jump: false };
  }

  const levelSpec = CPU_LEVEL_SPECS[cpuLevel] ?? CPU_LEVEL_SPECS.normal;
  const floorTeam = turf.getCellTeamAt(cpu.x, cpu.z, cpu.y);
  const onOwnInk = floorTeam === cpu.team;
  const spec = getWeaponSpec(cpu.weapon);
  const halfW = stage.width * 0.42;
  const halfD = stage.depth * 0.42;
  const maxTurnStep = levelSpec.turnRate * Math.max(0.016, dt);

  // Low ink or Gemini retreat order? Submerge on own ink to refill, or retreat toward team side
  const wantsRetreat =
    cpu.ink < Math.max(20, spec.inkCost * 2.5) ||
    (cpu.hp < 40 && onOwnInk) ||
    (cpu.aiOrder?.mode === 'retreat_ink' && cpu.ink < 55);
  if (wantsRetreat) {
    const homeX = cpu.team === 'orange' ? -halfW * 0.7 : halfW * 0.7;
    const dx = homeX - cpu.x;
    const dz = Math.sin(timeElapsed * 1.4 + cpu.joinedAt) * (halfD * 0.4) - cpu.z;
    const targetYaw = Math.atan2(-dx, -dz);
    return {
      moveX: dx,
      moveZ: dz,
      yaw: steerAngleToward(cpu.yaw, targetYaw, maxTurnStep),
      pitch: 0.04,
      shoot: false,
      submerge: onOwnInk,
      jump: false,
    };
  }

  // Find nearest visible enemy
  let nearestEnemy: PlayerState | null = null;
  let nearestDist = Infinity;
  for (const other of allPlayers) {
    if (!other.alive || other.team === cpu.team) continue;
    const d = Math.hypot(other.x - cpu.x, other.z - cpu.z);
    if (d < nearestDist) {
      nearestDist = d;
      nearestEnemy = other;
    }
  }

  const persona: CpuPersona = cpu.cpuPersona ?? 'flanker';
  const baseEngageDist =
    cpu.weapon === 'paint_charger' ? 20 : persona === 'skirmisher' ? 14.5 : 11.5;
  const engageDist = baseEngageDist * levelSpec.engageDistMult;
  const burstPhase = (timeElapsed * 1.1 + cpu.joinedAt * 0.37) % 1;
  const canPullTrigger = burstPhase <= levelSpec.shootDutyCycle;

  if (nearestEnemy && nearestDist < engageDist) {
    const toX = nearestEnemy.x - cpu.x;
    const toZ = nearestEnemy.z - cpu.z;
    const strafeSign = persona === 'flanker' ? 1 : Math.sin(timeElapsed * 2.1 + cpu.joinedAt) >= 0 ? 1 : -1;
    const desiredDist = cpu.weapon === 'paint_charger' ? 14 : cpu.weapon === 'marker_roller' ? 4.5 : 8.5;
    const radialPush = nearestDist < desiredDist ? -0.5 : 0.45;
    const moveX = toX * radialPush - toZ * 0.85 * levelSpec.strafeMult * strafeSign;
    const moveZ = toZ * radialPush + toX * 0.85 * levelSpec.strafeMult * strafeSign;
    const aimNoise = Math.sin(timeElapsed * 5.2 + cpu.joinedAt * 1.9) * levelSpec.aimJitterRad;
    const targetYaw = Math.atan2(-toX, -toZ) + aimNoise;
    return {
      moveX,
      moveZ,
      yaw: steerAngleToward(cpu.yaw, targetYaw, maxTurnStep),
      pitch: cpu.weapon === 'glue_slosher' ? 0.16 : 0.04,
      shoot: canPullTrigger,
      submerge: false,
      jump: Math.sin(timeElapsed * 4.5 + cpu.joinedAt) > levelSpec.jumpProbThreshold,
    };
  }

  // Follow Gemini tactical order if assigned, otherwise patrol & paint campus lanes
  const sign = cpu.team === 'orange' ? 1 : -1;
  let targetX = 0;
  let targetZ = 0;
  if (cpu.aiOrder) {
    targetX = cpu.aiOrder.targetX;
    targetZ = cpu.aiOrder.targetZ;
    if (cpu.aiOrder.prefer2F && cpu.y < 1.5) {
      let bestStairDist = Infinity;
      for (const obs of stage.obstacles) {
        if (obs.kind !== 'stairs') continue;
        const d = Math.hypot(obs.x - cpu.x, obs.z - cpu.z);
        if (d < bestStairDist) {
          bestStairDist = d;
          targetX = obs.x;
          targetZ = obs.z;
        }
      }
    }
  } else if (persona === 'flanker') {
    const t = timeElapsed * 0.45 + cpu.joinedAt;
    targetX = Math.sin(t) * halfW * 0.82;
    targetZ = Math.cos(t * 0.8) * halfD * 0.82;
  } else if (persona === 'defender') {
    targetX = -sign * halfW * 0.35 + Math.sin(timeElapsed * 0.6) * (halfW * 0.35);
    targetZ = Math.cos(timeElapsed * 0.75 + cpu.joinedAt) * (halfD * 0.75);
  } else {
    targetX = Math.cos(timeElapsed * 0.5) * halfW * 0.65;
    targetZ = Math.sin(timeElapsed * 0.65) * halfD * 0.55;
  }

  let dx = targetX - cpu.x;
  let dz = targetZ - cpu.z;
  const stuck = Math.hypot(cpu.vx, cpu.vz) < 1.6;
  if (stuck) {
    // Rotate wish direction laterally to slip through nearby doorways or climb staircases
    const rot = ((cpu.joinedAt % 2 === 0 ? 1 : -1) * Math.PI) / 2.2;
    const rx = dx * Math.cos(rot) - dz * Math.sin(rot);
    const rz = dx * Math.sin(rot) + dz * Math.cos(rot);
    dx = rx;
    dz = rz;
  }

  const targetYaw = Math.atan2(-dx, -dz);
  const shouldSwim = onOwnInk && cpu.ink < 55 && Math.hypot(dx, dz) > 5 && cpu.weapon !== 'marker_roller';
  const patrolShoot = !shouldSwim && burstPhase <= Math.min(1, levelSpec.shootDutyCycle + 0.12);

  return {
    moveX: dx,
    moveZ: dz,
    yaw: steerAngleToward(cpu.yaw, targetYaw, maxTurnStep),
    pitch: -0.1,
    shoot: patrolShoot,
    submerge: shouldSwim,
    jump: stuck || Math.sin(timeElapsed * 3.1 + cpu.joinedAt) > levelSpec.jumpProbThreshold,
  };
}

/**
 * Determines whether an elevated ceiling/deck (upper_floor) blocks or hides the
 * local player from their own camera view, so only that player's screen fades it out.
 */
export function shouldFadeCeilingForView(
  camX: number,
  camY: number,
  camZ: number,
  playerX: number,
  playerY: number,
  playerZ: number,
  obs: ArenaObstacle,
): boolean {
  if (obs.kind !== 'upper_floor') return false;
  const deckBottomY = obs.baseY ?? Math.max(0, obs.height - 0.35);
  // Player is standing on top of or above this deck: keep it solid under their feet
  if (playerY >= deckBottomY - 0.25) return false;

  const halfW = obs.width * 0.5 + 1.05;
  const halfD = obs.depth * 0.5 + 1.05;
  const underDeckFootprint =
    Math.abs(playerX - obs.x) <= halfW && Math.abs(playerZ - obs.z) <= halfD;
  if (underDeckFootprint && camY >= deckBottomY - 0.85) {
    return true;
  }

  // Segment-vs-AABB intersection from camera to player's upper torso/head
  const targetX = playerX;
  const targetY = playerY + 1.25;
  const targetZ = playerZ;
  const minX = obs.x - obs.width * 0.5 - 0.4;
  const maxX = obs.x + obs.width * 0.5 + 0.4;
  const minY = deckBottomY - 0.2;
  const maxY = obs.height + 0.2;
  const minZ = obs.z - obs.depth * 0.5 - 0.4;
  const maxZ = obs.z + obs.depth * 0.5 + 0.4;

  let tMin = 0;
  let tMax = 1;
  const axes: Array<[number, number, number, number]> = [
    [camX, targetX - camX, minX, maxX],
    [camY, targetY - camY, minY, maxY],
    [camZ, targetZ - camZ, minZ, maxZ],
  ];
  for (const [origin, delta, bMin, bMax] of axes) {
    if (Math.abs(delta) < 1e-6) {
      if (origin < bMin || origin > bMax) return false;
    } else {
      let t1 = (bMin - origin) / delta;
      let t2 = (bMax - origin) / delta;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) return false;
    }
  }
  return tMax >= tMin && tMax >= 0 && tMin <= 1;
}

export interface QuickPlaySlotProbe {
  slot: number;
  status: 'open' | 'full' | 'unavailable';
  humanCount?: number;
  maxPlayers?: number;
}

export type QuickPlayDecision =
  | { action: 'join'; slot: number }
  | { action: 'create'; slot: number }
  | { action: 'all_full' };

/**
 * Quick Play matchmaking rule:
 * Only create a new Quick Play room when all existing rooms have reached
 * the participant limit (or no active rooms exist yet). Otherwise, join an open room.
 */
export function selectQuickPlayAction(probes: QuickPlaySlotProbe[]): QuickPlayDecision {
  const openRooms = probes
    .filter((p) => p.status === 'open')
    .sort((a, b) => (b.humanCount ?? 0) - (a.humanCount ?? 0) || a.slot - b.slot);

  if (openRooms.length > 0) {
    return { action: 'join', slot: openRooms[0].slot };
  }

  const availableSlot = probes
    .filter((p) => p.status === 'unavailable')
    .sort((a, b) => a.slot - b.slot)[0];

  if (availableSlot) {
    return { action: 'create', slot: availableSlot.slot };
  }

  return { action: 'all_full' };
}


