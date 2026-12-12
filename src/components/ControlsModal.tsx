import { useEffect, useState } from 'react';
import { Gauge, Keyboard, Mouse, RotateCcw, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import {
  DEFAULT_CONTROL_SETTINGS,
  KEY_PAINT_CONTROL_PRESET,
  applyGraphicsPreset,
  formatInputBindingLabel,
} from '../game/rules';
import type { ControlSettings, InputBinding } from '../game/types';

type BindField = 'shoot' | 'shootAlt' | 'submerge' | 'submergeAlt' | 'jump' | 'bomb' | 'special' | 'nice';

interface ControlsModalProps {
  settings: ControlSettings;
  onChange: (next: ControlSettings) => void;
  onClose: () => void;
}

const BIND_ROWS: Array<{
  field: BindField;
  label: string;
  desc: string;
  allowClear?: boolean;
}> = [
  { field: 'shoot', label: '塗る・発射（メイン）', desc: 'インクショット / ローラー塗り' },
  { field: 'shootAlt', label: '塗る・発射（サブ）', desc: '補助の割り当て（クリックまたはキー）', allowClear: true },
  { field: 'submerge', label: 'インク潜伏（メイン）', desc: '自インクに潜って回復＆高速移動' },
  { field: 'submergeAlt', label: 'インク潜伏（サブ）', desc: '補助の潜伏キー/ボタン', allowClear: true },
  { field: 'jump', label: 'ジャンプ', desc: '段差や階段の乗り越え' },
  { field: 'bomb', label: 'スプラッシュボム', desc: 'インクを消費して投げる爆発ボム' },
  { field: 'special', label: 'スペシャルウェポン', desc: 'ゲージ100%で無敵＆高速連射' },
  { field: 'nice', label: 'ナイス！', desc: 'チームへ合図を送る' },
];

export function ControlsModal({ settings, onChange, onClose }: ControlsModalProps) {
  const [listeningField, setListeningField] = useState<BindField | null>(null);

  useEffect(() => {
    if (!listeningField) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setListeningField(null);
        return;
      }
      onChange({ ...settings, [listeningField]: e.code as InputBinding });
      setListeningField(null);
    };

    const handleMouseDown = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      let binding: InputBinding | null = null;
      if (e.button === 0) binding = 'MouseLeft';
      else if (e.button === 2) binding = 'MouseRight';
      if (binding) {
        onChange({ ...settings, [listeningField]: binding });
      }
      setListeningField(null);
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const timer = window.setTimeout(() => {
      window.addEventListener('keydown', handleKeyDown, true);
      window.addEventListener('mousedown', handleMouseDown, true);
      window.addEventListener('contextmenu', handleContextMenu, true);
    }, 30);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('mousedown', handleMouseDown, true);
      window.removeEventListener('contextmenu', handleContextMenu, true);
    };
  }, [listeningField, settings, onChange]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-4"
      style={{ backgroundColor: 'rgba(16, 32, 51, 0.7)' }}
      data-testid="controls-modal"
    >
      <div
        className="w-full max-w-xl max-h-[92vh] flex flex-col rounded-3xl border-4 border-[#102033] shadow-[0_10px_0_#102033] overflow-hidden"
        style={{ backgroundColor: '#fffdf7' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b-3 border-[#102033] bg-[#102033] px-5 py-3 text-white">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-5 h-5 text-[#ffb703]" />
            <h2 className="font-pop-display text-lg font-black">操作・描画軽量化設定</h2>
          </div>
          <button
            type="button"
            aria-label="閉じる"
            onClick={onClose}
            className="cursor-pointer rounded-lg border-2 border-white/30 bg-white/10 p-1 text-white hover:bg-white/20"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Quick Presets */}
          <div className="rounded-2xl border-2 border-[#102033]/20 bg-[#f4efe6] p-3">
            <div className="text-xs font-black text-[#102033] mb-2">かんたんプリセット</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                data-preset="default"
                onClick={() => {
                  setListeningField(null);
                  onChange({
                    ...DEFAULT_CONTROL_SETTINGS,
                    mouseSensitivity: settings.mouseSensitivity,
                    simpleRendering: settings.simpleRendering,
                    disablePlayerAnimation: settings.disablePlayerAnimation,
                  });
                }}
                className={`flex cursor-pointer items-center gap-2 rounded-xl border-2 px-3 py-2 text-left transition-all ${
                  settings.shoot === 'MouseLeft'
                    ? 'border-[#102033] bg-[#dff6ff] shadow-[0_3px_0_#102033]'
                    : 'border-[#102033]/30 bg-white hover:border-[#102033]'
                }`}
              >
                <Mouse className="w-4 h-4 text-[#007799] shrink-0" />
                <div>
                  <div className="text-xs font-black text-[#102033]">標準（クリック塗り）</div>
                  <div className="text-[10px] font-bold text-[#102033]/70">
                    左クリック / F で発射 · Shift / 右で潜伏
                  </div>
                </div>
              </button>

              <button
                type="button"
                data-preset="keyboard"
                onClick={() => {
                  setListeningField(null);
                  onChange({
                    ...KEY_PAINT_CONTROL_PRESET,
                    mouseSensitivity: settings.mouseSensitivity,
                    simpleRendering: settings.simpleRendering,
                    disablePlayerAnimation: settings.disablePlayerAnimation,
                  });
                }}
                className={`flex cursor-pointer items-center gap-2 rounded-xl border-2 px-3 py-2 text-left transition-all ${
                  settings.shoot !== 'MouseLeft' && settings.shootAlt !== 'MouseLeft'
                    ? 'border-[#102033] bg-[#fff3d6] shadow-[0_3px_0_#102033]'
                    : 'border-[#102033]/30 bg-white hover:border-[#102033]'
                }`}
              >
                <Keyboard className="w-4 h-4 text-[#ff5a1f] shrink-0" />
                <div>
                  <div className="text-xs font-black text-[#102033]">キーボード塗り（J / F）</div>
                  <div className="text-[10px] font-bold text-[#102033]/70">
                    J / F キーで塗る · K / Shift で潜伏
                  </div>
                </div>
              </button>
            </div>
          </div>

          {/* Individual Rebind List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-[#102033]">個別キー・ボタン割り当て</span>
              <span className="text-[10px] font-bold text-[#102033]/65">
                ボタンを押してから好きなキー / クリックを入力
              </span>
            </div>

            {BIND_ROWS.map((row) => {
              const value = settings[row.field];
              const isListening = listeningField === row.field;
              return (
                <div
                  key={row.field}
                  className="flex items-center justify-between gap-2 rounded-xl border-2 border-[#102033]/20 bg-white px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-black text-[#102033]">{row.label}</div>
                    <div className="text-[10px] font-bold text-[#102033]/65 truncate">{row.desc}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {row.allowClear && value && !isListening && (
                      <button
                        type="button"
                        onClick={() => onChange({ ...settings, [row.field]: null })}
                        className="cursor-pointer rounded-lg border border-[#102033]/30 bg-slate-100 px-2 py-1 text-[10px] font-black text-[#102033]/75 hover:bg-slate-200"
                      >
                        解除
                      </button>
                    )}
                    <button
                      type="button"
                      data-bind={row.field}
                      data-listening={isListening ? 'true' : 'false'}
                      onClick={() => setListeningField(isListening ? null : row.field)}
                      className={`min-w-[104px] cursor-pointer rounded-xl border-2 border-[#102033] px-3 py-1.5 text-xs font-black transition-all ${
                        isListening
                          ? 'bg-[#ff5a1f] text-white animate-pulse shadow-[0_2px_0_#102033]'
                          : 'bg-[#ffb703] text-[#102033] hover:bg-[#ffc733] shadow-[0_2px_0_#102033]'
                      }`}
                    >
                      {isListening ? '入力待ち...' : formatInputBindingLabel(value)}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Mouse Sensitivity */}
          <div className="rounded-xl border-2 border-[#102033]/20 bg-white px-3.5 py-2.5">
            <div className="flex items-center justify-between text-xs font-black text-[#102033] mb-1.5">
              <span>マウス視点感度</span>
              <span className="tabular-nums text-[#007799]">{settings.mouseSensitivity.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              aria-label="マウス視点感度"
              min={0.4}
              max={2.2}
              step={0.1}
              value={settings.mouseSensitivity}
              onChange={(e) =>
                onChange({ ...settings, mouseSensitivity: Number(e.target.value) || 1.0 })
              }
              className="w-full accent-[#00b4d8] cursor-pointer"
            />
          </div>

          {/* Graphics & Lightweight Settings */}
          <div
            className="rounded-2xl border-2 border-[#102033]/25 bg-[#eef7fb] p-3.5 space-y-2.5"
            data-testid="graphics-settings-section"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Gauge className="w-4 h-4 text-[#007799]" />
                <span className="text-xs font-black text-[#102033]">
                  描画の軽さ・軽量化設定
                </span>
              </div>
              <span className="text-[10px] font-bold text-[#102033]/70">
                形を残したまま動作を軽くできます
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-graphics-preset="standard"
                onClick={() => onChange(applyGraphicsPreset(settings, 'standard'))}
                className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 px-3 py-2 text-xs font-black transition-all ${
                  !settings.simpleRendering && !settings.disablePlayerAnimation
                    ? 'border-[#102033] bg-white shadow-[0_3px_0_#102033]'
                    : 'border-[#102033]/25 bg-white/70 hover:border-[#102033]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-[#ffb703]" />
                <span>標準描画</span>
              </button>

              <button
                type="button"
                data-graphics-preset="light"
                onClick={() => onChange(applyGraphicsPreset(settings, 'light'))}
                className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 px-3 py-2 text-xs font-black transition-all ${
                  settings.simpleRendering && settings.disablePlayerAnimation
                    ? 'border-[#102033] bg-[#d8f3dc] text-[#102033] shadow-[0_3px_0_#102033]'
                    : 'border-[#102033]/25 bg-white/70 hover:border-[#102033]'
                }`}
              >
                <Gauge className="w-3.5 h-3.5 text-emerald-600" />
                <span>一括で最軽量にする</span>
              </button>
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border-2 border-[#102033]/20 bg-white px-3 py-2">
              <div>
                <div className="text-xs font-black text-[#102033]">
                  描画をシンプルにする（影・質感・霧をオフ）
                </div>
                <div className="text-[10px] font-bold text-[#102033]/65">
                  建物やキャラの形はそのまま、反射・影・解像度を軽くします
                </div>
              </div>
              <input
                type="checkbox"
                data-toggle-simple="true"
                checked={settings.simpleRendering}
                onChange={(e) => onChange({ ...settings, simpleRendering: e.target.checked })}
                className="h-4 w-4 accent-[#00b4d8] cursor-pointer shrink-0"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border-2 border-[#102033]/20 bg-white px-3 py-2">
              <div>
                <div className="text-xs font-black text-[#102033]">
                  操作時のプレーヤーアニメーションをなくす
                </div>
                <div className="text-[10px] font-bold text-[#102033]/65">
                  走り・ジャンプ・揺れの動きを止め、軽い表示にします
                </div>
              </div>
              <input
                type="checkbox"
                data-toggle-no-anim="true"
                checked={settings.disablePlayerAnimation}
                onChange={(e) => onChange({ ...settings, disablePlayerAnimation: e.target.checked })}
                className="h-4 w-4 accent-[#00b4d8] cursor-pointer shrink-0"
              />
            </label>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t-2 border-[#102033]/15 bg-white px-5 py-3">
          <button
            type="button"
            onClick={() => {
              setListeningField(null);
              onChange({ ...DEFAULT_CONTROL_SETTINGS });
            }}
            className="flex cursor-pointer items-center gap-1.5 rounded-xl border-2 border-[#102033] bg-slate-100 px-3 py-2 text-xs font-black text-[#102033] hover:bg-slate-200"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>初期設定に戻す</span>
          </button>

          <button
            type="button"
            data-controls-done="true"
            onClick={onClose}
            className="cursor-pointer rounded-xl border-3 border-[#102033] bg-[#00b4d8] px-6 py-2 text-sm font-black text-white shadow-[0_3px_0_#102033] hover:bg-[#19c4e6]"
          >
            保存して閉じる
          </button>
        </div>
      </div>
    </div>
  );
}
