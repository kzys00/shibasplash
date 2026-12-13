import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { scheduleSfxCue } from './audio';
import { renderBgmIntoOfflineContext } from './bgm';
import { getReplayBgmTrackAtTime } from './replay';
import type { SceneController } from './SceneController';
import type {
  ReplayCameraMode,
  ReplayData,
  ReplayPlaybackSnapshot,
  ReplaySpeed,
} from './types';

export interface ReplayExportOptions {
  data: ReplayData;
  controller: SceneController;
  speed: ReplaySpeed;
  cameraMode: ReplayCameraMode;
  targetPlayerId: string;
  includeBgm: boolean;
  restoreTimeSec: number;
  width?: number;
  height?: number;
  fps?: number;
  signal?: AbortSignal;
  onProgress?: (fraction: number, stageLabel: string) => void;
}

export interface ReplayExportResult {
  blob: Blob;
  filename: string;
  mimeType: string;
  audioCodec: 'aac' | 'opus' | 'mediarecorder';
  durationSec: number;
}

const CAMERA_MODE_LABELS: Record<ReplayCameraMode, string> = {
  follow: '3人称追従',
  pov: '1人称POV',
  overhead: '上空俯瞰',
  orbit: 'シネマ周回',
};

export function formatReplayFilename(recordedAt = Date.now(), speed: ReplaySpeed = 1): string {
  const d = new Date(recordedAt);
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  const spdTag = speed === 1 ? '' : `-${speed}x`;
  return `shibakashiwa-replay-${stamp}${spdTag}.mp4`;
}

export function isValidMp4Buffer(bytes: Uint8Array): boolean {
  if (bytes.length < 12) return false;
  // ISO-BMFF starts with 4-byte box size followed by 'ftyp'
  return bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70;
}

export async function renderReplayAudioBuffer(
  data: ReplayData,
  outputDurationSec: number,
  speed: ReplaySpeed,
  includeBgm: boolean,
  sampleRate = 48000,
): Promise<AudioBuffer> {
  const totalSamples = Math.max(sampleRate, Math.ceil(outputDurationSec * sampleRate));
  const offline = new OfflineAudioContext(2, totalSamples, sampleRate);

  const limiter = offline.createDynamicsCompressor();
  limiter.threshold.value = -6;
  limiter.knee.value = 12;
  limiter.ratio.value = 6;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.15;
  limiter.connect(offline.destination);

  if (includeBgm) {
    const bgmGain = offline.createGain();
    bgmGain.gain.value = 0.54;
    bgmGain.connect(limiter);
    renderBgmIntoOfflineContext(
      offline,
      bgmGain,
      outputDurationSec,
      (matchSec) => getReplayBgmTrackAtTime(data, matchSec),
      speed,
    );
  }

  const sfxGain = offline.createGain();
  sfxGain.gain.value = 0.92;
  sfxGain.connect(limiter);

  const localMember = data.roster.find((r) => r.id === data.localPlayerId);
  const didWin = data.winner === (localMember?.team ?? 'orange');

  for (let i = 0; i < data.audioCues.length; i++) {
    const cue = data.audioCues[i];
    const when = cue.t / speed;
    if (when < 0 || when >= outputDurationSec) continue;
    const seedUnit = ((i * 37) % 100) / 100;
    scheduleSfxCue(offline, sfxGain, cue.kind, when, seedUnit, didWin);
  }

  return offline.startRendering();
}

function drawBroadcastOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  data: ReplayData,
  snap: ReplayPlaybackSnapshot,
  cameraMode: ReplayCameraMode,
  targetPlayerId: string,
  speed: ReplaySpeed,
): void {
  const palette = data.teamPalette;
  const total = Math.max(0.1, snap.orangePct + snap.cyanPct);
  const orangeRatio = snap.orangePct / total;

  // Top-center compact score bar
  const barW = Math.round(width * 0.44);
  const barX = Math.round((width - barW) * 0.5);
  const barY = 16;

  ctx.save();
  ctx.fillStyle = 'rgba(16, 32, 51, 0.88)';
  ctx.strokeStyle = '#102033';
  ctx.lineWidth = 3;
  roundRect(ctx, barX - 10, barY - 4, barW + 20, 48, 12);
  ctx.fill();
  ctx.stroke();

  // Team percentages + clock
  ctx.font = 'bold 14px sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = palette.orange.lightHex;
  ctx.textAlign = 'left';
  ctx.fillText(`${palette.orange.shortLabel} ${snap.orangePct.toFixed(1)}%`, barX, barY + 11);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  const rem = Math.max(0, Math.ceil(snap.timeRemaining));
  const mm = Math.floor(rem / 60);
  const ss = String(rem % 60).padStart(2, '0');
  ctx.fillText(`${mm}:${ss}`, barX + barW * 0.5, barY + 11);

  ctx.fillStyle = palette.cyan.lightHex;
  ctx.textAlign = 'right';
  ctx.fillText(`${snap.cyanPct.toFixed(1)}% ${palette.cyan.shortLabel}`, barX + barW, barY + 11);

  // Turf progress bar
  const trackY = barY + 24;
  const trackH = 12;
  ctx.fillStyle = '#24344d';
  roundRect(ctx, barX, trackY, barW, trackH, 6);
  ctx.fill();

  const orangeW = Math.max(4, Math.round(barW * orangeRatio));
  ctx.fillStyle = palette.orange.hex;
  roundRect(ctx, barX, trackY, orangeW, trackH, 6);
  ctx.fill();

  ctx.fillStyle = palette.cyan.hex;
  roundRect(ctx, barX + orangeW, trackY, Math.max(4, barW - orangeW), trackH, 6);
  ctx.fill();

  // Top-left REPLAY badge
  ctx.fillStyle = 'rgba(16, 32, 51, 0.88)';
  roundRect(ctx, 16, 16, 146, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#ff5a1f';
  ctx.beginPath();
  ctx.arc(31, 31, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`REPLAY  ${speed}x`, 44, 31);

  // Bottom-left stage & camera badge
  const targetMember = data.roster.find((r) => r.id === targetPlayerId);
  const focusText =
    cameraMode === 'overhead'
      ? `${data.stageName} · ${CAMERA_MODE_LABELS[cameraMode]}`
      : `${data.stageName} · ${CAMERA_MODE_LABELS[cameraMode]} (${targetMember?.name ?? ''})`;

  ctx.font = 'bold 13px sans-serif';
  const labelW = Math.min(width - 40, Math.max(220, ctx.measureText(focusText).width + 26));
  ctx.fillStyle = 'rgba(16, 32, 51, 0.82)';
  roundRect(ctx, 16, height - 42, labelW, 28, 8);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.fillText(focusText, 28, height - 28);
  ctx.restore();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

async function pickSupportedVideoConfig(width: number, height: number, fps: number) {
  if (typeof VideoEncoder === 'undefined') return null;
  const codecs = [
    'avc1.420028',
    'avc1.4d0028',
    'avc1.42001f',
    'avc1.640028',
    'avc1.42E01E',
  ];
  for (const codec of codecs) {
    try {
      const cfg: VideoEncoderConfig = {
        codec,
        width,
        height,
        bitrate: width >= 1200 ? 3_500_000 : 2_200_000,
        framerate: fps,
        avc: { format: 'avc' },
      };
      const support = await VideoEncoder.isConfigSupported(cfg);
      if (support.supported) {
        return support.config ?? cfg;
      }
    } catch {
      // try next profile
    }
  }
  return null;
}

async function pickSupportedAudioConfig(sampleRate = 48000): Promise<{
  muxCodec: 'aac' | 'opus';
  encoderConfig: AudioEncoderConfig;
} | null> {
  if (typeof AudioEncoder === 'undefined') return null;
  const candidates: Array<{ muxCodec: 'aac' | 'opus'; config: AudioEncoderConfig }> = [
    {
      muxCodec: 'aac',
      config: {
        codec: 'mp4a.40.2',
        sampleRate,
        numberOfChannels: 2,
        bitrate: 128_000,
      },
    },
    {
      muxCodec: 'opus',
      config: {
        codec: 'opus',
        sampleRate,
        numberOfChannels: 2,
        bitrate: 128_000,
      },
    },
  ];

  for (const cand of candidates) {
    try {
      const support = await AudioEncoder.isConfigSupported(cand.config);
      if (support.supported) {
        return {
          muxCodec: cand.muxCodec,
          encoderConfig: support.config ?? cand.config,
        };
      }
    } catch {
      // try next audio codec
    }
  }
  return null;
}

function yieldFrame(): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, 0);
  });
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DOMException('Export cancelled', 'AbortError');
  }
}

