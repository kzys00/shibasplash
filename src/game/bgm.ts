import type { BgmTrackId } from './types';

export interface BgmBarChord {
  root: number; // MIDI root note
  intervals: number[]; // chord intervals relative to root
  bassPattern: number[]; // 16 steps: semitone offset from root, or -1 for rest
  compPattern: number[]; // 16 steps: velocity 0..1 for chord stab/comp
}

export interface BgmSection {
  name: string;
  bars: number; // e.g. 4 or 8 bars
  chords: BgmBarChord[]; // length == bars (or cycles across bars)
  lead: Array<number | null>; // bars * 16 steps of MIDI notes (null = rest)
  counter?: Array<number | null>; // optional counter-melody / arpeggio (bars * 16)
  drumStyle: 'pop' | 'chill' | 'punk' | 'turbo' | 'fanfare' | 'outro';
  fillOnLastBar: boolean;
  intensity: number; // 0.6..1.15 dynamic scaling
}

export interface BgmTrackSpec {
  id: BgmTrackId;
  title: string;
  bpm: number;
  swing: number; // 0..0.12
  leadWave: OscillatorType;
  bassWave: OscillatorType;
  chordWave: OscillatorType;
  sections: BgmSection[];
}

export interface CompiledBgmStep {
  stepIndex: number;
  barIndex: number;
  stepInBar: number;
  sectionIndex: number;
  sectionName: string;
  intensity: number;
  chordNotes: number[];
  compVel: number;
  bassNote: number | null;
  leadNote: number | null;
  counterNote: number | null;
  kick: number;
  snare: number;
  hat: number; // positive = closed, >= 0.85 = open
  crash: boolean;
  tomNote: number | null;
}

export interface CompiledBgmTrack {
  spec: BgmTrackSpec;
  totalBars: number;
  totalSteps: number;
  stepDurationSec: number;
  steps: CompiledBgmStep[];
}

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// MIDI note constants for readable, musical phrasing
const C3 = 48, Cs3 = 49, D3 = 50, Eb3 = 51, E3 = 52, F3 = 53, Fs3 = 54, G3 = 55, Ab3 = 56, A3 = 57, Bb3 = 58, B3 = 59;
const C4 = 60, Cs4 = 61, D4 = 62, Eb4 = 63, E4 = 64, F4 = 65, Fs4 = 66, G4 = 67, Ab4 = 68, A4 = 69, Bb4 = 70, B4 = 71;
const C5 = 72, Cs5 = 73, D5 = 74, Eb5 = 75, E5 = 76, F5 = 77, Fs5 = 78, G5 = 79, Ab5 = 80, A5 = 81, Bb5 = 82, B5 = 83;
const C6 = 84;

// Reusable rhythmic patterns (16 steps = 1 bar of 16th notes)
const BASS_DRIVE_8TH = [0, -1, 0, -1, 12, -1, 0, -1, 7, -1, 0, -1, 12, -1, 7, 10];
const BASS_BOUNCE_POP = [0, -1, -1, 12, -1, 0, 7, -1, 0, -1, 12, -1, 7, -1, 10, 12];
const BASS_CHILL_SYNC = [0, -1, -1, 7, -1, -1, 12, -1, -1, 10, -1, 7, 0, -1, 5, -1];
const BASS_OCTAVE_PUNK = [0, 0, 12, 0, 0, 12, 0, 7, 0, 0, 12, 0, 10, 12, 7, 5];
const BASS_WALK_TURN = [0, -1, 4, -1, 7, -1, 9, -1, 10, -1, 11, -1, 12, -1, 7, -1];

const COMP_OFFBEAT = [0, 0, 0.7, 0, 0, 0, 0.65, 0, 0, 0, 0.72, 0, 0, 0, 0.68, 0];
const COMP_POP_SYNC = [0.75, 0, 0, 0.55, 0, 0, 0.7, 0, 0, 0.5, 0.65, 0, 0, 0.55, 0, 0.45];
const COMP_RHODES = [0.7, 0, 0, 0, 0, 0, 0.5, 0, 0, 0.45, 0, 0, 0.6, 0, 0, 0];
const COMP_PUNK_CHUG = [0.85, 0.4, 0, 0.75, 0, 0.4, 0.8, 0, 0.85, 0.4, 0, 0.75, 0, 0.7, 0, 0.55];
const COMP_FANFARE = [0.85, 0, 0.5, 0.65, 0, 0, 0.75, 0, 0.8, 0, 0, 0.6, 0.7, 0, 0.75, 0];

const MAJ7 = [0, 4, 7, 11];
const MIN7 = [0, 3, 7, 10];
const DOM7 = [0, 4, 7, 10];
const ADD9 = [0, 4, 7, 14];
const MIN9 = [0, 3, 7, 14];
const SUS4 = [0, 5, 7, 12];
const POWER = [0, 7, 12];

function chord(
  root: number,
  intervals: number[],
  bassPattern: number[],
  compPattern: number[],
): BgmBarChord {
  return { root, intervals, bassPattern, compPattern };
}

function makeArp(chords: BgmBarChord[], bars: number, pattern: number[]): Array<number | null> {
  const out: Array<number | null> = [];
  for (let b = 0; b < bars; b++) {
    const ch = chords[b % chords.length];
    for (let s = 0; s < 16; s++) {
      const idx = pattern[s];
      if (idx < 0) {
        out.push(null);
      } else {
        const iv = ch.intervals[idx % ch.intervals.length];
        out.push(ch.root + 12 + iv + (idx >= ch.intervals.length ? 12 : 0));
      }
    }
  }
  return out;
}

