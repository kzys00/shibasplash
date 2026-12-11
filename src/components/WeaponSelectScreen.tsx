import { useState } from 'react';
import { ArrowLeft, Check, Copy, Crown, Sparkles } from 'lucide-react';
import type { RosterMember, RoomMode, TeamId, WeaponId } from '../game/types';
import { WEAPON_LIST, getWeaponSpec } from '../game/weapons';

interface WeaponSelectScreenProps {
  mode: RoomMode;
  roomCode: string;
  localPeerId: string;
  localWeapon: WeaponId;
  localTeam: TeamId;
  roster: RosterMember[];
  statusText: string;
  onSelectWeapon: (weapon: WeaponId) => void;
  onToggleReady: () => void;
  onBack: () => void;
}

function StatBars({ value, max = 5, color }: { value: number; max?: number; color: string }) {
  return (
    <div className="flex gap-0.5">
      {Array.from({ length: max }).map((_, idx) => (
        <span
          key={idx}
          className="h-1.5 w-3 rounded-sm border border-[#102033]/40"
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
  roster,
  statusText,
  onSelectWeapon,
  onToggleReady,
  onBack,
}: WeaponSelectScreenProps) {
  const [copied, setCopied] = useState(false);

  const selectedWeapon = getWeaponSpec(localWeapon);
  const localMember = roster.find((m) => m.id === localPeerId);
  const isReady = Boolean(localMember?.ready);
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
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-5 pointer-events-none select-none">
      {/* Top Bar: Back, Room Info, Human Ready Chips */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={onBack}
            className="flex cursor-pointer items-center gap-1.5 rounded-xl border-3 border-[#102033] bg-white px-3 py-2 text-xs sm:text-sm font-black text-[#102033] shadow-[0_4px_0_#102033] hover:bg-slate-100"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>戻る</span>
          </button>

          <div
            className="rounded-xl border-3 border-[#102033] px-3.5 py-1.5 shadow-[0_4px_0_#102033]"
            style={{ backgroundColor: 'rgba(16, 32, 51, 0.9)' }}
          >
            <div className="text-[10px] font-bold text-[#ffd166]">
              {mode === 'solo' ? 'ひとり練習 · 教室ロビー' : mode === 'quickplay' ? 'クイックプレイ' : 'プライベートルーム'}
            </div>
            <div className="font-pop-display text-sm sm:text-base font-black text-white">
              ブキ選択（文具シリーズ）
            </div>
          </div>

          {mode !== 'solo' && roomCode && (
            <div className="flex items-center gap-2 rounded-xl border-3 border-[#102033] bg-[#fffdf7] px-3 py-1.5 shadow-[0_4px_0_#102033]">
              <div>
                <div className="text-[9px] font-extrabold text-[#102033]/65">ROOM CODE</div>
                <div className="text-sm font-black tracking-widest text-[#102033] tabular-nums">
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
            className="flex flex-wrap items-center justify-end gap-1.5 rounded-xl border-3 border-[#102033] px-2.5 py-2 shadow-[0_4px_0_#102033]"
            style={{ backgroundColor: 'rgba(255, 253, 247, 0.94)' }}
          >
            <span className="text-[11px] font-black text-[#102033] px-1">
              準備状況 {readyCount}/{Math.max(1, humans.length)}
            </span>
            {humans.map((m) => (
              <div
                key={m.id}
                className="flex items-center gap-1 rounded-lg border-2 border-[#102033] px-2 py-1 text-xs font-black text-white"
                style={{ backgroundColor: m.team === 'orange' ? '#ff5a1f' : '#00b4d8' }}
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
            <div className="text-[10px] font-black tracking-wider text-[#ffd166] mb-0.5">
              操作方法
            </div>
            <p className="text-[11px] sm:text-xs font-extrabold leading-relaxed text-white">
              画面クリックでマウス視点ロック · WASD 移動 · 左クリック/F 発射 · Space ジャンプ · Shift/右クリック 潜伏 · E ボム · R スペシャル
            </p>
          </aside>
        </div>
      </div>

      {/* Center Kept Clear for 3D Floating Weapon Showcase */}
      <div className="flex flex-col items-center pointer-events-none">
        <div
          className="mb-2 rounded-xl border-3 border-[#102033] px-4 py-1.5 text-center shadow-[0_4px_0_#102033]"
          style={{ backgroundColor: 'rgba(255, 253, 247, 0.92)' }}
        >
          <div className="flex items-center justify-center gap-2">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full border border-[#102033]"
              style={{ backgroundColor: localTeam === 'orange' ? '#ff5a1f' : '#00b4d8' }}
            />
            <span className="font-pop-display text-sm sm:text-base font-black text-[#102033]">
              {selectedWeapon.name}
            </span>
            <span className="text-[11px] font-extrabold text-[#007799]">
              ({selectedWeapon.motif})
            </span>
          </div>
          <p className="text-[11px] font-bold text-[#102033]/75">{selectedWeapon.tagline}</p>
        </div>

        {/* Bottom Dock: 5 Stationery Weapons + Ready Button */}
        <div
          className="w-full max-w-5xl rounded-2xl border-4 border-[#102033] p-2.5 sm:p-3 shadow-[0_8px_0_#102033] pointer-events-auto"
          style={{ backgroundColor: 'rgba(255, 253, 247, 0.96)' }}
        >
          <div className="flex flex-col lg:flex-row items-stretch gap-2.5">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 flex-1">
              {WEAPON_LIST.map((w) => {
                const active = w.id === localWeapon;
                return (
                  <button
                    key={w.id}
                    type="button"
                    data-weapon={w.id}
                    onClick={() => onSelectWeapon(w.id)}
                    className={`cursor-pointer text-left rounded-xl border-2 p-2 transition-all ${
                      active
                        ? 'border-[#102033] bg-[#fff3d6] shadow-[0_3px_0_#102033] -translate-y-0.5'
                        : 'border-[#102033]/25 bg-[#f8fafc] hover:border-[#102033]'
                    }`}
                  >
                    <div className="text-xs font-black text-[#102033] leading-tight truncate">
                      {w.name}
                    </div>
                    <div className="text-[10px] font-bold text-[#102033]/65 mb-1.5 truncate">
                      {w.motif}
                    </div>
                    <div className="space-y-1 text-[10px] font-extrabold text-[#102033]/85">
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
              className={`lg:w-52 shrink-0 cursor-pointer rounded-xl border-3 border-[#102033] px-5 py-3 flex flex-col items-center justify-center gap-0.5 shadow-[0_4px_0_#102033] transition-transform active:translate-y-0.5 ${
                isReady
                  ? 'bg-emerald-500 text-white hover:bg-emerald-600'
                  : 'bg-[#ffb703] text-[#102033] hover:bg-[#ffc733]'
              }`}
            >
              <div className="flex items-center gap-1.5 text-base sm:text-lg font-black">
                <Sparkles className="w-5 h-5" />
                <span>{isReady ? '準備完了！' : '準備OK！'}</span>
              </div>
              <span className="text-[10px] font-extrabold opacity-85">
                {isReady
                  ? '他メンバーの準備待ち (クリックで解除)'
                  : '決定して待機ルームへ進む'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