export async function exportReplayToMp4(
  options: ReplayExportOptions,
): Promise<ReplayExportResult> {
  const {
    data,
    controller,
    speed,
    cameraMode,
    targetPlayerId,
    includeBgm,
    restoreTimeSec,
    fps = 30,
    signal,
    onProgress,
  } = options;

  // Enforce even dimensions for H.264 compatibility
  const rawW = options.width ?? 960;
  const rawH = options.height ?? 540;
  const width = rawW - (rawW % 2);
  const height = rawH - (rawH % 2);

  const outputDurationSec = Math.max(0.5, data.durationSec / speed);
  const sampleRate = 48000;

  throwIfAborted(signal);
  onProgress?.(0.03, '音声トラックを生成中...');

  const audioBuffer = await renderReplayAudioBuffer(
    data,
    outputDurationSec,
    speed,
    includeBgm,
    sampleRate,
  );
  throwIfAborted(signal);

  const videoConfig = await pickSupportedVideoConfig(width, height, fps);
  const audioSupport = await pickSupportedAudioConfig(sampleRate);

  if (videoConfig && audioSupport && typeof VideoFrame !== 'undefined' && typeof AudioData !== 'undefined') {
    return encodeWithWebCodecs({
      data,
      controller,
      speed,
      cameraMode,
      targetPlayerId,
      restoreTimeSec,
      width,
      height,
      fps,
      outputDurationSec,
      audioBuffer,
      videoConfig,
      audioSupport,
      signal,
      onProgress,
    });
  }

  // Fallback to MediaRecorder if WebCodecs H.264 or AAC/Opus is unavailable
  return encodeWithMediaRecorderFallback({
    data,
    controller,
    speed,
    cameraMode,
    targetPlayerId,
    restoreTimeSec,
    width,
    height,
    fps,
    outputDurationSec,
    audioBuffer,
    signal,
    onProgress,
  });
}