// ============================================================================
// 1. TITLE: "Campus Splash Overture" (124 BPM, F Major, 24 bars: A - A' - B - C)
// ============================================================================
const TITLE_CHORDS_A: BgmBarChord[] = [
  chord(F3, ADD9, BASS_BOUNCE_POP, COMP_POP_SYNC),  // Fadd9
  chord(C3, DOM7, BASS_BOUNCE_POP, COMP_POP_SYNC),  // C7
  chord(D3, MIN7, BASS_DRIVE_8TH, COMP_POP_SYNC),   // Dm7
  chord(Bb3 - 12, MAJ7, BASS_WALK_TURN, COMP_OFFBEAT), // Bbmaj7
];
const TITLE_CHORDS_B: BgmBarChord[] = [
  chord(Bb3 - 12, MAJ7, BASS_DRIVE_8TH, COMP_OFFBEAT), // Bbmaj7
  chord(C3, ADD9, BASS_DRIVE_8TH, COMP_OFFBEAT),       // Cadd9
  chord(A3 - 12, MIN7, BASS_BOUNCE_POP, COMP_POP_SYNC),// Am7
  chord(D3, MIN7, BASS_BOUNCE_POP, COMP_POP_SYNC),     // Dm7
  chord(G3 - 12, MIN7, BASS_DRIVE_8TH, COMP_OFFBEAT),  // Gm7
  chord(A3 - 12, MIN7, BASS_DRIVE_8TH, COMP_OFFBEAT),  // Am7
  chord(Bb3 - 12, MAJ7, BASS_OCTAVE_PUNK, COMP_POP_SYNC), // Bbmaj7
  chord(C3, SUS4, BASS_WALK_TURN, COMP_FANFARE),       // Csus4
];
const TITLE_CHORDS_C: BgmBarChord[] = [
  chord(F3, MAJ7, BASS_DRIVE_8TH, COMP_FANFARE),
  chord(G3 - 12, MIN7, BASS_DRIVE_8TH, COMP_FANFARE),
  chord(A3 - 12, MIN7, BASS_BOUNCE_POP, COMP_OFFBEAT),
  chord(C3, DOM7, BASS_WALK_TURN, COMP_FANFARE),
];

const TITLE_LEAD_A: Array<number | null> = [
  // Bar 1 (F)
  C5, null, A4, null, F4, null, G4, A4, null, C5, null, D5, C5, null, A4, null,
  // Bar 2 (C)
  G4, null, E4, null, G4, null, A4, Bb4, null, A4, G4, null, E4, null, G4, null,
  // Bar 3 (Dm)
  F4, null, A4, null, D5, null, C5, A4, null, F4, G4, null, A4, null, C5, null,
  // Bar 4 (Bb -> turnaround)
  D5, null, C5, Bb4, null, A4, G4, null, F4, null, G4, A4, Bb4, null, C5, null,
];

const TITLE_LEAD_A2: Array<number | null> = [
  // Bar 5
  F5, null, C5, null, A4, null, G4, A4, null, C5, D5, null, F5, null, D5, null,
  // Bar 6
  E5, null, C5, null, G4, null, A4, Bb4, null, C5, null, Bb4, A4, null, G4, null,
  // Bar 7
  A4, null, D5, null, F5, null, E5, D5, null, C5, null, A4, D5, null, E5, null,
  // Bar 8
  F5, null, D5, C5, null, Bb4, A4, null, G4, null, A4, Bb4, C5, null, D5, E5,
];

const TITLE_LEAD_B: Array<number | null> = [
  // Bar 9-12 soaring bridge
  D5, null, null, F5, null, D5, C5, Bb4, null, C5, D5, null, Bb4, null, null, null,
  E5, null, null, G5, null, E5, D5, C5, null, D5, E5, null, C5, null, null, null,
  C5, null, E5, null, A5, null, G5, E5, null, D5, C5, null, A4, null, C5, null,
  D5, null, F5, null, E5, null, D5, A4, null, D5, null, E5, F5, null, D5, null,
  // Bar 13-16 climb
  Bb4, null, D5, null, G5, null, F5, D5, null, Bb4, C5, D5, F5, null, D5, null,
  C5, null, E5, null, A5, null, G5, E5, null, C5, D5, E5, G5, null, E5, null,
  F5, null, G5, null, F5, D5, C5, Bb4, null, D5, F5, null, G5, null, A5, null,
  G5, null, E5, C5, G5, null, F5, E5, D5, null, C5, null, G4, A4, Bb4, C5,
];

const TITLE_LEAD_C: Array<number | null> = [
  A5, null, F5, null, C5, null, A4, C5, F5, null, E5, null, D5, null, C5, null,
  D5, null, Bb4, null, G4, null, Bb4, D5, G5, null, F5, null, E5, null, D5, null,
  E5, null, C5, null, A4, null, C5, E5, A5, null, G5, null, F5, null, E5, null,
  G5, null, E5, C5, G4, null, C5, E5, G5, null, F5, E5, D5, null, C5, null,
];

