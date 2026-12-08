'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronRight,
  Moon,
  Sparkles,
  CloudSun,
  Target,
  Sun,
  Play,
  Pause,
  RotateCcw,
  X,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BREATHING_EXERCISES } from '@/lib/breathingData';
import { BreathingExercise } from '@/lib/types';
import { BreathFeatherIcon } from './BreathFeatherIcon';

function ExerciseIcon({ type, color }: { type: BreathingExercise['iconType']; color: string }) {
  const props = { size: 22, color, strokeWidth: 2 };
  switch (type) {
    case 'lungs':
    case 'breeze':
      return <BreathFeatherIcon size={24} color={color} strokeWidth={1.9} />;
    case 'moon':
      return <Moon {...props} />;
    case 'meditate':
      return <Sparkles {...props} />;
    case 'relax':
      return <CloudSun {...props} />;
    case 'sleep':
      return <Moon {...props} />;
    case 'focus':
      return <Target {...props} />;
    default:
      return <Sun {...props} />;
  }
}

type Phase = 'inhale' | 'holdIn' | 'exhale' | 'holdOut';

let sharedAudioCtx: AudioContext | null = null;

function playSoftChime(freq: number) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    const ctx = sharedAudioCtx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {
    // 忽略音訊播放權限錯誤
  }
}