async function encodeWithWebCodecs(params: {
  data: ReplayData;
  controller: SceneController;
  speed: ReplaySpeed;
  cameraMode: ReplayCameraMode;
  targetPlayerId: string;
  restoreTimeSec: number;
  width: number;
  height: number;
  fps: number;
  outputDurationSec: number;
  audioBuffer: AudioBuffer;
  videoConfig: VideoEncoderConfig;
  audioSupport: { muxCodec: 'aac' | 'opus'; encoderConfig: AudioEncoderConfig };
  signal?: AbortSignal;
  onProgress?: (fraction: number, stageLabel: string) => void;
}): Promise<ReplayExportResult> {
  const {
    data,
    controller,
    speed,
    cameraMode,
    targetPlayerId,
    restoreTimeSec,
    width,
    height,
    fps,
    outputDurationSec,
    audioBuffer,
    videoConfig,
    audioSupport,
    signal,
    onProgress,
  } = params;

  const totalFrames = Math.max(1, Math.ceil(outputDurationSec * fps));
  const muxTarget = new ArrayBufferTarget();
  const muxer = new Muxer({
    target: muxTarget,
    video: {
      codec: 'avc',
      width,
      height,
      frameRate: fps,
    },
    audio: {
      codec: audioSupport.muxCodec,
      numberOfChannels: 2,
      sampleRate: audioBuffer.sampleRate,
    },
    fastStart: 'in-memory',
  });

  let encoderError: Error | null = null;

  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => {
      muxer.addVideoChunk(chunk, meta);
    },
    error: (err) => {
      encoderError = err instanceof Error ? err : new Error(String(err));
    },
  });
  videoEncoder.configure(videoConfig);

  const audioEncoder = new AudioEncoder({
    output: (chunk, meta) => {
      muxer.addAudioChunk(chunk, meta);
    },
    error: (err) => {
      encoderError = err instanceof Error ? err : new Error(String(err));
    },
  });
  audioEncoder.configure(audioSupport.encoderConfig);

  const composite = document.createElement('canvas');
  composite.width = width;
  composite.height = height;
  const ctx2d = composite.getContext('2d')!;

  controller.beginExportSession(width, height);
  try {
    // 1. Encode full stereo audio track cleanly in chunks
    onProgress?.(0.1, '音声をエンコード中...');
    const ch0 = audioBuffer.getChannelData(0);
    const ch1 = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : ch0;
    const chunkSamples = audioSupport.muxCodec === 'opus' ? 960 : 1024;
    const totalSamples = audioBuffer.length;

    for (let offset = 0; offset < totalSamples; offset += chunkSamples) {
      throwIfAborted(signal);
      if (encoderError) throw encoderError;

      const count = Math.min(chunkSamples, totalSamples - offset);
      const planar = new Float32Array(count * 2);
      planar.set(ch0.subarray(offset, offset + count), 0);
      planar.set(ch1.subarray(offset, offset + count), count);

      const audioData = new AudioData({
        format: 'f32-planar',
        sampleRate: audioBuffer.sampleRate,
        numberOfFrames: count,
        numberOfChannels: 2,
        timestamp: Math.round((offset / audioBuffer.sampleRate) * 1_000_000),
        data: planar,
      });
      audioEncoder.encode(audioData);
      audioData.close();

      if (audioEncoder.encodeQueueSize > 16) {
        await yieldFrame();
      }
    }

    // 2. Render & encode deterministic 3D + HUD frames
    const frameDurationUs = Math.round(1_000_000 / fps);
    const matchStepDt = speed / fps;

    for (let f = 0; f < totalFrames; f++) {
      throwIfAborted(signal);
      if (encoderError) throw encoderError;

      const videoTime = f / fps;
      const matchTime = Math.min(data.durationSec, videoTime * speed);
      const { canvas: glCanvas, snapshot } = controller.renderReplayFrameForExport(
        matchTime,
        matchStepDt,
        cameraMode,
        targetPlayerId,
        f === 0,
      );

      ctx2d.clearRect(0, 0, width, height);
      ctx2d.drawImage(glCanvas, 0, 0, width, height);
      drawBroadcastOverlay(
        ctx2d,
        width,
        height,
        data,
        snapshot,
        cameraMode,
        targetPlayerId,
        speed,
      );

      const frame = new VideoFrame(composite, {
        timestamp: Math.round(videoTime * 1_000_000),
        duration: frameDurationUs,
      });
      videoEncoder.encode(frame, { keyFrame: f % (fps * 2) === 0 });
      frame.close();

      if (f % 3 === 0 || f === totalFrames - 1) {
        const pct = 0.14 + 0.8 * ((f + 1) / totalFrames);
        onProgress?.(pct, `映像を書き出し中 (${f + 1}/${totalFrames}フレーム)...`);
        await yieldFrame();
      }
      while (videoEncoder.encodeQueueSize > 8) {
        throwIfAborted(signal);
        await yieldFrame();
      }
    }

    onProgress?.(0.96, 'MP4ファイルを仕上げ中...');
    await Promise.all([videoEncoder.flush(), audioEncoder.flush()]);
    if (encoderError) throw encoderError;

    muxer.finalize();
    const blob = new Blob([muxTarget.buffer], { type: 'video/mp4' });
    onProgress?.(1, '完了！');

    return {
      blob,
      filename: formatReplayFilename(data.recordedAt, speed),
      mimeType: 'video/mp4',
      audioCodec: audioSupport.muxCodec,
      durationSec: outputDurationSec,
    };
  } finally {
    controller.endExportSession(restoreTimeSec);
    try {
      if (videoEncoder.state !== 'closed') videoEncoder.close();
    } catch {
      // ignore close errors
    }
    try {
      if (audioEncoder.state !== 'closed') audioEncoder.close();
    } catch {
      // ignore close errors
    }
  }
}