// ============================================================================
// 2. LOBBY: "Locker Room Groove" (106 BPM, Eb Major / C Minor, 20 bars: A - B - A' - C)
// ============================================================================
const LOBBY_CHORDS_A: BgmBarChord[] = [
  chord(C3, MIN9, BASS_CHILL_SYNC, COMP_RHODES),   // Cm9
  chord(F3, DOM7, BASS_CHILL_SYNC, COMP_RHODES),   // F9
  chord(Bb3 - 12, MAJ7, BASS_CHILL_SYNC, COMP_RHODES), // Bbmaj7
  chord(G3 - 12, MIN7, BASS_WALK_TURN, COMP_RHODES),   // Gm7
];
const LOBBY_CHORDS_B: BgmBarChord[] = [
  chord(Ab3 - 12, MAJ7, BASS_CHILL_SYNC, COMP_OFFBEAT), // Abmaj7
  chord(Bb3 - 12, DOM7, BASS_CHILL_SYNC, COMP_OFFBEAT), // Bb7
  chord(G3 - 12, MIN7, BASS_CHILL_SYNC, COMP_RHODES),   // Gm7
  chord(C3, MIN7, BASS_BOUNCE_POP, COMP_OFFBEAT),       // Cm7
  chord(F3, MIN7, BASS_CHILL_SYNC, COMP_RHODES),        // Fm7
  chord(Bb3 - 12, SUS4, BASS_CHILL_SYNC, COMP_OFFBEAT), // Bbsus4
  chord(Eb3, MAJ7, BASS_BOUNCE_POP, COMP_RHODES),       // Ebmaj7
  chord(G3 - 12, DOM7, BASS_WALK_TURN, COMP_OFFBEAT),   // G7
];

const LOBBY_LEAD_A: Array<number | null> = [
  G4, null, Bb4, C5, null, Eb5, null, D5, C5, null, Bb4, G4, null, null, F4, null,
  A4, null, C5, Eb5, null, D5, C5, null, A4, null, G4, null, F4, null, null, null,
  D5, null, Bb4, F4, null, G4, Bb4, D5, null, C5, Bb4, null, A4, null, G4, null,
  Bb4, null, G4, D4, null, F4, G4, Bb4, null, A4, G4, null, D4, null, F4, G4,
];

const LOBBY_LEAD_B: Array<number | null> = [
  C5, null, Eb5, G5, null, F5, Eb5, null, C5, null, Bb4, Ab4, null, null, G4, null,
  D5, null, F5, Ab5, null, G5, F5, null, D5, null, C5, Bb4, null, null, F4, null,
  Bb4, null, D5, F5, null, D5, Bb4, G4, null, Bb4, D5, null, F5, null, D5, null,
  Eb5, null, C5, G4, null, Bb4, C5, Eb5, null, D5, C5, null, G4, null, null, null,
  Ab4, null, C5, Eb5, null, G5, F5, Eb5, null, C5, Ab4, null, F4, null, G4, Ab4,
  Bb4, null, D5, F5, null, Eb5, D5, C5, null, Bb4, C5, D5, F5, null, D5, null,
  G5, null, Eb5, Bb4, null, G4, Bb4, Eb5, null, D5, Bb4, null, G4, null, Bb4, null,
  D5, null, B4, G4, null, F4, G4, B4, D5, null, F5, D5, B4, null, G4, null,
];

// ============================================================================
// 3. BATTLE: "Ink Rush! Turf Anthem" (148 BPM, E minor, 32 bars: A - B - C - D)
// ============================================================================
const BATTLE_CHORDS_A: BgmBarChord[] = [
  chord(E3, POWER, BASS_OCTAVE_PUNK, COMP_PUNK_CHUG),
  chord(C3, POWER, BASS_OCTAVE_PUNK, COMP_PUNK_CHUG),
  chord(D3, POWER, BASS_DRIVE_8TH, COMP_PUNK_CHUG),
  chord(B3 - 12, MIN7, BASS_WALK_TURN, COMP_PUNK_CHUG),
  chord(E3, POWER, BASS_OCTAVE_PUNK, COMP_PUNK_CHUG),
  chord(G3 - 12, ADD9, BASS_DRIVE_8TH, COMP_PUNK_CHUG),
  chord(A3 - 12, MIN7, BASS_OCTAVE_PUNK, COMP_PUNK_CHUG),
  chord(B3 - 12, SUS4, BASS_WALK_TURN, COMP_FANFARE),
];
const BATTLE_CHORDS_B: BgmBarChord[] = [
  chord(C3, MAJ7, BASS_DRIVE_8TH, COMP_OFFBEAT),
  chord(D3, ADD9, BASS_DRIVE_8TH, COMP_OFFBEAT),
  chord(E3, MIN7, BASS_OCTAVE_PUNK, COMP_PUNK_CHUG),
  chord(G3 - 12, ADD9, BASS_BOUNCE_POP, COMP_OFFBEAT),
  chord(C3, MAJ7, BASS_DRIVE_8TH, COMP_OFFBEAT),
  chord(A3 - 12, MIN7, BASS_DRIVE_8TH, COMP_OFFBEAT),
  chord(B3 - 12, MIN7, BASS_OCTAVE_PUNK, COMP_PUNK_CHUG),
  chord(B3 - 12, DOM7, BASS_WALK_TURN, COMP_FANFARE),
];
const BATTLE_CHORDS_C: BgmBarChord[] = [
  chord(A3 - 12, MIN9, BASS_CHILL_SYNC, COMP_OFFBEAT),
  chord(B3 - 12, MIN7, BASS_CHILL_SYNC, COMP_OFFBEAT),
  chord(C3, MAJ7, BASS_DRIVE_8TH, COMP_OFFBEAT),
  chord(D3, SUS4, BASS_DRIVE_8TH, COMP_OFFBEAT),
  chord(E3, MIN7, BASS_DRIVE_8TH, COMP_POP_SYNC),
  chord(F3 + 1, MIN7, BASS_DRIVE_8TH, COMP_POP_SYNC),
  chord(G3 - 12, ADD9, BASS_OCTAVE_PUNK, COMP_PUNK_CHUG),
  chord(B3 - 12, SUS4, BASS_WALK_TURN, COMP_FANFARE),
];

