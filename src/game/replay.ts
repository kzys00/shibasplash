import { isPointBlockedByObstacle } from './rules';
import type {
  BgmTrackId,
  HudSnapshot,
  PlayerState,
  ReplayAudioCue,
  ReplayBombEvent,
  ReplayBurstEvent,
  ReplayCameraMode,
  ReplayData,
  ReplayFrame,
  ReplayPlayerFrame,
  ReplayRosterMember,
  ReplaySfxKind,
  ReplayShotEvent,
  ReplaySplatEvent,
  StageId,
  StageSpec,
  TeamId,
  TeamPalette,
} from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export class ReplayRecorder {
  private active = false;
  private startMeta: {
    stageId: StageId;
    stageName: string;
    matchConfigDurationSec: number;
    localPlayerId: string;
    teamPalette: TeamPalette;
    roster: ReplayRosterMember[];
    initialCells: Uint8Array;
    initialUpperCells: Uint8Array;
  } | null = null;

  private frames: ReplayFrame[] = [];
  private splats: ReplaySplatEvent[] = [];
  private shots: ReplayShotEvent[] = [];
  private bombs: ReplayBombEvent[] = [];
  private bursts: ReplayBurstEvent[] = [];
  private audioCues: ReplayAudioCue[] = [];
  private lastSampleTime = -1;

  isRecording(): boolean {
    return this.active;
  }

  begin(meta: {
    stageId: StageId;
    stageName: string;
    matchConfigDurationSec: number;
    localPlayerId: string;
    teamPalette: TeamPalette;
    roster: ReplayRosterMember[];
    initialCells: Uint8Array;
    initialUpperCells: Uint8Array;
  }): void {
    this.startMeta = {
      ...meta,
      teamPalette: structuredClone(meta.teamPalette),
      roster: meta.roster.map((r) => ({ ...r })),
      initialCells: new Uint8Array(meta.initialCells),
      initialUpperCells: new Uint8Array(meta.initialUpperCells),
    };
    this.frames = [];
    this.splats = [];
    this.shots = [];
    this.bombs = [];
    this.bursts = [];
    this.audioCues = [];
    this.lastSampleTime = -1;
    this.active = true;
  }

  cancel(): void {
    this.active = false;
    this.startMeta = null;
  }

  maybeRecordFrame(
    t: number,
    timeRemaining: number,
    orangePct: number,
    cyanPct: number,
    players: Iterable<PlayerState>,
    force = false,
  ): void {
    if (!this.active) return;
    if (!force && this.lastSampleTime >= 0 && t - this.lastSampleTime < 0.048) {
      return;
    }
    this.lastSampleTime = t;
    const snapPlayers: ReplayPlayerFrame[] = [];
    for (const p of players) {
      snapPlayers.push({
        id: p.id,
        x: Math.round(p.x * 1000) / 1000,
        y: Math.round(p.y * 1000) / 1000,
        z: Math.round(p.z * 1000) / 1000,
        vx: Math.round(p.vx * 100) / 100,
        vy: Math.round(p.vy * 100) / 100,
        vz: Math.round(p.vz * 100) / 100,
        yaw: Math.round(p.yaw * 10000) / 10000,
        pitch: Math.round(p.pitch * 1000) / 1000,
        hp: Math.round(p.hp),
        ink: Math.round(p.ink),
        submerging: p.submerging,
        shooting: p.shooting,
        alive: p.alive,
        specialActive: p.specialActiveTimer > 0,
      });
    }
    this.frames.push({
      t,
      timeRemaining,
      orangePct,
      cyanPct,
      players: snapPlayers,
    });
  }

  recordSplat(t: number, x: number, y: number, z: number, radius: number, team: TeamId): void {
    if (!this.active) return;
    this.splats.push({ t, x, y, z, radius, team });
  }

  recordShot(
    t: number,
    ownerId: string,
    team: TeamId,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    paintRadius: number,
    damage: number,
    gravity: number,
    life: number,
  ): void {
    if (!this.active) return;
    this.shots.push({ t, ownerId, team, x, y, z, vx, vy, vz, paintRadius, damage, gravity, life });
  }

  recordBomb(
    t: number,
    ownerId: string,
    team: TeamId,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
  ): void {
    if (!this.active) return;
    this.bombs.push({ t, ownerId, team, x, y, z, vx, vy, vz });
  }

  recordBurst(t: number, x: number, y: number, z: number, team: TeamId, count: number): void {
    if (!this.active) return;
    this.bursts.push({ t, x, y, z, team, count });
  }

  recordAudioCue(t: number, kind: ReplaySfxKind): void {
    if (!this.active) return;
    // Slight deduplication for same-timestamp spam
    const prev = this.audioCues[this.audioCues.length - 1];
    if (prev && prev.kind === kind && Math.abs(t - prev.t) < 0.03) {
      return;
    }
    this.audioCues.push({ t, kind });
  }

  finalize(
    durationSec: number,
    winner: TeamId | 'draw',
    orangePct: number,
    cyanPct: number,
    scoreboard: HudSnapshot['scoreboard'],
    players: Iterable<PlayerState>,
  ): ReplayData | null {
    if (!this.active || !this.startMeta) return null;
    const lastFrame = this.frames[this.frames.length - 1];
    if (!lastFrame || Math.abs(lastFrame.t - durationSec) > 0.001) {
      this.maybeRecordFrame(durationSec, 0, orangePct, cyanPct, players, true);
    }
    this.active = false;
    const meta = this.startMeta;
    this.startMeta = null;

    return {
      id: `replay-${Date.now().toString(36)}`,
      recordedAt: Date.now(),
      stageId: meta.stageId,
      stageName: meta.stageName,
      durationSec: Math.max(0.5, durationSec),
      matchConfigDurationSec: meta.matchConfigDurationSec,
      localPlayerId: meta.localPlayerId,
      teamPalette: meta.teamPalette,
      winner,
      orangePct,
      cyanPct,
      roster: meta.roster,
      scoreboard: scoreboard.map((s) => ({ ...s })),
      initialCells: meta.initialCells,
      initialUpperCells: meta.initialUpperCells,
      frames: this.frames,
      splats: this.splats,
      shots: this.shots,
      bombs: this.bombs,
      bursts: this.bursts,
      audioCues: this.audioCues,
    };
  }
}