export function BreatheTab() {
  const [selected, setSelected] = useState<BreathingExercise | null>(null);
  const [showScience, setShowScience] = useState(false);

  // 倒數計時器狀態
  const [isRunning, setIsRunning] = useState(false);
  const [remainingSec, setRemainingSec] = useState(60);
  const [elapsedInCycle, setElapsedInCycle] = useState(0);
  const [soundOn, setSoundOn] = useState(true);
  const prevPhaseRef = useRef<Phase | null>(null);

  const bpExercises = BREATHING_EXERCISES.filter((e) => e.category === 'bp');
  const generalExercises = BREATHING_EXERCISES.filter((e) => e.category === 'general');

  const openExercise = (ex: BreathingExercise) => {
    setSelected(ex);
    setRemainingSec(ex.durationSec);
    setElapsedInCycle(0);
    setIsRunning(false);
    prevPhaseRef.current = null;
  };

  const closeExercise = () => {
    setIsRunning(false);
    setSelected(null);
  };

  useEffect(() => {
    if (!isRunning || !selected) return;
    const timer = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          if (soundOn) playSoftChime(528);
          return 0;
        }
        return prev - 1;
      });
      setElapsedInCycle((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRunning, selected, soundOn]);

  // 計算當前呼吸階段與剩餘秒數
  let currentPhase: Phase = 'inhale';
  let phaseRemain = selected?.inhaleSec || 4;
  let phaseLabel = '緩慢吸氣';
  let circleScale = 1;

  if (selected) {
    const cycleLen =
      selected.inhaleSec +
      selected.holdInSec +
      selected.exhaleSec +
      selected.holdOutSec;
    const pos = elapsedInCycle % (cycleLen || 1);

    if (pos < selected.inhaleSec) {
      currentPhase = 'inhale';
      phaseRemain = selected.inhaleSec - pos;
      phaseLabel = '緩慢吸氣';
      circleScale = isRunning ? 1.24 : 1;
    } else if (pos < selected.inhaleSec + selected.holdInSec) {
      currentPhase = 'holdIn';
      phaseRemain = selected.inhaleSec + selected.holdInSec - pos;
      phaseLabel = '輕輕屏息';
      circleScale = 1.24;
    } else if (pos < selected.inhaleSec + selected.holdInSec + selected.exhaleSec) {
      currentPhase = 'exhale';
      phaseRemain =
        selected.inhaleSec + selected.holdInSec + selected.exhaleSec - pos;
      phaseLabel = '平穩吐氣';
      circleScale = 0.84;
    } else {
      currentPhase = 'holdOut';
      phaseRemain = cycleLen - pos;
      phaseLabel = '放鬆停頓';
      circleScale = 0.84;
    }
  }

  useEffect(() => {
    if (!isRunning || !soundOn) return;
    if (prevPhaseRef.current !== currentPhase) {
      prevPhaseRef.current = currentPhase;
      if (currentPhase === 'inhale') playSoftChime(432);
      else if (currentPhase === 'exhale') playSoftChime(324);
    }
  }, [currentPhase, isRunning, soundOn]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="page-container">
      <header className="tab-header">
        <h1 className="page-title">呼吸練習</h1>
      </header>

      {/* 頂部焦點卡 */}
      <button
        type="button"
        className="breathe-hero-card"
        onClick={() => setShowScience((v) => !v)}
      >
        <div className="breathe-hero-icon">
          <BreathFeatherIcon size={26} color="var(--primary)" strokeWidth={1.9} />
        </div>
        <div className="breathe-hero-text">
          <div className="breathe-hero-title">在幾分鐘內平穩血壓</div>
          <div className="breathe-hero-sub">查看慢速呼吸如何影響血壓與脈搏</div>
        </div>
        <ChevronRight size={18} color="#9AA3AE" />
      </button>

      {showScience && (
        <div className="inline-tip" style={{ marginTop: 10 }}>
          研究顯示，每分鐘約 6 次的慢速深呼吸（例如吸氣 4 秒、吐氣 6 秒）能在短短 1～3 分鐘內活化副交感神經、降低交感神經張力，有助於量血壓前讓數值更真實平穩。
        </div>
      )}

      {/* 血壓練習橫向卡片 */}
      <div className="section-heading-row">
        <BreathFeatherIcon size={19} color="var(--primary)" strokeWidth={2} />
        <h2 className="section-heading">血壓練習</h2>
      </div>

      <div className="bp-breathe-scroll">
        {bpExercises.map((ex) => (
          <button
            key={ex.id}
            type="button"
            className="bp-breathe-card"
            onClick={() => openExercise(ex)}
          >
            <div
              className="breathe-icon-box"
              style={{ backgroundColor: ex.accentBg }}
            >
              <ExerciseIcon type={ex.iconType} color={ex.accentColor} />
            </div>
            <div className="bp-breathe-title">{ex.title}</div>
            <p className="bp-breathe-desc">{ex.description}</p>
            <div className="bp-breathe-link">
              <span>開始 1 分鐘練習</span>
              <ChevronRight size={15} />
            </div>
          </button>
        ))}
      </div>

      {/* 一般呼吸練習縱向清單 */}
      <div className="section-heading-row">
        <BreathFeatherIcon size={19} color="var(--primary)" strokeWidth={2} />
        <h2 className="section-heading">呼吸練習</h2>
      </div>

      <div className="breathe-list">
        {generalExercises.map((ex) => (
          <button
            key={ex.id}
            type="button"
            className="breathe-list-card"
            onClick={() => openExercise(ex)}
          >
            <div
              className="breathe-list-icon"
              style={{ backgroundColor: ex.accentBg }}
            >
              <ExerciseIcon type={ex.iconType} color={ex.accentColor} />
            </div>
            <div className="breathe-list-body">
              <div className="breathe-list-title">{ex.title}</div>
              <p className="breathe-list-desc">{ex.description}</p>
            </div>
            <ChevronRight size={18} color="#B0B8C1" />
          </button>
        ))}
      </div>

      {/* 1 分鐘呼吸節奏倒數 Modal */}
      {selected && (
        <div
          className="modal-backdrop"
          onClick={closeExercise}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="breathe-session-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-header">
              <div>
                <h2 className="sheet-title">{selected.title}</h2>
                <p className="sheet-sub">
                  節奏：吸 {selected.inhaleSec}s
                  {selected.holdInSec > 0 ? ` · 屏 ${selected.holdInSec}s` : ''}
                  {' · '}吐 {selected.exhaleSec}s
                  {selected.holdOutSec > 0 ? ` · 停 ${selected.holdOutSec}s` : ''}
                </p>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="icon-circle-btn"
                  onClick={() => setSoundOn((s) => !s)}
                  aria-label={soundOn ? '關閉提示音' : '開啟提示音'}
                >
                  {soundOn ? <Volume2 size={17} /> : <VolumeX size={17} />}
                </button>
                <button
                  type="button"
                  className="icon-circle-btn"
                  onClick={closeExercise}
                  aria-label="關閉呼吸練習"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="breathe-stage">
              <div
                className="breathe-ring-outer"
                style={{
                  transform: `scale(${circleScale})`,
                }}
              >
                <div className="breathe-ring-inner">
                  {remainingSec === 0 ? (
                    <>
                      <span className="breathe-phase-text">練習完成</span>
                      <span className="breathe-phase-sec">做得很好</span>
                    </>
                  ) : (
                    <>
                      <span className="breathe-phase-text">
                        {isRunning ? phaseLabel : '準備開始'}
                      </span>
                      <span className="breathe-phase-sec">
                        {isRunning ? `${phaseRemain} 秒` : '點擊開始'}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="breathe-countdown">{formatTimer(remainingSec)}</div>

            <div className="breathe-controls">
              <button
                type="button"
                className="icon-circle-btn large"
                onClick={() => {
                  setIsRunning(false);
                  setRemainingSec(selected.durationSec);
                  setElapsedInCycle(0);
                  prevPhaseRef.current = null;
                }}
                aria-label="重設計時"
              >
                <RotateCcw size={18} />
              </button>

              <button
                id="btn-breathe-toggle"
                type="button"
                className="btn-primary-pill"
                onClick={() => {
                  if (remainingSec === 0) {
                    setRemainingSec(selected.durationSec);
                    setElapsedInCycle(0);
                  }
                  setIsRunning((r) => !r);
                }}
              >
                {isRunning ? <Pause size={18} /> : <Play size={18} />}
                <span>
                  {remainingSec === 0
                    ? '再練習一次'
                    : isRunning
                    ? '暫停呼吸'
                    : '開始 1 分鐘練習'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