const BATTLE_LEAD_A: Array<number | null> = [
  // Energetic Splatoon-style call & response riff
  E5, null, B4, E5, G5, null, Fs5, E5, null, D5, E5, null, B4, null, null, null,
  C5, null, E5, G5, null, E5, D5, C5, null, B4, C5, null, G4, null, null, null,
  D5, null, A4, D5, Fs5, null, E5, D5, null, C5, D5, null, A4, null, D5, null,
  B4, null, D5, Fs5, null, G5, Fs5, D5, B4, null, Fs5, null, E5, null, D5, null,
  // Bars 5-8 answered an octave higher / brighter
  E5, null, G5, A5, B5, null, A5, G5, null, E5, G5, null, B5, null, null, null,
  G5, null, D5, B4, G5, null, Fs5, D5, null, B4, D5, G5, A5, null, G5, null,
  A5, null, E5, C5, A4, null, C5, E5, A5, null, G5, E5, D5, null, C5, null,
  B4, null, Fs5, null, A5, null, G5, Fs5, E5, null, D5, null, B4, null, D5, E5,
];

const BATTLE_LEAD_B: Array<number | null> = [
  // Chorus hook!
  G5, null, E5, G5, C6, null, B5, G5, null, E5, G5, null, E5, null, C5, null,
  A5, null, Fs5, D5, A5, null, G5, Fs5, null, D5, Fs5, A5, B5, null, A5, null,
  B5, null, G5, E5, B4, null, E5, G5, B5, null, A5, G5, E5, null, B4, null,
  G5, null, D5, B4, D5, null, G5, A5, B5, null, A5, G5, Fs5, null, D5, null,
  G5, null, E5, C5, E5, null, G5, C6, null, B5, A5, G5, E5, null, G5, null,
  A5, null, E5, C5, A4, null, C5, E5, A5, null, B5, A5, G5, null, E5, null,
  Fs5, null, D5, B4, Fs5, null, E5, D5, B4, null, D5, Fs5, A5, null, Fs5, null,
  B5, null, A5, G5, Fs5, null, D5, B4, Fs5, null, G5, A5, B5, null, null, null,
];

const BATTLE_LEAD_C: Array<number | null> = [
  // Breakdown tension -> rising climb
  A4, null, C5, E5, null, null, A5, null, G5, null, E5, null, C5, null, null, null,
  B4, null, D5, Fs5, null, null, B5, null, A5, null, Fs5, null, D5, null, null, null,
  C5, null, E5, G5, C6, null, B5, G5, E5, null, G5, C6, B5, null, G5, null,
  D5, null, Fs5, A5, D5, Fs5, A5, D5, A5, null, G5, Fs5, D5, null, A4, null,
  E5, null, G5, B5, E5, G5, B5, E5, B5, null, A5, G5, E5, null, B4, null,
  Fs5, null, A5, Cs5, Fs5, A5, Cs5, Fs5, Cs5, null, B5, A5, Fs5, null, Cs5, null,
  G5, null, B5, D5, G5, B5, D5, G5, A5, null, B5, A5, G5, null, D5, null,
  B5, B5, null, A5, B5, null, A5, G5, Fs5, E5, D5, Cs5, B4, null, E5, Fs5,
];

function transposeNotes(arr: Array<number | null>, semitones: number): Array<number | null> {
  return arr.map((n) => (n === null ? null : n + semitones));
}

function transposeChords(arr: BgmBarChord[], semitones: number): BgmBarChord[] {
  return arr.map((c) => ({ ...c, root: c.root + semitones }));
}

// ============================================================================
// 5. VICTORY & DEFEAT (16 bars each)
// ============================================================================
const VICTORY_CHORDS_A: BgmBarChord[] = [
  chord(C3, MAJ7, BASS_BOUNCE_POP, COMP_FANFARE),
  chord(G3 - 12, ADD9, BASS_BOUNCE_POP, COMP_FANFARE),
  chord(A3 - 12, MIN7, BASS_DRIVE_8TH, COMP_POP_SYNC),
  chord(F3, MAJ7, BASS_WALK_TURN, COMP_FANFARE),
  chord(D3, MIN7, BASS_BOUNCE_POP, COMP_POP_SYNC),
  chord(G3 - 12, DOM7, BASS_DRIVE_8TH, COMP_FANFARE),
  chord(E3, MIN7, BASS_BOUNCE_POP, COMP_POP_SYNC),
  chord(G3 - 12, SUS4, BASS_WALK_TURN, COMP_FANFARE),
];

const VICTORY_LEAD_A: Array<number | null> = [
  C5, null, E5, G5, C6, null, null, G5, A5, null, G5, E5, C5, null, E5, G5,
  B5, null, G5, D5, B4, null, D5, G5, A5, null, G5, D5, B4, null, G4, null,
  A5, null, E5, C5, A4, null, C5, E5, G5, null, E5, C5, A4, null, C5, null,
  F5, null, A5, C6, null, A5, F5, C5, D5, null, F5, A5, G5, null, D5, null,
  F5, null, D5, A4, D5, null, F5, A5, G5, null, F5, D5, C5, null, A4, null,
  G5, null, D5, B4, G4, null, B4, D5, F5, null, E5, D5, B4, null, G4, null,
  E5, null, G5, B5, E5, null, G5, B5, A5, null, G5, E5, B4, null, E5, null,
  G5, null, A5, B5, C6, null, B5, G5, A5, null, G5, E5, D5, null, G4, null,
];

const DEFEAT_CHORDS_A: BgmBarChord[] = [
  chord(A3 - 12, MIN9, BASS_CHILL_SYNC, COMP_RHODES),
  chord(F3, MAJ7, BASS_CHILL_SYNC, COMP_RHODES),
  chord(C3, MAJ7, BASS_CHILL_SYNC, COMP_OFFBEAT),
  chord(G3 - 12, ADD9, BASS_WALK_TURN, COMP_RHODES),
  chord(D3, MIN7, BASS_CHILL_SYNC, COMP_RHODES),
  chord(E3, MIN7, BASS_CHILL_SYNC, COMP_RHODES),
  chord(F3, MAJ7, BASS_CHILL_SYNC, COMP_OFFBEAT),
  chord(G3 - 12, SUS4, BASS_WALK_TURN, COMP_RHODES),
];

