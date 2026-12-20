/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { PauseModal } from './components/Modals';
import { PhotoAlbumModal } from './components/PhotoAlbumModal';
import { SplashScreen } from './components/SplashScreen';
import { TitleOverlay } from './components/TitleOverlay';
import { SoundEngine } from './game/audio';
import { RunnerEngine } from './game/engine';
import {
  SKATEBOARD_COOLDOWN,
  SKATEBOARD_DURATION,
  loadMarketState,
  loadPhotoAlbumState,
  saveMarketState,
} from './game/rules';
import {
  type GameState,
  type HudSnapshot,
  type MarketSaveState,
  type PhotoAlbumSaveState,
} from './game/types';

function loadInitialMarketState(): MarketSaveState {
  const loaded = loadMarketState();
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const testVault = params.get('test_vault');
    if (testVault !== null) {
      const parsed = Number.parseInt(testVault, 10);
      if (
        Number.isFinite(parsed) &&
        parsed >= 0 &&
        window.sessionStorage.getItem('hatay_test_vault_seeded') !== testVault
      ) {
        window.sessionStorage.setItem('hatay_test_vault_seeded', testVault);
        return saveMarketState({ ...loaded, vaultGold: parsed });
      }
    }
  }
  return loaded;
}

const INITIAL_HUD: HudSnapshot = {
  playMode: 'free_roam',
  score: 0,
  distance: 0,
  coins: 0,
  meatCount: 0,
  dessertCount: 0,
  vaultGold: 0,
  vaultMeat: 0,
  vaultDessert: 0,
  multiplier: 1,
  speedKmh: 0,
  speedBoostActive: false,
  chaseAlert: false,
  chaseDangerRatio: 0,
  skateboardActive: false,
  skateboardRemaining: 0,
  skateboardDuration: SKATEBOARD_DURATION,
  skateboardCooldown: 0,
  skateboardCooldownTotal: SKATEBOARD_COOLDOWN,
  starterShieldActive: false,
  passiveImmunityRemaining: 0,
  passiveImmunityTotal: 0,
  hasAlwaysMagnet: false,
  activePowerUps: [],
  nearMiss: null,
  pickupToast: null,
  vaultFlyEvents: [],
  culturalCard: null,
  monumentCard: null,
  sceneZoneBadge: null,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RunnerEngine | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);
  const touchRingRef = useRef<HTMLDivElement | null>(null);
  const touchThumbRef = useRef<HTMLDivElement | null>(null);

  const [gameState, setGameState] = useState<GameState>('title');
  const [splashVisible, setSplashVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') !== '1' && params.get('skip_splash') !== '1';
  });
  const [engineReady, setEngineReady] = useState(false);
  const [engineError, setEngineError] = useState<string | null>(null);
  const [photoAlbumOpen, setPhotoAlbumOpen] = useState(false);
  const [photoFlash, setPhotoFlash] = useState(false);
  const [photoAlbumState, setPhotoAlbumState] = useState<PhotoAlbumSaveState>(() =>
    loadPhotoAlbumState(),
  );
  const [marketState, setMarketState] = useState<MarketSaveState>(() =>
    loadInitialMarketState(),
  );
  const [isMuted, setIsMuted] = useState(false);
  const [hud, setHud] = useState<HudSnapshot>(() => ({
    ...INITIAL_HUD,
    vaultGold: marketState.vaultGold,
    vaultMeat: marketState.vaultMeat,
    vaultDessert: marketState.vaultDessert,
  }));

  useEffect(() => {
    document.body.dataset.state = gameState;
  }, [gameState]);

  useEffect(() => {
    if (engineReady && !splashVisible && gameState === 'title') {
      engineRef.current?.playTitleWelcomeOnce();
    }
  }, [engineReady, splashVisible, gameState]);

  const handleToggleMute = useCallback(() => {
    if (!soundRef.current) return;
    const nextMuted = soundRef.current.toggleMute();
    setIsMuted(nextMuted);
  }, []);

  const handleSkipTrack = useCallback(() => {
    const sound = soundRef.current;
    if (!sound) return;
    const next = sound.skipMusicTrack();
    if (next) {
      setHud((prev) => ({
        ...prev,
        musicTrackTitle: next.title,
        musicTrackSeq: sound.getMusicChangeSeq(),
      }));
    }
  }, []);

  const handleStart = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    setPhotoAlbumOpen(false);
    engine.selectCharacter('hakan');
    engine.setPlayConfig('free_roam');
    setHud((prev) => ({
      ...INITIAL_HUD,
      vaultGold: prev.vaultGold,
      vaultMeat: marketStateRef.current.vaultMeat,
      vaultDessert: marketStateRef.current.vaultDessert,
    }));
    setGameState('playing');
    document.body.dataset.state = 'playing';
    engine.startRun();
  }, []);

  const handlePause = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const current = engine.getState();
    if (current === 'playing') {
      engine.pauseRun();
      setGameState('paused');
    } else if (current === 'paused') {
      engine.resumeRun();
      setGameState('playing');
    }
  }, []);

  const handleResume = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.resumeRun();
    setGameState('playing');
  }, []);

  const handleReturnToTitle = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.returnToTitle();
    engine.selectCharacter('hakan');
    setGameState('title');
  }, []);

  const callbacksRef = useRef({
    onStart: handleStart,
    onPause: handlePause,
    onToggleMute: handleToggleMute,
  });
  callbacksRef.current = {
    onStart: handleStart,
    onPause: handlePause,
    onToggleMute: handleToggleMute,
  };

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const sound = new SoundEngine();
    soundRef.current = sound;

    let engine: RunnerEngine;
    try {
      engine = new RunnerEngine(mountEl, sound, {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onMarketStateChange: (nextMarket) => setMarketState(nextMarket),
        onPhotoCaptured: ({ nextAlbum }) => {
          setPhotoAlbumState(nextAlbum);
          setPhotoFlash(true);
          window.setTimeout(() => setPhotoFlash(false), 210);
        },
        onFreeRoamTouchVisual: (active, ox, oy, cx, cy, sprinting) => {
          const ring = touchRingRef.current;
          const thumb = touchThumbRef.current;
          if (!ring || !thumb) return;
          if (!active) {
            ring.style.opacity = '0';
            return;
          }
          ring.style.opacity = '1';
          ring.style.transform = `translate3d(${ox}px, ${oy}px, 0)`;
          let dx = cx - ox;
          let dy = cy - oy;
          const dist = Math.hypot(dx, dy);
          const maxR = 36;
          if (dist > maxR) {
            const s = maxR / dist;
            dx *= s;
            dy *= s;
          }
          thumb.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
          thumb.style.backgroundColor = sprinting
            ? 'rgba(56, 189, 248, 0.92)'
            : 'rgba(251, 191, 36, 0.88)';
        },
        onGameOver: () => {
          setGameState('title');
        },
        onPauseRequest: () => callbacksRef.current.onPause(),
        onMuteToggleRequest: () => callbacksRef.current.onToggleMute(),
        onStartFromTitleRequest: () => {
          if (!splashVisibleRef.current && !photoAlbumOpenRef.current) {
            callbacksRef.current.onStart();
          }
        },
      });
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : '3B grafik motoru başlatılamadı (WebGL desteği gerekiyor).';
      console.error('[Hatay3D] Engine init failed:', err);
      setEngineError(msg);
      return;
    }
    engine.setMarketState(marketStateRef.current);
    engine.selectCharacter('hakan');
    engine.setPlayConfig('free_roam');
    engineRef.current = engine;
    setEngineReady(true);

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      setSplashVisible(false);
      engine.setPlayConfig('free_roam');
      setGameState('playing');
      document.body.dataset.state = 'playing';
      engine.startRun();
    } else if (params.get('skip_splash') === '1') {
      setSplashVisible(false);
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const splashVisibleRef = useRef(splashVisible);
  splashVisibleRef.current = splashVisible;
  const photoAlbumOpenRef = useRef(photoAlbumOpen);
  photoAlbumOpenRef.current = photoAlbumOpen;
  const marketStateRef = useRef(marketState);
  marketStateRef.current = marketState;

  return (
    <main className="relative h-full w-full overflow-hidden bg-[#1a120b]">
      {/* Isolated WebGL Canvas Mount */}
      <div
        ref={canvasMountRef}
        data-testid="game-canvas-mount"
        className="absolute inset-0 h-full w-full"
      />

      {engineError && (
        <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-4 bg-[#1a120b] px-6 text-center text-amber-50">
          <h1 className="font-display text-xl font-black">3B Ekran Başlatılamadı</h1>
          <p className="max-w-sm text-sm text-amber-100/80">{engineError}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="cursor-pointer rounded-full bg-amber-500 px-6 py-2.5 text-sm font-extrabold text-stone-950 hover:bg-amber-400"
          >
            Tekrar Dene
          </button>
        </div>
      )}

      {gameState === 'title' && !splashVisible && !engineError && (
        <TitleOverlay onStart={handleStart} />
      )}

      {gameState === 'playing' && (
        <GameHud
          hud={hud}
          isMuted={isMuted}
          onPause={handlePause}
          onToggleMute={handleToggleMute}
          onSkipTrack={handleSkipTrack}
          onCycleCameraMode={() => engineRef.current?.cycleFreeRoamCameraMode()}
          onCapturePhoto={() => engineRef.current?.captureAntakyaPhoto()}
          onOpenPhotoAlbum={() => {
            if (engineRef.current?.getState() === 'playing') {
              engineRef.current.pauseRun();
              setGameState('paused');
            }
            setPhotoAlbumOpen(true);
          }}
          onPossessNpc={(charId) => engineRef.current?.possessNpc(charId)}
          onReleaseNpcControl={() => engineRef.current?.releaseNpcControl()}
          onWarpFreeRoam={(warpId) => engineRef.current?.warpFreeRoamTo(warpId)}
          onTalkNpc={() => engineRef.current?.startNearestNpcDialogue()}
          onStopDialogue={() => engineRef.current?.stopNpcDialogue()}
          onBoardTram={() => engineRef.current?.boardExpressTram()}
          onBoardCar={() => engineRef.current?.enterNearestDrivableCar()}
          onExitCar={() => engineRef.current?.exitDrivenCar()}
          onOpenCheckpoint={() => engineRef.current?.openNearestCheckpoint()}
          onCheckpointAction={(action) => engineRef.current?.performCheckpointAction(action)}
          onResolveCheckpoint={(outcome) => engineRef.current?.resolveCheckpointCase(outcome)}
          onCloseCheckpoint={() => engineRef.current?.closeCheckpointCase()}
          onDriveControl={(patch) => engineRef.current?.setFreeRoamDriveInput(patch)}
          touchRingRef={touchRingRef}
          touchThumbRef={touchThumbRef}
        />
      )}

      {photoFlash && (
        <div
          className="pointer-events-none fixed inset-0 z-50 bg-white/80 transition-opacity duration-200"
          aria-hidden="true"
        />
      )}

      {gameState === 'paused' && !photoAlbumOpen && (
        <PauseModal
          onResume={handleResume}
          onRestart={handleStart}
          onReturnToTitle={handleReturnToTitle}
        />
      )}

      {photoAlbumOpen && (
        <PhotoAlbumModal
          album={photoAlbumState}
          onDeletePhoto={(id) => {
            const next = engineRef.current?.deletePhoto(id);
            if (next) setPhotoAlbumState(next);
          }}
          onClose={() => {
            setPhotoAlbumOpen(false);
            if (gameState === 'paused') {
              engineRef.current?.resumeRun();
              setGameState('playing');
            }
          }}
        />
      )}

      {splashVisible && (
        <SplashScreen
          engineReady={engineReady}
          onInteract={() => soundRef.current?.unlock()}
          onComplete={() => setSplashVisible(false)}
        />
      )}
    </main>
  );
}
