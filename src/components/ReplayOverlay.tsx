import { useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Download,
  Eye,
  Film,
  Gauge,
  Music,
  Pause,
  Play,
  RotateCcw,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { SceneController } from '../game/SceneController';
import { exportReplayToMp4, triggerBlobDownload } from '../game/replayExporter';
import type {
  ReplayCameraMode,
  ReplayData,
  ReplayPlaybackSnapshot,
  ReplaySpeed,
} from '../game/types';

interface ReplayOverlayProps {
  data: ReplayData;
  snapshot: ReplayPlaybackSnapshot;
  controller: SceneController | null;
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
}

const SPEED_OPTIONS: ReplaySpeed[] = [0.5, 1, 1.5, 2];

const CAMERA_OPTIONS: Array<{ id: ReplayCameraMode; label: string }> = [
  { id: 'follow', label: '3人称追従' },
  { id: 'pov', label: '1人称POV' },
  { id: 'overhead', label: '上空俯瞰' },
  { id: 'orbit', label: 'シネマ周回' },
];

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function ReplayOverlay({
  data,
  snapshot,
  controller,
  muted,
  onToggleMute,
  onExit,
}: ReplayOverlayProps) {
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportLabel, setExportLabel] = useState('');
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportSuccessText, setExportSuccessText] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const palette = data.teamPalette;
  const total = Math.max(0.1, snapshot.orangePct + snapshot.cyanPct);
  const orangeRatio = (snapshot.orangePct / total) * 100;

  const handleStartExport = async () => {
    if (!controller || exporting) return;
    setExportError(null);
    setExportSuccessText(null);
    setExportProgress(0.02);
    setExportLabel('書き出しを準備中...');
    setExporting(true);

    const abort = new AbortController();
    abortRef.current = abort;

    try {
      const result = await exportReplayToMp4({
        data,
        controller,
        speed: snapshot.speed,
        cameraMode: snapshot.cameraMode,
        targetPlayerId: snapshot.targetPlayerId,
        includeBgm: snapshot.bgmEnabled,
        restoreTimeSec: snapshot.currentTime,
        signal: abort.signal,
        onProgress: (fraction, label) => {
          setExportProgress(fraction);
          setExportLabel(label);
        },
      });
      triggerBlobDownload(result.blob, result.filename);
      const mb = (result.blob.size / (1024 * 1024)).toFixed(2);
      setExportSuccessText(`保存しました: ${result.filename} (${mb} MB)`);
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setExportLabel('キャンセルしました');
      } else {
        setExportError(err instanceof Error ? err.message : 'MP4の書き出しに失敗しました');
      }
    } finally {
      abortRef.current = null;
      setExporting(false);
    }
  };

  const handleCancelExport = () => {
    abortRef.current?.abort();
  };

  return (
    <div
      data-testid="replay-overlay"
      className="fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4 pointer-events-none select-none"
    >
      {/* Top Bar: Exit, Replay Badge, Live Turf Score Bar, Mute */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            data-replay-exit="true"
            disabled={exporting}
            onClick={onExit}
            className="flex cursor-pointer items-center gap-1.5 rounded-xl border-3 border-[#102033] bg-white px-3 py-1.5 text-xs sm:text-sm font-black text-[#102033] shadow-[0_4px_0_#102033] hover:bg-slate-100 disabled:opacity-50"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>結果へ戻る</span>
          </button>

          <div
            className="flex items-center gap-2 rounded-xl border-3 border-[#102033] px-3 py-1.5 shadow-[0_4px_0_#102033]"
            style={{ backgroundColor: 'rgba(16, 32, 51, 0.92)' }}
          >
            <Film className="w-4 h-4 text-[#ff5a1f]" />
            <div>
              <div className="text-[10px] font-bold text-[#ffd166]">MATCH REPLAY</div>
              <div className="text-xs font-black text-white">{data.stageName}</div>
            </div>
          </div>
        </div>

        {/* Center Top: Turf Bar & Remaining Match Clock */}
        <div
          className="w-full max-w-md mx-auto rounded-2xl border-3 border-[#102033] px-3 py-2 shadow-[0_4px_0_#102033] pointer-events-auto"
          style={{ backgroundColor: 'rgba(16, 32, 51, 0.92)' }}
        >
          <div className="flex items-center justify-between text-xs font-black tabular-nums mb-1">
            <span style={{ color: palette.orange.lightHex }}>
              {palette.orange.shortLabel} {snapshot.orangePct.toFixed(1)}%
            </span>
            <span className="text-white text-sm">{formatClock(snapshot.timeRemaining)}</span>
            <span style={{ color: palette.cyan.lightHex }}>
              {snapshot.cyanPct.toFixed(1)}% {palette.cyan.shortLabel}
            </span>
          </div>
          <div className="flex h-3 overflow-hidden rounded-full bg-[#24344d]">
            <div
              className="h-full transition-all duration-100"
              style={{ width: `${orangeRatio}%`, backgroundColor: palette.orange.hex }}
            />
            <div
              className="h-full transition-all duration-100"
              style={{ width: `${100 - orangeRatio}%`, backgroundColor: palette.cyan.hex }}
            />
          </div>
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            data-mute-toggle="true"
            onClick={onToggleMute}
            className="flex cursor-pointer items-center gap-1 rounded-xl border-3 border-[#102033] bg-white px-2.5 py-1.5 text-xs font-black text-[#102033] shadow-[0_4px_0_#102033] hover:bg-slate-100"
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-500" /> : <Volume2 className="w-4 h-4 text-[#007799]" />}
          </button>
        </div>
      </div>

      {/* Bottom Dock: Timeline Scrubber, Speed, Camera Viewpoint, Target Player, & MP4 Export */}
      <div className="w-full max-w-5xl mx-auto pointer-events-auto">
        {(exporting || exportError || exportSuccessText) && (
          <div className="mb-2 rounded-xl border-3 border-[#102033] bg-[#fffdf7] px-3.5 py-2.5 shadow-[0_4px_0_#102033]">
            {exporting && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-black text-[#102033]">
                  <span>{exportLabel}</span>
                  <div className="flex items-center gap-2">
                    <span className="tabular-nums">{Math.round(exportProgress * 100)}%</span>
                    <button
                      type="button"
                      onClick={handleCancelExport}
                      className="flex cursor-pointer items-center gap-1 rounded-md border-2 border-[#102033] bg-rose-100 px-2 py-0.5 text-[11px] font-black text-rose-700 hover:bg-rose-200"
                    >
                      <X className="w-3 h-3" />
                      <span>中止</span>
                    </button>
                  </div>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full border-2 border-[#102033] bg-slate-200">
                  <div
                    className="h-full bg-[#ff5a1f] transition-all duration-150"
                    style={{ width: `${Math.round(exportProgress * 100)}%` }}
                  />
                </div>
              </div>
            )}
            {exportError && (
              <div className="text-xs font-black text-rose-600">{exportError}</div>
            )}
            {exportSuccessText && !exporting && (
              <div
                data-testid="replay-export-success"
                className="text-xs font-black text-emerald-700"
              >
                {exportSuccessText}
              </div>
            )}
          </div>
        )}

        <div
          className="rounded-2xl border-3 border-[#102033] p-3 shadow-[0_6px_0_#102033]"
          style={{ backgroundColor: 'rgba(255, 253, 247, 0.96)' }}
        >
          {/* Row 1: Play/Pause + Restart + Seek Scrubber */}
          <div className="flex items-center gap-2.5 mb-2.5">
            <button
              type="button"
              data-replay-play-toggle="true"
              disabled={exporting}
              onClick={() => controller?.setReplayPlaying(!snapshot.playing)}
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border-2 border-[#102033] bg-[#ff5a1f] text-white shadow-[0_2px_0_#102033] hover:bg-[#ff6d38] disabled:opacity-50"
              aria-label={snapshot.playing ? '一時停止' : '再生'}
            >
              {snapshot.playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>

            <button
              type="button"
              disabled={exporting}
              onClick={() => controller?.seekReplay(0)}
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border-2 border-[#102033] bg-white text-[#102033] shadow-[0_2px_0_#102033] hover:bg-slate-100 disabled:opacity-50"
              title="最初から再生"
              aria-label="最初から再生"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <span className="text-xs font-black tabular-nums text-[#102033] min-w-[38px]">
              {formatClock(snapshot.currentTime)}
            </span>

            <input
              type="range"
              aria-label="リプレイ再生位置"
              data-replay-scrubber="true"
              disabled={exporting}
              min={0}
              max={Math.max(0.5, snapshot.duration)}
              step={0.05}
              value={snapshot.currentTime}
              onChange={(e) => controller?.seekReplay(Number(e.target.value))}
              className="flex-1 accent-[#ff5a1f] cursor-pointer"
            />

            <span className="text-xs font-black tabular-nums text-[#102033]/70 min-w-[38px] text-right">
              {formatClock(snapshot.duration)}
            </span>
          </div>

          {/* Row 2: Speed, Viewpoint, Player Focus, BGM toggle, Save MP4 */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Speed selector */}
            <div className="flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5 text-[#ff5a1f] mr-0.5" />
              <span className="text-[11px] font-black text-[#102033] mr-1">倍速</span>
              {SPEED_OPTIONS.map((spd) => (
                <button
                  key={spd}
                  type="button"
                  data-replay-speed={spd}
                  disabled={exporting}
                  onClick={() => controller?.setReplaySpeed(spd)}
                  className={`cursor-pointer rounded-lg border-2 border-[#102033] px-2 py-1 text-[11px] font-black tabular-nums ${
                    snapshot.speed === spd
                      ? 'bg-[#102033] text-white'
                      : 'bg-white text-[#102033] hover:bg-slate-100'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>

            {/* Camera mode selector */}
            <div className="flex flex-wrap items-center gap-1">
              <Camera className="w-3.5 h-3.5 text-[#007799] mr-0.5" />
              <span className="text-[11px] font-black text-[#102033] mr-1">視点</span>
              {CAMERA_OPTIONS.map((cam) => (
                <button
                  key={cam.id}
                  type="button"
                  data-replay-camera={cam.id}
                  disabled={exporting}
                  onClick={() => controller?.setReplayCamera(cam.id)}
                  className={`cursor-pointer rounded-lg border-2 border-[#102033] px-2 py-1 text-[11px] font-black ${
                    snapshot.cameraMode === cam.id
                      ? 'bg-[#00b4d8] text-white'
                      : 'bg-white text-[#102033] hover:bg-slate-100'
                  }`}
                >
                  {cam.label}
                </button>
              ))}
            </div>

            {/* Focus target player */}
            <div className="flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-[#102033]" />
              <Eye className="w-3 h-3 text-[#102033]/60 -ml-1" />
              <select
                aria-label="注目プレイヤー"
                data-replay-target="true"
                disabled={exporting || snapshot.cameraMode === 'overhead'}
                value={snapshot.targetPlayerId}
                onChange={(e) => controller?.setReplayCamera(snapshot.cameraMode, e.target.value)}
                className="rounded-lg border-2 border-[#102033] bg-white px-2 py-1 text-xs font-black text-[#102033] disabled:opacity-45"
              >
                {data.roster.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name} ({palette[member.team].shortLabel}
                    {member.isCpu ? '·CPU' : ''})
                  </option>
                ))}
              </select>

              <button
                type="button"
                data-replay-bgm-toggle="true"
                disabled={exporting}
                onClick={() => controller?.setReplayBgmEnabled(!snapshot.bgmEnabled)}
                className={`flex cursor-pointer items-center gap-1 rounded-lg border-2 border-[#102033] px-2 py-1 text-[11px] font-black ${
                  snapshot.bgmEnabled
                    ? 'bg-[#fff3d6] text-[#102033]'
                    : 'bg-slate-100 text-slate-500'
                }`}
                title="リプレイ・書き出し時のBGM有無"
              >
                <Music className="w-3.5 h-3.5" />
                <span>{snapshot.bgmEnabled ? 'BGMあり' : 'BGMなし'}</span>
              </button>
            </div>

            {/* Export MP4 with Audio button */}
            <button
              type="button"
              data-replay-export="true"
              disabled={exporting}
              onClick={handleStartExport}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl border-2 border-[#102033] bg-[#ffb703] px-3.5 py-1.5 text-xs sm:text-sm font-black text-[#102033] shadow-[0_3px_0_#102033] transition-transform active:translate-y-0.5 hover:bg-[#ffc733] disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>{exporting ? '書き出し中...' : '音声付きMP4を保存'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