const DEFEAT_LEAD_A: Array<number | null> = [
  E5, null, C5, A4, null, null, G4, A4, C5, null, B4, A4, G4, null, null, null,
  A4, null, C5, E5, null, D5, C5, A4, G4, null, F4, null, E4, null, null, null,
  G4, null, C5, E5, null, D5, C5, G4, E5, null, D5, C5, G4, null, null, null,
  D5, null, B4, G4, null, A4, B4, D5, C5, null, B4, A4, G4, null, null, null,
  F5, null, D5, A4, null, C5, D5, F5, E5, null, D5, C5, A4, null, null, null,
  E5, null, B4, G4, null, A4, B4, E5, D5, null, B4, G4, E4, null, null, null,
  A4, null, C5, F5, null, E5, C5, A4, C5, null, E5, A5, G5, null, E5, null,
  D5, null, B4, G4, null, B4, D5, G5, F5, null, E5, D5, B4, null, G4, null,
];

const BGM_TRACK_SPECS: Record<BgmTrackId, BgmTrackSpec> = {
  title: {
    id: 'title',
    title: 'Campus Splash Overture',
    bpm: 124,
    swing: 0.04,
    leadWave: 'triangle',
    bassWave: 'triangle',
    chordWave: 'sine',
    sections: [
      {
        name: 'A_intro_verse',
        bars: 4,
        chords: TITLE_CHORDS_A,
        lead: TITLE_LEAD_A,
        counter: makeArp(TITLE_CHORDS_A, 4, [0, -1, 1, -1, 2, -1, 3, -1, 0, -1, 2, -1, 3, -1, 1, -1]),
        drumStyle: 'pop',
        fillOnLastBar: true,
        intensity: 0.85,
      },
      {
        name: 'A2_lift',
        bars: 4,
        chords: TITLE_CHORDS_A,
        lead: TITLE_LEAD_A2,
        counter: makeArp(TITLE_CHORDS_A, 4, [0, 1, 2, 3, 2, 1, 0, -1, 0, 2, 3, 4, 3, 2, 1, -1]),
        drumStyle: 'pop',
        fillOnLastBar: true,
        intensity: 0.95,
      },
      {
        name: 'B_bridge',
        bars: 8,
        chords: TITLE_CHORDS_B,
        lead: TITLE_LEAD_B,
        counter: makeArp(TITLE_CHORDS_B, 8, [0, -1, 2, 3, 4, -1, 2, 1, 0, -1, 2, 3, 4, 2, 1, 0]),
        drumStyle: 'pop',
        fillOnLastBar: true,
        intensity: 1.0,
      },
      {
        name: 'C_turnaround',
        bars: 4,
        chords: TITLE_CHORDS_C,
        lead: TITLE_LEAD_C,
        counter: makeArp(TITLE_CHORDS_C, 4, [0, 2, 3, 4, 3, 2, 1, 2, 0, 2, 3, 4, 5, 4, 3, 2]),
        drumStyle: 'fanfare',
        fillOnLastBar: true,
        intensity: 1.08,
      },
    ],
  },
  lobby: {
    id: 'lobby',
    title: 'Locker Room Groove',
    bpm: 106,
    swing: 0.08,
    leadWave: 'sine',
    bassWave: 'triangle',
    chordWave: 'triangle',
    sections: [
      {
        name: 'A_chill_groove',
        bars: 4,
        chords: LOBBY_CHORDS_A,
        lead: LOBBY_LEAD_A,
        counter: makeArp(LOBBY_CHORDS_A, 4, [0, -1, -1, 2, -1, 3, -1, -1, 1, -1, -1, 3, -1, 2, -1, -1]),
        drumStyle: 'chill',
        fillOnLastBar: true,
        intensity: 0.82,
      },
      {
        name: 'B_lounge_bridge',
        bars: 8,
        chords: LOBBY_CHORDS_B,
        lead: LOBBY_LEAD_B,
        counter: makeArp(LOBBY_CHORDS_B, 8, [0, -1, 1, -1, 2, -1, 3, -1, 2, -1, 1, -1, 0, -1, 2, -1]),
        drumStyle: 'chill',
        fillOnLastBar: true,
        intensity: 0.92,
      },
      {
        name: 'A2_harmony_variation',
        bars: 4,
        chords: LOBBY_CHORDS_A,
        lead: transposeNotes(LOBBY_LEAD_A, 12),
        counter: makeArp(LOBBY_CHORDS_A, 4, [2, -1, 3, -1, 4, -1, 2, -1, 3, -1, 2, -1, 1, -1, 0, -1]),
        drumStyle: 'chill',
        fillOnLastBar: true,
        intensity: 0.88,
      },
    ],
  },
  battle: {
    id: 'battle',
    title: 'Ink Rush! Turf Anthem',
    bpm: 148,
    swing: 0.02,
    leadWave: 'sawtooth',
    bassWave: 'sawtooth',
    chordWave: 'square',
    sections: [
      {
        name: 'A_main_riff',
        bars: 8,
        chords: BATTLE_CHORDS_A,
        lead: BATTLE_LEAD_A,
        counter: makeArp(BATTLE_CHORDS_A, 8, [0, -1, 1, -1, 2, -1, 1, -1, 0, -1, 1, -1, 2, 1, 0, -1]),
        drumStyle: 'punk',
        fillOnLastBar: true,
        intensity: 0.95,
      },
      {
        name: 'B_chorus_rush',
        bars: 8,
        chords: BATTLE_CHORDS_B,
        lead: BATTLE_LEAD_B,
        counter: makeArp(BATTLE_CHORDS_B, 8, [0, 1, 2, 3, 2, 1, 2, 3, 0, 1, 2, 3, 4, 3, 2, 1]),
        drumStyle: 'punk',
        fillOnLastBar: true,
        intensity: 1.08,
      },
      {
        name: 'C_breakdown_climb',
        bars: 8,
        chords: BATTLE_CHORDS_C,
        lead: BATTLE_LEAD_C,
        counter: makeArp(BATTLE_CHORDS_C, 8, [0, 1, 2, 3, 0, 1, 2, 3, 0, 2, 3, 4, 3, 2, 1, 0]),
        drumStyle: 'pop',
        fillOnLastBar: true,
        intensity: 0.92,
      },
    ],
  },
  climax: {
    id: 'climax',
    title: 'Last 30s! Overtime Fever',
    bpm: 162,
    swing: 0.0,
    leadWave: 'sawtooth',
    bassWave: 'sawtooth',
    chordWave: 'square',
    sections: [
      {
        name: 'A_fever_chorus',
        bars: 8,
        chords: transposeChords(BATTLE_CHORDS_B, 2),
        lead: transposeNotes(BATTLE_LEAD_B, 2),
        counter: makeArp(transposeChords(BATTLE_CHORDS_B, 2), 8, [0, 2, 3, 4, 3, 2, 1, 2, 0, 2, 3, 4, 5, 4, 3, 2]),
        drumStyle: 'turbo',
        fillOnLastBar: true,
        intensity: 1.12,
      },
      {
        name: 'B_fever_riff',
        bars: 8,
        chords: transposeChords(BATTLE_CHORDS_A, 2),
        lead: transposeNotes(BATTLE_LEAD_A, 2),
        counter: makeArp(transposeChords(BATTLE_CHORDS_A, 2), 8, [0, 1, 2, 0, 1, 2, 1, 2, 0, 1, 2, 3, 2, 1, 2, 3]),
        drumStyle: 'turbo',
        fillOnLastBar: true,
        intensity: 1.15,
      },
    ],
  },
  victory: {
    id: 'victory',
    title: "Winner's Podium",
    bpm: 132,
    swing: 0.04,
    leadWave: 'triangle',
    bassWave: 'triangle',
    chordWave: 'sine',
    sections: [
      {
        name: 'A_fanfare',
        bars: 8,
        chords: VICTORY_CHORDS_A,
        lead: VICTORY_LEAD_A,
        counter: makeArp(VICTORY_CHORDS_A, 8, [0, -1, 1, 2, 3, -1, 2, 1, 0, -1, 2, 3, 4, -1, 3, 2]),
        drumStyle: 'fanfare',
        fillOnLastBar: true,
        intensity: 1.0,
      },
      {
        name: 'B_celebration_octave',
        bars: 8,
        chords: VICTORY_CHORDS_A,
        lead: transposeNotes(VICTORY_LEAD_A, 12),
        counter: makeArp(VICTORY_CHORDS_A, 8, [0, 1, 2, 3, 4, 3, 2, 1, 0, 2, 3, 4, 5, 4, 3, 2]),
        drumStyle: 'pop',
        fillOnLastBar: true,
        intensity: 1.05,
      },
    ],
  },
  defeat: {
    id: 'defeat',
    title: 'Next Match Spirit',
    bpm: 112,
    swing: 0.06,
    leadWave: 'sine',
    bassWave: 'triangle',
    chordWave: 'sine',
    sections: [
      {
        name: 'A_reflective',
        bars: 8,
        chords: DEFEAT_CHORDS_A,
        lead: DEFEAT_LEAD_A,
        counter: makeArp(DEFEAT_CHORDS_A, 8, [0, -1, -1, 2, -1, 3, -1, -1, 1, -1, 2, -1, 3, -1, -1, -1]),
        drumStyle: 'outro',
        fillOnLastBar: true,
        intensity: 0.8,
      },
      {
        name: 'B_hopeful_octave',
        bars: 8,
        chords: DEFEAT_CHORDS_A,
        lead: transposeNotes(DEFEAT_LEAD_A, 12),
        counter: makeArp(DEFEAT_CHORDS_A, 8, [0, -1, 1, -1, 2, -1, 3, -1, 2, -1, 1, -1, 0, -1, 2, -1]),
        drumStyle: 'chill',
        fillOnLastBar: true,
        intensity: 0.88,
      },
    ],
  },
};

