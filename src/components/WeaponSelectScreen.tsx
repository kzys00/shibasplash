import { useState } from 'react';
import { ArrowLeft, Check, Copy, Crown, SlidersHorizontal, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { formatInputBindingLabel } from '../game/rules';
import type { ControlSettings, RosterMember, RoomMode, TeamId, TeamPalette, WeaponId } from '../game/types';
import { WEAPON_LIST, getWeaponSpec } from '../game/weapons';

interface WeaponSelectScreenProps {
  mode: RoomMode;
  roomCode: string;
  localPeerId: string;
  localWeapon: WeaponId;
  localTeam: TeamId;
  teamPalette: TeamPalette;
  roster: RosterMember[];
  statusText: string;
  controls: ControlSettings;
  muted: boolean;
  onToggleMute: () => void;
  onSelectWeapon: (weapon: WeaponId) => void;
  onToggleReady: () => void;
  onOpenControls: () => void;
  onBack: () => void;
}

function StatBars({ value, max = 5, color }: { value: number; max?: number; color: string }) {
  return (
    <div className="flex gap-0.5">
      {Array.from({ length: max }).map((_, idx) => (
        <span
          key={idx}
          className="h-1 w-2.5 rounded-sm border border-[#102033]/35"
          style={{ backgroundColor: idx < value ? color : '#e2e8f0' }}
        />
      ))}
    </div>
  );
}

export function WeaponSelectScreen({
  mode,
  roomCode,
  localPeerId,
  localWeapon,
  localTeam,
  teamPalette,
  roster,
  statusText,
  controls,
  muted,
  onToggleMute,
  onSelectWeapon,
  onToggleReady,
  onOpenControls,
  onBack,
}: WeaponSelectScreenProps) {
  const [copied, setCopied] = useState(false);

  const shootLabel = [controls.shoot, controls.shootAlt]
    .filter(Boolean)
    .map((b) => formatInputBindingLabel(b))
    .join('/');
  const submergeLabel = [controls.submerge, controls.submergeAlt]
    .filter(Boolean)
    .map((b) => formatInputBindingLabel(b))
    .join('/');

  const selectedWeapon = getWeaponSpec(localWeapon);
  const localMember = roster.find((m) => m.id === localPeerId);
  const isReady = Boolean(localMember?.ready);
  const isHostOrSolo = Boolean(localMember?.isHost) || mode === 'solo';
  const humans = roster.filter((m) => !m.isCpu);
  const readyCount = humans.filter((m) => m.ready).length;

  const handleCopy = async () => {
    if (!roomCode || mode === 'solo') return;
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4 pointer-events-none select-none">
      {/* Top Bar: Back, Room Info, Human Ready Chips */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={onBack}
            className="flex cursor-pointer items-center gap-1.5 rounded-xl border-3 border-[#102033] bg-white px-3 py-1.5 text-xs sm:text-sm font-black text-[#102033] shadow-[0_4px_0_#102033] hover:bg-slate-100"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>戻る</span>
          </button>

          <button
            type="button"
            data-mute-toggle="true"
            aria-label={muted ? '音声ミュート解除' : '音声ミュート'}
            onClick={onToggleMute}
            className="flex cursor-pointer items-center gap-1 rounded-xl border-3 border-[#102033] bg-white px-2.5 py-1.5 text-xs font-black text-[#102033] shadow-[0_4px_0_#102033] hover:bg-slate-100"
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-500" /> : <Volume2 className="w-4 h-4 text-[#007799]" />}
          </button>

          <div
            className="rounded-xl border-3 border-[#102033] px-3 py-1.5 shadow-[0_4px_0_#102033]"
            style={{ backgroundColor: 'rgba(16, 32, 51, 0.9)' }}
          >
            <div className="text-[10px] font-bold text-[#ffd166]">
              {mode === 'solo' ? 'ひとり練習 · ブキ選択' : mode === 'quickplay' ? 'クイックプレイ' : 'プライベートルーム'}
            </div>
            <div className="font-pop-display text-sm font-black text-white">
              ブキ選択（文具シリーズ）
            </div>
          </div>

          {mode !== 'solo' && roomCode && (
            <div className="flex items-center gap-2 rounded-xl border-3 border-[#102033] bg-[#fffdf7] px-2.5 py-1.5 shadow-[0_4px_0_#102033]">
              <div>
                <div className="text-[9px] font-extrabold text-[#102033]/65">ROOM CODE</div>
                <div className="text-xs sm:text-sm font-black tracking-widest text-[#102033] tabular-nums">
                  {roomCode}
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="flex cursor-pointer items-center gap-1 rounded-lg border-2 border-[#102033] bg-[#f4efe6] px-2 py-1 text-[11px] font-black text-[#102033] hover:bg-slate-200"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? '済み' : 'コピー'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Top-Right Stack: Human Ready Status Roster + Controls Guide */}
        <div className="flex flex-col items-end gap-2 ml-auto pointer-events-auto">
          <div
            className="flex flex-wrap items-center justify-end gap-1.5 max-w-md rounded-xl border-3 border-[#102033] px-2.5 py-1.5 shadow-[0_4px_0_#102033]"
            style={{ backgroundColor: 'rgba(255, 253, 247, 0.94)' }}
          >
            <span className="text-[11px] font-black text-[#102033] px-1">
              準備状況 {readyCount}/{Math.max(1, humans.length)}
            </span>
            {humans.map((m) => (
              <div
                key={m.id}
                className="flex items-center gap-1 rounded-lg border-2 border-[#102033] px-2 py-0.5 text-xs font-black text-white"
                style={{ backgroundColor: teamPalette[m.team].hex }}
              >
                {m.isHost && <Crown className="w-3 h-3 text-[#ffe066] shrink-0" />}
                <span className="max-w-[78px] truncate">{m.name}</span>
                <span
                  className={`rounded px-1 text-[9px] font-black ${
                    m.ready ? 'bg-emerald-500 text-white' : 'bg-[#102033]/40 text-white/90'
                  }`}
                >
                  {m.ready ? 'OK' : '選択中'}
                </span>
              </div>
            ))}
            {statusText && mode !== 'solo' && (
              <span className="text-[10px] font-bold text-[#007799] px-1">{statusText}</span>
            )}
          </div>

          <aside
            aria-label="操作ガイド"
            data-testid="weapon-controls-hint"
            className="max-w-xs sm:max-w-sm rounded-xl border-3 border-[#102033] bg-[#102033] px-3 py-2 shadow-[0_4px_0_#102033]"
          >
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-[10px] font-black tracking-wider text-[#ffd166]">
                操作方法
              </span>
              <button
                type="button"
                data-open-controls="true"
                onClick={onOpenControls}
                className="flex cursor-pointer items-center gap-1 rounded-md border border-white/30 bg-white/15 px-2 py-0.5 text-[10px] font-black text-white hover:bg-white/25"
              >
                <SlidersHorizontal className="w-3 h-3 text-[#ffd166]" />
                <span>操作・軽量化設定</span>
              </button>
            </div>
            <p className="text-[11px] sm:text-xs font-extrabold leading-relaxed text-white">
              画面クリックでマウス視点ロック · WASD 移動 · {shootLabel || '未設定'} 発射 · {formatInputBindingLabel(controls.jump)} ジャンプ · {submergeLabel || '未設定'} 潜伏 · {formatInputBindingLabel(controls.bomb)} ボム · {formatInputBindingLabel(controls.special)} スペシャル
            </p>
          </aside>
        </div>
      </div>

      {/* Bottom Compact Dock: Selected Weapon Tagline + 5 Compact Stationery Cards + 準備OK Button */}
      <div className="flex flex-col items-center pointer-events-none">
        <div
          className="mb-1.5 rounded-xl border-2 border-[#102033] px-3 py-1 text-center shadow-[0_3px_0_#102033]"
          style={{ backgroundColor: 'rgba(255, 253, 247, 0.92)' }}
        >
          <div className="flex items-center justify-center gap-1.5">
            <span
              className="inline-block h-2 w-2 rounded-full border border-[#102033]"
              style={{ backgroundColor: teamPalette[localTeam].hex }}
            />
            <span className="font-pop-display text-xs sm:text-sm font-black text-[#102033]">
              {selectedWeapon.name}
            </span>
            <span className="text-[10px] font-extrabold text-[#007799]">
              ({selectedWeapon.motif})
            </span>
          </div>
          <p className="text-[10px] font-bold text-[#102033]/75">{selectedWeapon.tagline}</p>
        </div>

        <div
          className="w-full max-w-5xl rounded-2xl border-3 border-[#102033] p-1.5 sm:p-2 shadow-[0_6px_0_#102033] pointer-events-auto"
          style={{ backgroundColor: 'rgba(255, 253, 247, 0.96)' }}
        >
          <div className="flex flex-col lg:flex-row items-stretch gap-2">
            <div className="flex overflow-x-auto sm:grid sm:grid-cols-5 gap-1.5 flex-1 pb-0.5 sm:pb-0">
              {WEAPON_LIST.map((w) => {
                const active = w.id === localWeapon;
                return (
                  <button
                    key={w.id}
                    type="button"
                    data-weapon={w.id}
                    onClick={() => onSelectWeapon(w.id)}
                    className={`min-w-[126px] shrink-0 sm:min-w-0 cursor-pointer text-left rounded-lg border-2 p-1.5 transition-all ${
                      active
                        ? 'border-[#102033] bg-[#fff3d6] shadow-[0_2px_0_#102033] sm:-translate-y-0.5'
                        : 'border-[#102033]/25 bg-[#f8fafc] hover:border-[#102033]'
                    }`}
                  >
                    <div className="text-[11px] font-black text-[#102033] leading-tight">
                      {w.name}
                    </div>
                    <div className="text-[9px] font-bold text-[#102033]/65 mb-1 truncate">
                      {w.motif}
                    </div>
                    <div className="space-y-0.5 text-[9px] font-extrabold text-[#102033]/85">
                      <div className="flex items-center justify-between gap-1">
                        <span>塗り</span>
                        <StatBars value={w.stats.paint} color="#ff5a1f" />
                      </div>
                      <div className="flex items-center justify-between gap-1">
                        <span>射程</span>
                        <StatBars value={w.stats.range} color="#00b4d8" />
                      </div>
                      <div className="flex items-center justify-between gap-1">
                        <span>機動</span>
                        <StatBars value={w.stats.mobility} color="#ffb703" />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              data-ready="true"
              onClick={onToggleReady}
              className={`lg:w-44 shrink-0 cursor-pointer rounded-xl border-3 border-[#102033] px-3.5 py-2 sm:py-2.5 flex flex-col items-center justify-center gap-0.5 shadow-[0_4px_0_#102033] transition-transform active:translate-y-0.5 ${
                isReady
                  ? 'bg-emerald-500 text-white hover:bg-emerald-600'
                  : 'bg-[#ffb703] text-[#102033] hover:bg-[#ffc733]'
              }`}
            >
              <div className="flex items-center gap-1.5 text-sm sm:text-base font-black">
                <Sparkles className="w-4 h-4" />
                <span>{isReady ? '準備完了！' : '準備OK！'}</span>
              </div>
              <span className="text-[9px] font-extrabold opacity-85 text-center leading-tight">
                {isReady
                  ? 'クリックで変更に戻る'
                  : isHostOrSolo
                    ? '決定してマップ・CPU設定へ'
                    : '決定して待機ロビーへ進む'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