export function findFrameIndexAtTime(frames: ReplayFrame[], timeSec: number): number {
  if (frames.length === 0) return -1;
  if (timeSec <= frames[0].t) return 0;
  if (timeSec >= frames[frames.length - 1].t) return frames.length - 1;

  let lo = 0;
  let hi = frames.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (frames[mid].t <= timeSec) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return lo;
}

export function findEventCursorAtTime<T extends { t: number }>(events: T[], timeSec: number): number {
  let lo = 0;
  let hi = events.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (events[mid].t <= timeSec) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  return lo;
}

export function sampleReplayFrameAt(
  frames: ReplayFrame[],
  timeSec: number,
): ReplayFrame | null {
  if (frames.length === 0) return null;
  const idx = findFrameIndexAtTime(frames, timeSec);
  const fA = frames[idx];
  const fB = frames[Math.min(frames.length - 1, idx + 1)];
  if (!fB || fA === fB || fB.t <= fA.t) {
    return fA;
  }
  const alpha = clamp((timeSec - fA.t) / (fB.t - fA.t), 0, 1);

  const bMap = new Map<string, ReplayPlayerFrame>();
  for (const bp of fB.players) {
    bMap.set(bp.id, bp);
  }

  const players: ReplayPlayerFrame[] = fA.players.map((ap) => {
    const bp = bMap.get(ap.id);
    if (!bp) return ap;
    const teleported = Math.hypot(bp.x - ap.x, bp.z - ap.z) > 6.5 || !ap.alive || !bp.alive;
    if (teleported) {
      return alpha < 0.5 ? ap : bp;
    }
    return {
      id: ap.id,
      x: ap.x + (bp.x - ap.x) * alpha,
      y: ap.y + (bp.y - ap.y) * alpha,
      z: ap.z + (bp.z - ap.z) * alpha,
      vx: ap.vx + (bp.vx - ap.vx) * alpha,
      vy: ap.vy + (bp.vy - ap.vy) * alpha,
      vz: ap.vz + (bp.vz - ap.vz) * alpha,
      yaw: lerpAngle(ap.yaw, bp.yaw, alpha),
      pitch: ap.pitch + (bp.pitch - ap.pitch) * alpha,
      hp: Math.round(ap.hp + (bp.hp - ap.hp) * alpha),
      ink: Math.round(ap.ink + (bp.ink - ap.ink) * alpha),
      submerging: alpha < 0.5 ? ap.submerging : bp.submerging,
      shooting: alpha < 0.5 ? ap.shooting : bp.shooting,
      alive: bp.alive,
      specialActive: alpha < 0.5 ? ap.specialActive : bp.specialActive,
    };
  });

  return {
    t: timeSec,
    timeRemaining: fA.timeRemaining + (fB.timeRemaining - fA.timeRemaining) * alpha,
    orangePct: fA.orangePct + (fB.orangePct - fA.orangePct) * alpha,
    cyanPct: fA.cyanPct + (fB.cyanPct - fA.cyanPct) * alpha,
    players,
  };
}

export interface ReplayCameraPose {
  posX: number;
  posY: number;
  posZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  hideTargetRig: boolean;
  fov: number;
}