const COMPILED_CACHE = new Map<BgmTrackId, CompiledBgmTrack>();

function getDrumHitForStep(
  style: BgmSection['drumStyle'],
  stepInBar: number,
  isFillBar: boolean,
): { kick: number; snare: number; hat: number; tomNote: number | null } {
  if (isFillBar && stepInBar >= 10) {
    // Expressive tom + snare fill at the end of 4/8 bar sections
    const fillMap: Record<number, { k: number; s: number; tom: number | null }> = {
      10: { k: 0, s: 0.65, tom: 165 },
      11: { k: 0, s: 0.4, tom: 150 },
      12: { k: 0.7, s: 0.85, tom: 135 },
      13: { k: 0, s: 0.5, tom: 120 },
      14: { k: 0, s: 0.95, tom: 105 },
      15: { k: 0.4, s: 1.0, tom: null },
    };
    const f = fillMap[stepInBar] ?? { k: 0, s: 0.5, tom: null };
    return { kick: f.k, snare: f.s, hat: stepInBar === 15 ? 0.9 : 0, tomNote: f.tom };
  }

  switch (style) {
    case 'turbo':
      return {
        kick: stepInBar % 4 === 0 ? 1.0 : stepInBar === 14 ? 0.65 : 0,
        snare: stepInBar === 4 || stepInBar === 12 ? 0.95 : stepInBar === 15 ? 0.45 : 0,
        hat: stepInBar % 2 === 0 ? 0.65 : stepInBar === 14 ? 0.95 : 0.45,
        tomNote: null,
      };
    case 'punk':
      return {
        kick:
          stepInBar === 0 || stepInBar === 6 || stepInBar === 8 || stepInBar === 10
            ? 0.95
            : 0,
        snare: stepInBar === 4 || stepInBar === 12 ? 0.92 : stepInBar === 15 ? 0.35 : 0,
        hat: stepInBar % 2 === 0 ? 0.6 : stepInBar === 14 ? 0.9 : 0.25,
        tomNote: null,
      };
    case 'chill':
    case 'outro':
      return {
        kick: stepInBar === 0 || stepInBar === 7 || stepInBar === 10 ? 0.8 : 0,
        snare: stepInBar === 4 || stepInBar === 12 ? 0.65 : stepInBar === 9 ? 0.25 : 0,
        hat: stepInBar % 2 === 0 ? 0.42 : stepInBar === 14 ? 0.85 : 0.22,
        tomNote: null,
      };
    case 'fanfare':
      return {
        kick: stepInBar === 0 || stepInBar === 6 || stepInBar === 8 || stepInBar === 11 ? 0.95 : 0,
        snare:
          stepInBar === 4 || stepInBar === 12 || stepInBar === 14
            ? 0.85
            : stepInBar === 15
              ? 0.5
              : 0,
        hat: stepInBar % 2 === 0 ? 0.55 : 0.3,
        tomNote: null,
      };
    case 'pop':
    default:
      return {
        kick: stepInBar === 0 || stepInBar === 3 || stepInBar === 8 || stepInBar === 10 ? 0.9 : 0,
        snare: stepInBar === 4 || stepInBar === 12 ? 0.85 : 0,
        hat: stepInBar % 2 === 0 ? 0.5 : stepInBar === 14 ? 0.88 : 0.2,
        tomNote: null,
      };
  }
}