async function encodeWithMediaRecorderFallback(params: {
  data: ReplayData;
  controller: SceneController;
  speed: ReplaySpeed;
  cameraMode: ReplayCameraMode;
  targetPlayerId: string;
  restoreTimeSec: number;
  width: number;
  height: number;
  fps: number;
  outputDurationSec: number;
  audioBuffer: AudioBuffer;
  signal?: AbortSignal;
  onProgress?: (fraction: number, stageLabel: string) => void;
}): Promise<ReplayExportResult> {
  const {
    data,
    controller,
    speed,
    cameraMode,
    targetPlayerId,
    restoreTimeSec,
    width,
    height,
    fps,
    outputDurationSec,
    audioBuffer,
    signal,
    onProgress,
  } = params;

  const mp4Candidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=avc1,opus',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  const supportedMime =
    typeof MediaRecorder !== 'undefined'
      ? mp4Candidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? ''
      : '';

  if (!supportedMime) {
    throw new Error('お使いのブラウザでは動画書き出し機能がサポートされていません');
  }

  const composite = document.createElement('canvas');
  composite.width = width;
  composite.height = height;
  const ctx2d = composite.getContext('2d')!;

  const audioCtx = new AudioContext({ sampleRate: audioBuffer.sampleRate });
  const dest = audioCtx.createMediaStreamDestination();
  const bufferSrc = audioCtx.createBufferSource();
  bufferSrc.buffer = audioBuffer;
  bufferSrc.connect(dest);

  const canvasStream = composite.captureStream(fps);
  const combinedStream = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...dest.stream.getAudioTracks(),
  ]);

  const chunks: BlobPart[] = [];
  const recorder = new MediaRecorder(combinedStream, {
    mimeType: supportedMime,
    videoBitsPerSecond: 3_000_000,
    audioBitsPerSecond: 128_000,
  });
  recorder.ondataavailable = (ev) => {
    if (ev.data.size > 0) chunks.push(ev.data);
  };

  controller.beginExportSession(width, height);
  try {
    const stoppedPromise = new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
    });

    recorder.start(250);
    bufferSrc.start();
    const startMs = performance.now();
    const frameIntervalMs = 1000 / fps;
    let firstFrame = true;

    while (true) {
      throwIfAborted(signal);
      const elapsedSec = (performance.now() - startMs) / 1000;
      if (elapsedSec >= outputDurationSec) break;
      const matchTime = Math.min(data.durationSec, elapsedSec * speed);
      const { canvas: glCanvas, snapshot } = controller.renderReplayFrameForExport(
        matchTime,
        speed / fps,
        cameraMode,
        targetPlayerId,
        firstFrame,
      );
      firstFrame = false;

      ctx2d.clearRect(0, 0, width, height);
      ctx2d.drawImage(glCanvas, 0, 0, width, height);
      drawBroadcastOverlay(
        ctx2d,
        width,
        height,
        data,
        snapshot,
        cameraMode,
        targetPlayerId,
        speed,
      );

      onProgress?.(
        Math.min(0.95, 0.1 + 0.85 * (elapsedSec / outputDurationSec)),
        '録画エンコード中...',
      );
      await new Promise((r) => window.setTimeout(r, frameIntervalMs));
    }

    recorder.stop();
    await stoppedPromise;

    const isMp4 = supportedMime.startsWith('video/mp4');
    const filename = isMp4
      ? formatReplayFilename(data.recordedAt, speed)
      : formatReplayFilename(data.recordedAt, speed).replace(/\.mp4$/, '.webm');
    const blob = new Blob(chunks, { type: isMp4 ? 'video/mp4' : 'video/webm' });

    onProgress?.(1, '完了！');
    return {
      blob,
      filename,
      mimeType: isMp4 ? 'video/mp4' : 'video/webm',
      audioCodec: 'mediarecorder',
      durationSec: outputDurationSec,
    };
  } finally {
    try {
      if (recorder.state !== 'inactive') recorder.stop();
    } catch {
      // ignore
    }
    try {
      bufferSrc.stop();
    } catch {
      // ignore
    }
    audioCtx.close().catch(() => {});
    controller.endExportSession(restoreTimeSec);
  }
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
    a.remove();
  }, 4000);
}
