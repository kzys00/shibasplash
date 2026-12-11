import { WAITING_CLASSROOM_PRACTICE_X, getStageSpec } from './stages';
import { getWeaponSpec } from './weapons';
import type {
  ArenaObstacle,
  CpuPersona,
  GamePhase,
  PlayerState,
  RosterMember,
  StageSpec,
  TeamId,
  TurfStats,
  WeaponId,
} from './types';

export const PLAYER_RADIUS = 0.52;
export const PLAYER_MAX_HP = 100;
export const PLAYER_MAX_INK = 100;

export const BASE_RUN_SPEED = 9.0;
export const SWIM_SPEED_OWN_INK = 14.8;
export const ENEMY_INK_SPEED_MULT = 0.52;
export const ENEMY_INK_DPS = 18;
export const INK_REGEN_PASSIVE = 7.5;
export const INK_REGEN_SWIM_OWN = 48.0;
export const HP_REGEN_SWIM_OWN = 30.0;
export const BOMB_INK_COST = 52;
export const JUMP_VELOCITY = 8.8;
export const PLAYER_GRAVITY = 22.0;

export const QUICKPLAY_ROOM_PREFIX = 'shibakashiwa-splash-qp-';
export const PRIVATE_ROOM_PREFIX = 'shibakashiwa-splash-rm-';
export const MAX_ROOM_PLAYERS = 4;

export const TEAM_COLORS: Record<TeamId, { hex: string; num: number; dark: string; label: string }> = {
  orange: {
    hex: '#ff5a1f',
    num: 0xff5a1f,
    dark: '#b83206',
    label: 'オレンジチーム',
  },
  cyan: {
    hex: '#00b4d8',
    num: 0x00b4d8,
    dark: '#007799',
    label: 'シアンチーム',
  },
};

export function getTeamSpawnPoint(
  stage: StageSpec,
  team: TeamId,
  slotIndex = 0,
): { x: number; z: number; yaw: number } {
  const list = team === 'orange' ? stage.orangeSpawns : stage.cyanSpawns;
  return list[Math.abs(slotIndex) % list.length];
}

/**
 * TurfGrid stores 0 = neutral, 1 = orange, 2 = cyan, 255 = blocked by non-walkable obstacle footprint.
 */
export class TurfGrid {
  width: number;
  depth: number;
  halfW: number;
  halfD: number;
  cols: number;
  rows: number;
  cells: Uint8Array;
  private paintableCount = 0;

  constructor(stage: StageSpec = getStageSpec('chuo_courtyard')) {
    this.width = stage.width;
    this.depth = stage.depth;
    this.halfW = stage.width / 2;
    this.halfD = stage.depth / 2;
    this.cols = stage.gridCols;
    this.rows = stage.gridRows;
    this.cells = new Uint8Array(this.cols * this.rows);
    this.markObstacles(stage.obstacles);
  }

  configureForStage(stage: StageSpec): void {
    this.width = stage.width;
    this.depth = stage.depth;
    this.halfW = stage.width / 2;
    this.halfD = stage.depth / 2;
    this.cols = stage.gridCols;
    this.rows = stage.gridRows;
    this.cells = new Uint8Array(this.cols * this.rows);
    this.reset(stage);
  }

  private markObstacles(obstacles: ArenaObstacle[]): void {
    let blocked = 0;
    for (let r = 0; r < this.rows; r++) {
      const wz = this.rowToWorldZ(r);
      for (let c = 0; c < this.cols; c++) {
        const wx = this.colToWorldX(c);
        const inside = obstacles.some(
          (obs) =>
            !obs.climbable &&
            Math.abs(wx - obs.x) <= obs.width * 0.5 &&
            Math.abs(wz - obs.z) <= obs.depth * 0.5,
        );
        if (inside) {
          this.cells[r * this.cols + c] = 255;
          blocked++;
        }
      }
    }
    this.paintableCount = Math.max(1, this.cols * this.rows - blocked);
  }