export function compileBgmTrack(trackId: BgmTrackId): CompiledBgmTrack {
  const cached = COMPILED_CACHE.get(trackId);
  if (cached) return cached;

  const spec = BGM_TRACK_SPECS[trackId];
  const steps: CompiledBgmStep[] = [];
  let globalBar = 0;

  spec.sections.forEach((sec, sectionIndex) => {
    for (let b = 0; b < sec.bars; b++) {
      const ch = sec.chords[b % sec.chords.length];
      const isFillBar = sec.fillOnLastBar && b === sec.bars - 1;
      for (let s = 0; s < 16; s++) {
        const secStep = b * 16 + s;
        const bassOff = ch.bassPattern[s] ?? -1;
        const bassNote = bassOff >= 0 ? ch.root + bassOff : null;
        const leadNote = sec.lead[secStep] ?? null;
        const counterNote = sec.counter ? (sec.counter[secStep] ?? null) : null;
        const drum = getDrumHitForStep(sec.drumStyle, s, isFillBar);
        steps.push({
          stepIndex: steps.length,
          barIndex: globalBar,
          stepInBar: s,
          sectionIndex,
          sectionName: sec.name,
          intensity: sec.intensity,
          chordNotes: ch.intervals.map((iv) => ch.root + 12 + iv),
          compVel: ch.compPattern[s] ?? 0,
          bassNote,
          leadNote,
          counterNote,
          kick: drum.kick,
          snare: drum.snare,
          hat: drum.hat,
          crash: b === 0 && s === 0,
          tomNote: drum.tomNote,
        });
      }
      globalBar++;
    }
  });

  const compiled: CompiledBgmTrack = {
    spec,
    totalBars: globalBar,
    totalSteps: steps.length,
    stepDurationSec: 60 / spec.bpm / 4,
    steps,
  };
  COMPILED_CACHE.set(trackId, compiled);
  return compiled;
}

export function getOrCreateNoiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * 0.45);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 0x13579bdf;
  for (let i = 0; i < length; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    data[i] = (seed / 0xffffffff) * 2 - 1;
  }
  return buffer;
}