export function computeReplayCameraPose(
  mode: ReplayCameraMode,
  target: ReplayPlayerFrame | null,
  stage: StageSpec,
  replayTimeSec: number,
): ReplayCameraPose {
  const halfW = stage.width * 0.5;
  const halfD = stage.depth * 0.5;
  const tx = target?.x ?? 0;
  const ty = target?.y ?? 0;
  const tz = target?.z ?? 0;
  const yaw = target?.yaw ?? -Math.PI / 2;
  const pitch = target?.pitch ?? 0.06;
  const sinY = Math.sin(yaw);
  const cosY = Math.cos(yaw);

  if (mode === 'overhead') {
    const span = Math.max(stage.width, stage.depth);
    const height = clamp(span * 0.72, 22, 56);
    return {
      posX: clamp(tx * 0.3, -halfW * 0.45, halfW * 0.45),
      posY: height,
      posZ: clamp(tz * 0.3 + span * 0.32, -halfD * 0.3, halfD + 16),
      lookX: tx * 0.35,
      lookY: 0.5,
      lookZ: tz * 0.35,
      hideTargetRig: false,
      fov: 56,
    };
  }

  if (mode === 'orbit') {
    const angle = replayTimeSec * 0.45;
    const radius = 10.5;
    let desiredX = tx + Math.cos(angle) * radius;
    let desiredY = ty + 5.8 + Math.sin(replayTimeSec * 0.7) * 0.8;
    let desiredZ = tz + Math.sin(angle) * radius;
    desiredX = clamp(desiredX, -halfW + 0.8, halfW - 0.8);
    desiredZ = clamp(desiredZ, -halfD + 0.8, halfD - 0.8);
    for (let s = 1; s <= 12; s++) {
      const frac = s / 12;
      const sx = tx + (desiredX - tx) * frac;
      const sy = ty + 1.4 + (desiredY - (ty + 1.4)) * frac;
      const sz = tz + (desiredZ - tz) * frac;
      const check = isPointBlockedByObstacle(sx, sy, sz, stage.obstacles);
      if (check.blocked && check.hitObstacle && !check.hitObstacle.climbable && check.hitObstacle.height >= 2.2) {
        const safeFrac = Math.max(0.28, (s - 1) / 12);
        desiredX = tx + (desiredX - tx) * safeFrac;
        desiredY = ty + 1.4 + (desiredY - (ty + 1.4)) * safeFrac;
        desiredZ = tz + (desiredZ - tz) * safeFrac;
        break;
      }
    }
    return {
      posX: desiredX,
      posY: desiredY,
      posZ: desiredZ,
      lookX: tx,
      lookY: ty + 1.25,
      lookZ: tz,
      hideTargetRig: false,
      fov: 60,
    };
  }

  if (mode === 'pov') {
    const eyeY = ty + (target?.submerging ? 0.72 : 1.48);
    const lookDist = 10;
    return {
      posX: tx - sinY * 0.15,
      posY: eyeY,
      posZ: tz - cosY * 0.15,
      lookX: tx - sinY * lookDist,
      lookY: eyeY + Math.sin(pitch) * lookDist * 0.85,
      lookZ: tz - cosY * lookDist,
      hideTargetRig: Boolean(target?.alive),
      fov: target?.specialActive ? 74 : 68,
    };
  }

  // Default: 'follow' (3rd person chase camera)
  const anchorX = tx;
  const anchorY = ty + (target?.submerging ? 1.0 : 1.75);
  const anchorZ = tz;
  const dist = 6.6;
  const shoulderOffset = 0.62;
  const camHeight = 2.45 - pitch * 3.8;

  let desiredX = clamp(anchorX + sinY * dist + cosY * shoulderOffset, -halfW + 0.6, halfW - 0.6);
  let desiredY = clamp(anchorY + camHeight, 1.35, 13.5);
  let desiredZ = clamp(anchorZ + cosY * dist - sinY * shoulderOffset, -halfD + 0.6, halfD - 0.6);

  for (let s = 1; s <= 16; s++) {
    const frac = s / 16;
    const sx = anchorX + (desiredX - anchorX) * frac;
    const sy = anchorY + (desiredY - anchorY) * frac;
    const sz = anchorZ + (desiredZ - anchorZ) * frac;
    const check = isPointBlockedByObstacle(sx, sy, sz, stage.obstacles);
    if (check.blocked && check.hitObstacle && !check.hitObstacle.climbable && check.hitObstacle.height >= 2.2) {
      const safeFrac = Math.max(0.24, (s - 1) / 16);
      desiredX = anchorX + (desiredX - anchorX) * safeFrac;
      desiredY = anchorY + (desiredY - anchorY) * safeFrac;
      desiredZ = anchorZ + (desiredZ - anchorZ) * safeFrac;
      break;
    }
  }

  const lookAhead = 7.4 * Math.cos(Math.min(0, pitch) * 0.68);
  return {
    posX: desiredX,
    posY: desiredY,
    posZ: desiredZ,
    lookX: anchorX - sinY * lookAhead,
    lookY: anchorY + pitch * 6.2,
    lookZ: anchorZ - cosY * lookAhead,
    hideTargetRig: false,
    fov: target?.specialActive ? 70 : 62,
  };
}

export function getReplayBgmTrackAtTime(data: ReplayData, matchTimeSec: number): BgmTrackId {
  const frame = sampleReplayFrameAt(data.frames, matchTimeSec);
  if (frame && frame.timeRemaining <= 30) {
    return 'climax';
  }
  return 'battle';
}