  reset(stage: StageSpec): void {
    this.cells.fill(0);
    this.markObstacles(stage.obstacles);
    for (const sp of stage.orangeSpawns) {
      this.paintCircle(sp.x, sp.z, 2.2, 'orange');
    }
    for (const sp of stage.cyanSpawns) {
      this.paintCircle(sp.x, sp.z, 2.2, 'cyan');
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

  getCellTeamAt(x: number, z: number): TeamId | null {
    if (x < -this.halfW || x > this.halfW || z < -this.halfD || z > this.halfD) {
      return null;
    }
    const c = this.worldXToCol(x);
    const r = this.worldZToRow(z);
    const v = this.cells[r * this.cols + c];
    if (v === 1) return 'orange';
    if (v === 2) return 'cyan';
    return null;
  }

  paintCircle(worldX: number, worldZ: number, radius: number, team: TeamId): number {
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
        if (this.cells[idx] === 255) continue;
        const wx = this.colToWorldX(c);
        const dx = wx - worldX;
        if (dx * dx + dz * dz <= rSq) {
          if (this.cells[idx] !== val) {
            this.cells[idx] = val;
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
    const totalPaintable = Math.max(1, this.paintableCount);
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

  applySnapshot(data: Uint8Array): void {
    if (data.length !== this.cells.length) return;
    this.cells.set(data);
  }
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
    if (
      Math.abs(x - obs.x) <= obs.width * 0.5 + PLAYER_RADIUS * 0.45 &&
      Math.abs(z - obs.z) <= obs.depth * 0.5 + PLAYER_RADIUS * 0.45
    ) {
      if (currentY >= obs.height - 0.35 && obs.height > supportY) {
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
    // Allow walking onto/over climbable platforms when player feet are near/above top height
    if (obs.climbable && y >= obs.height - 0.35) {
      continue;
    }
    if (y >= obs.height) continue;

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
): boolean {
  for (const obs of obstacles) {
    if (y <= obs.height) {
      if (
        Math.abs(x - obs.x) <= obs.width * 0.5 &&
        Math.abs(z - obs.z) <= obs.depth * 0.5
      ) {
        return true;
      }
    }
  }
  return false;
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

  const damp = 1 - Math.exp(-14 * dt);
  player.vx += (dirX * targetSpeed - player.vx) * damp;
  player.vz += (dirZ * targetSpeed - player.vz) * damp;

  // Coyote time & Jump
  if (player.grounded) {
    player.coyoteTimer = 0.1;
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

  // Vertical integration & platform grounding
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

  // Enemy ink hazard damage (only when touching the floor near ground level)
  let diedFromInk = false;
  if (onEnemyInk && player.y <= 0.15 && player.invulnTimer <= 0) {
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
  const clamped = Math.max(0, Math.min(5, requestedCpuCount));
  const combined: RosterMember[] = [...humans];
  const cpus: RosterMember[] = [];
  const cpuNames = ['カイ (CPU)', 'ミオ (CPU)', 'レン (CPU)', 'サクラ (CPU)', 'ハル (CPU)'];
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
  const nextPitch = Math.max(-0.45, Math.min(0.52, pitch - dy * sensitivityPitch));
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

export function decideCpuAction(
  cpu: PlayerState,
  allPlayers: PlayerState[],
  turf: TurfGrid,
  stage: StageSpec,
  timeElapsed: number,
): CpuDecision {
  if (!cpu.alive) {
    return { moveX: 0, moveZ: 0, yaw: cpu.yaw, pitch: 0, shoot: false, submerge: false, jump: false };
  }

  const floorTeam = turf.getCellTeamAt(cpu.x, cpu.z);
  const onOwnInk = floorTeam === cpu.team;
  const spec = getWeaponSpec(cpu.weapon);
  const halfW = stage.width * 0.42;
  const halfD = stage.depth * 0.42;

  // Low ink? Submerge on own ink to refill, or retreat toward team side
  if (cpu.ink < Math.max(18, spec.inkCost * 2) || (cpu.hp < 35 && onOwnInk)) {
    const homeX = cpu.team === 'orange' ? -halfW * 0.7 : halfW * 0.7;
    const dx = homeX - cpu.x;
    const dz = Math.sin(timeElapsed * 1.4 + cpu.joinedAt) * (halfD * 0.4) - cpu.z;
    const yaw = Math.atan2(-dx, -dz);
    return {
      moveX: dx,
      moveZ: dz,
      yaw,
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
  const engageDist =
    cpu.weapon === 'paint_charger' ? 22 : persona === 'skirmisher' ? 16 : 12.5;

  if (nearestEnemy && nearestDist < engageDist) {
    const toX = nearestEnemy.x - cpu.x;
    const toZ = nearestEnemy.z - cpu.z;
    const strafeSign = persona === 'flanker' ? 1 : Math.sin(timeElapsed * 2.1 + cpu.joinedAt) >= 0 ? 1 : -1;
    const desiredDist = cpu.weapon === 'paint_charger' ? 14 : cpu.weapon === 'marker_roller' ? 4.5 : 8.5;
    const radialPush = nearestDist < desiredDist ? -0.5 : 0.45;
    const moveX = toX * radialPush - toZ * 0.85 * strafeSign;
    const moveZ = toZ * radialPush + toX * 0.85 * strafeSign;
    const yaw = Math.atan2(-toX, -toZ);
    return {
      moveX,
      moveZ,
      yaw,
      pitch: cpu.weapon === 'glue_slosher' ? 0.16 : 0.04,
      shoot: true,
      submerge: false,
      jump: Math.sin(timeElapsed * 4.5 + cpu.joinedAt) > 0.96,
    };
  }

  // Patrol & paint wide campus lanes
  const sign = cpu.team === 'orange' ? 1 : -1;
  let targetX = 0;
  let targetZ = 0;
  if (persona === 'flanker') {
    const t = timeElapsed * 0.45 + cpu.joinedAt;
    targetX = Math.sin(t) * halfW * 0.85;
    targetZ = Math.cos(t * 0.8) * halfD * 0.85;
  } else if (persona === 'defender') {
    targetX = -sign * halfW * 0.35 + Math.sin(timeElapsed * 0.6) * (halfW * 0.35);
    targetZ = Math.cos(timeElapsed * 0.75 + cpu.joinedAt) * (halfD * 0.75);
  } else {
    targetX = Math.cos(timeElapsed * 0.5) * halfW * 0.65;
    targetZ = Math.sin(timeElapsed * 0.65) * halfD * 0.55;
  }

  const dx = targetX - cpu.x;
  const dz = targetZ - cpu.z;
  const yaw = Math.atan2(-dx, -dz);
  const shouldSwim = onOwnInk && cpu.ink < 60 && Math.hypot(dx, dz) > 5 && cpu.weapon !== 'marker_roller';

  return {
    moveX: dx,
    moveZ: dz,
    yaw,
    pitch: -0.06,
    shoot: !shouldSwim,
    submerge: shouldSwim,
    jump: Math.sin(timeElapsed * 3.1 + cpu.joinedAt) > 0.97,
  };
}