export function scheduleBgmStep(
  ctx: BaseAudioContext,
  destination: AudioNode,
  noiseBuffer: AudioBuffer,
  track: CompiledBgmTrack,
  step: CompiledBgmStep,
  when: number,
): void {
  const stepDur = track.stepDurationSec;
  const swingOffset = step.stepInBar % 2 === 1 ? stepDur * track.spec.swing : 0;
  const t = Math.max(0, when + swingOffset);
  const inten = step.intensity;

  // 1. Kick drum
  if (step.kick > 0) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.09);
    g.gain.setValueAtTime(0.22 * step.kick * inten, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    osc.connect(g);
    g.connect(destination);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  // 2. Snare drum
  if (step.snare > 0) {
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1950, t);
    bp.Q.setValueAtTime(0.85, t);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.11 * step.snare * inten, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    noise.connect(bp);
    bp.connect(ng);
    ng.connect(destination);
    noise.start(t);
    noise.stop(t + 0.13);

    const body = ctx.createOscillator();
    const bg = ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(185, t);
    body.frequency.exponentialRampToValueAtTime(110, t + 0.06);
    bg.gain.setValueAtTime(0.08 * step.snare * inten, t);
    bg.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
    body.connect(bg);
    bg.connect(destination);
    body.start(t);
    body.stop(t + 0.085);
  }

  // 3. Hi-hat / Crash
  if (step.hat > 0 || step.crash) {
    const isOpen = step.crash || step.hat >= 0.82;
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(step.crash ? 5200 : 7200, t);
    const hg = ctx.createGain();
    const amp = step.crash ? 0.095 : 0.045 * step.hat * inten;
    const decay = step.crash ? 0.38 : isOpen ? 0.14 : 0.045;
    hg.gain.setValueAtTime(amp, t);
    hg.gain.exponentialRampToValueAtTime(0.0008, t + decay);
    noise.connect(hp);
    hp.connect(hg);
    hg.connect(destination);
    noise.start(t);
    noise.stop(t + decay + 0.02);
  }

  // 4. Tom fill
  if (step.tomNote) {
    const tom = ctx.createOscillator();
    const tg = ctx.createGain();
    tom.type = 'sine';
    tom.frequency.setValueAtTime(step.tomNote, t);
    tom.frequency.exponentialRampToValueAtTime(step.tomNote * 0.62, t + 0.11);
    tg.gain.setValueAtTime(0.11 * inten, t);
    tg.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    tom.connect(tg);
    tg.connect(destination);
    tom.start(t);
    tom.stop(t + 0.13);
  }

  // 5. Bassline (with low-pass filter so saw/triangle stays warm and punchy)
  if (step.bassNote !== null) {
    const bass = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const bg = ctx.createGain();
    bass.type = track.spec.bassWave;
    bass.frequency.setValueAtTime(midiToFreq(step.bassNote), t);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(track.spec.bassWave === 'sawtooth' ? 760 : 1200, t);
    filter.frequency.exponentialRampToValueAtTime(340, t + stepDur * 1.4);
    bg.gain.setValueAtTime(0.11 * inten, t);
    bg.gain.exponentialRampToValueAtTime(0.001, t + stepDur * 1.55);
    bass.connect(filter);
    filter.connect(bg);
    bg.connect(destination);
    bass.start(t);
    bass.stop(t + stepDur * 1.6);
  }

  // 6. Chords / Comp stabs (triad/7th filtered softly)
  if (step.compVel > 0 && step.chordNotes.length > 0) {
    const chordFilter = ctx.createBiquadFilter();
    chordFilter.type = 'lowpass';
    chordFilter.frequency.setValueAtTime(2200, t);
    const cg = ctx.createGain();
    const compDur = stepDur * 1.85;
    cg.gain.setValueAtTime(0.032 * step.compVel * inten, t);
    cg.gain.exponentialRampToValueAtTime(0.0008, t + compDur);
    chordFilter.connect(cg);
    cg.connect(destination);

    const maxVoices = Math.min(3, step.chordNotes.length);
    for (let i = 0; i < maxVoices; i++) {
      const osc = ctx.createOscillator();
      osc.type = track.spec.chordWave;
      osc.frequency.setValueAtTime(midiToFreq(step.chordNotes[i]), t);
      osc.connect(chordFilter);
      osc.start(t);
      osc.stop(t + compDur + 0.02);
    }
  }

  // 7. Lead Melody (dual-detuned voice for lushness without harshness)
  if (step.leadNote !== null) {
    const freq = midiToFreq(step.leadNote);
    const leadDur = stepDur * 1.9;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(track.spec.leadWave === 'sawtooth' ? 3200 : 4200, t);
    const lg = ctx.createGain();
    lg.gain.setValueAtTime(0.001, t);
    lg.gain.linearRampToValueAtTime(0.075 * inten, t + 0.012);
    lg.gain.exponentialRampToValueAtTime(0.001, t + leadDur);
    filter.connect(lg);
    lg.connect(destination);

    const oscA = ctx.createOscillator();
    oscA.type = track.spec.leadWave;
    oscA.frequency.setValueAtTime(freq, t);
    oscA.connect(filter);
    oscA.start(t);
    oscA.stop(t + leadDur + 0.02);

    const oscB = ctx.createOscillator();
    oscB.type = 'triangle';
    oscB.frequency.setValueAtTime(freq * 1.0035, t);
    oscB.connect(filter);
    oscB.start(t);
    oscB.stop(t + leadDur + 0.02);
  }

  // 8. Counter-melody / sparkly arpeggio
  if (step.counterNote !== null) {
    const osc = ctx.createOscillator();
    const cg = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(midiToFreq(step.counterNote), t);
    cg.gain.setValueAtTime(0.032 * inten, t);
    cg.gain.exponentialRampToValueAtTime(0.0008, t + stepDur * 0.9);
    osc.connect(cg);
    cg.connect(destination);
    osc.start(t);
    osc.stop(t + stepDur * 0.95);
  }
}

export function renderBgmIntoOfflineContext(
  ctx: OfflineAudioContext,
  destination: AudioNode,
  durationSec: number,
  getTrackForMatchTime: (matchTimeSec: number) => BgmTrackId,
  playbackSpeed: number,
): void {
  const noiseBuffer = getOrCreateNoiseBuffer(ctx);
  let videoTime = 0;
  let stepCursor = 0;
  let activeTrackId: BgmTrackId | null = null;
  let activeCompiled: CompiledBgmTrack | null = null;

  while (videoTime < durationSec) {
    const matchTime = videoTime * playbackSpeed;
    const nextTrackId = getTrackForMatchTime(matchTime);
    if (nextTrackId !== activeTrackId || !activeCompiled) {
      activeTrackId = nextTrackId;
      activeCompiled = compileBgmTrack(nextTrackId);
      stepCursor = 0;
    }
    const step = activeCompiled.steps[stepCursor % activeCompiled.totalSteps];
    scheduleBgmStep(ctx, destination, noiseBuffer, activeCompiled, step, videoTime);
    videoTime += activeCompiled.stepDurationSec;
    stepCursor++;
  }
}
