import { useEffect, useRef, useState, type RefObject } from 'react';
import {
  Camera,
  Car,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Cloud,
  CloudRain,
  Compass,
  Droplets,
  Eye,
  Images,
  LogOut,
  MapPin,
  MessageCircle,
  Pause,
  Search,
  ShieldCheck,
  SkipForward,
  Snowflake,
  Sun,
  TrainFront,
  Users,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  type CharacterId,
  type HudSnapshot,
  type NpcRoutineState,
} from '../game/types';

export interface DriveControlPatch {
  forward?: boolean;
  back?: boolean;
  left?: boolean;
  right?: boolean;
  brake?: boolean;
}

interface GameHudProps {
  hud: HudSnapshot;
  isMuted: boolean;
  onPause: () => void;
  onToggleMute: () => void;
  onSkipTrack: () => void;
  onCycleCameraMode?: () => void;
  onCapturePhoto?: () => void;
  onOpenPhotoAlbum?: () => void;
  onPossessNpc?: (charId: CharacterId) => void;
  onReleaseNpcControl?: () => void;
  onWarpFreeRoam?: (warpId: string) => void;
  onTalkNpc?: () => void;
  onStopDialogue?: () => void;
  onBoardTram?: () => void;
  onBoardCar?: () => void;
  onExitCar?: () => void;
  onOpenCheckpoint?: () => void;
  onCheckpointAction?: (action: 'license' | 'body_search' | 'car_search') => void;
  onResolveCheckpoint?: (outcome: 'pass' | 'warning' | 'fine') => void;
  onCloseCheckpoint?: () => void;
  onDriveControl?: (patch: DriveControlPatch) => void;
  touchRingRef?: RefObject<HTMLDivElement | null>;
  touchThumbRef?: RefObject<HTMLDivElement | null>;
}

const ROUTINE_LABELS: Record<NpcRoutineState, string> = {
  home: 'Evde',
  work: 'İşte',
  cafe: 'Kafede',
  stroll: 'Gezide',
  photo: 'Fotoda',
};

export function GameHud({
  hud,
  isMuted,
  onPause,
  onToggleMute,
  onSkipTrack,
  onCycleCameraMode,
  onCapturePhoto,
  onOpenPhotoAlbum,
  onPossessNpc,
  onReleaseNpcControl,
  onWarpFreeRoam,
  onTalkNpc,
  onStopDialogue,
  onBoardTram,
  onBoardCar,
  onExitCar,
  onOpenCheckpoint,
  onCheckpointAction,
  onResolveCheckpoint,
  onCloseCheckpoint,
  onDriveControl,
  touchRingRef,
  touchThumbRef,
}: GameHudProps) {
  const [exploreDrawerOpen, setExploreDrawerOpen] = useState(false);
  const [exploreTab, setExploreTab] = useState<'places' | 'npcs'>('places');
  const isDrivingVehicle = Boolean(hud.freeRoam?.drivingVehicle);
  const wasDrivingRef = useRef(false);

  useEffect(() => {
    if (wasDrivingRef.current && !isDrivingVehicle) {
      onDriveControl?.({
        forward: false,
        back: false,
        left: false,
        right: false,
        brake: false,
      });
    }
    wasDrivingRef.current = isDrivingVehicle;
  }, [isDrivingVehicle, onDriveControl]);

  const fr = hud.freeRoam;
  if (!fr) {
    return null;
  }
  const isNpcMode = fr.controlMode === 'npc';

  return (
    <div
      data-testid="free-roam-hud"
      className="pointer-events-none fixed inset-0 z-20 flex flex-col items-stretch justify-start p-2.5 sm:p-4"
    >
      {/* Floating Screen-Drag Indicator (updates via DOM refs, zero React re-renders) */}
      <div
        ref={touchRingRef}
        aria-hidden="true"
        className={`pointer-events-none fixed left-0 top-0 z-10 -ml-11 -mt-11 h-22 w-22 rounded-full border-2 border-amber-300/65 bg-amber-950/20 opacity-0 transition-opacity duration-100 ${
          fr.drivingVehicle ? 'hidden' : ''
        }`}
      >
        <div
          ref={touchThumbRef}
          className="absolute left-1/2 top-1/2 -ml-4 -mt-4 h-8 w-8 rounded-full bg-amber-400/85 shadow-md"
        />
      </div>

      {/* Top Perimeter Bar — open viewport with zero status boxes covering the center */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left: Spectator Exit + Weather / Season Strip */}
        <div className="flex items-center gap-1.5">
          {isNpcMode && (
            <button
              type="button"
              data-testid="return-spectator-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onReleaseNpcControl?.();
              }}
              className="pointer-events-auto inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-sky-400 px-2.5 text-xs font-black text-stone-950 shadow-md transition-colors hover:bg-sky-300 sm:h-10"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>İzleyiciye Dön</span>
            </button>
          )}
          {hud.weatherSeason && (
            <div
              data-testid="weather-season-badge"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/15 px-2.5 text-[11px] font-bold text-amber-50 sm:h-10"
              style={{ backgroundColor: 'rgba(14, 10, 7, 0.52)' }}
              title={hud.weatherSeason.label}
            >
              {hud.weatherSeason.icon === 'sun' ? (
                <Sun className="h-3.5 w-3.5 text-amber-300" />
              ) : hud.weatherSeason.icon === 'cloud' ? (
                <Cloud className="h-3.5 w-3.5 text-slate-300" />
              ) : hud.weatherSeason.icon === 'rain' ? (
                <CloudRain className="h-3.5 w-3.5 text-sky-300" />
              ) : hud.weatherSeason.icon === 'snow' ? (
                <Snowflake className="h-3.5 w-3.5 text-cyan-200" />
              ) : (
                <Droplets className="h-3.5 w-3.5 text-teal-300" />
              )}
              <span>{hud.weatherSeason.shortLabel}</span>
            </div>
          )}
        </div>

        {/* Top-Right: Discovery, Camera, Photo, Album & Audio Controls */}
        <div className="flex flex-col items-end gap-1.5">
          <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5">
            <button
              type="button"
              data-testid="toggle-explore-drawer-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                setExploreDrawerOpen((v) => !v);
              }}
              className={`flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-extrabold transition-colors sm:h-10 ${
                exploreDrawerOpen
                  ? 'border-amber-300 bg-amber-400 text-stone-950'
                  : 'border-white/15 text-amber-100 hover:border-amber-300/60 hover:text-white'
              }`}
              style={
                exploreDrawerOpen
                  ? undefined
                  : { backgroundColor: 'rgba(14, 10, 7, 0.58)' }
              }
            >
              <Compass className="h-4 w-4" />
              <span className="hidden sm:inline">Mekan &amp; Karakter</span>
            </button>

            {isNpcMode && (
              <button
                type="button"
                data-testid="cycle-camera-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onCycleCameraMode?.();
                }}
                aria-label="Kamera Açısı [C]"
                title={`Kamera: ${fr.cameraLabel}`}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/15 text-sky-300 transition-colors hover:border-sky-300/60 hover:text-white sm:h-10 sm:w-10"
                style={{ backgroundColor: 'rgba(14, 10, 7, 0.58)' }}
              >
                <Video className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              data-testid="capture-photo-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onCapturePhoto?.();
              }}
              aria-label="Fotoğraf Çek [F]"
              title="Fotoğraf Çek [F]"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-amber-500 text-stone-950 shadow-md transition-transform hover:bg-amber-400 active:scale-95 sm:h-10 sm:w-10"
            >
              <Camera className="h-4 w-4" />
            </button>

            <button
              type="button"
              data-testid="open-album-hud-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenPhotoAlbum?.();
              }}
              aria-label={`Albüm (${fr.photosCount})`}
              className="flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-2 text-xs font-extrabold text-amber-100 transition-colors hover:border-amber-300/60 hover:text-white sm:h-10 sm:px-2.5"
              style={{ backgroundColor: 'rgba(14, 10, 7, 0.58)' }}
            >
              <Images className="h-4 w-4 text-amber-300" />
              <span className="tabular-nums">{fr.photosCount}</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="skip-music-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onSkipTrack();
              }}
              aria-label="Sonraki Müzik [N]"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/15 text-amber-100 transition-colors hover:border-amber-300/60 hover:text-white sm:h-10 sm:w-10"
              style={{ backgroundColor: 'rgba(14, 10, 7, 0.58)' }}
            >
              <SkipForward className="h-4 w-4 text-emerald-300" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={isMuted ? 'Sesi Aç [M]' : 'Sesi Kapat [M]'}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/15 text-amber-100 transition-colors hover:border-amber-300/60 hover:text-white sm:h-10 sm:w-10"
              style={{ backgroundColor: 'rgba(14, 10, 7, 0.58)' }}
            >
              {isMuted ? (
                <VolumeX className="h-4 w-4 text-rose-400" />
              ) : (
                <Volume2 className="h-4 w-4 text-amber-300" />
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              aria-label="Oyunu Duraklat [P]"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/15 text-amber-100 transition-colors hover:border-amber-300/60 hover:text-white sm:h-10 sm:w-10"
              style={{ backgroundColor: 'rgba(14, 10, 7, 0.58)' }}
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>

          {/* Collapsible Top-Right Discovery & Character Control Drawer */}
          {exploreDrawerOpen && (
            <div
              data-testid="free-roam-explore-drawer"
              className="pointer-events-auto mt-1 flex w-[300px] max-w-[calc(100vw-20px)] flex-col overflow-hidden rounded-2xl border border-amber-200/20 shadow-2xl sm:w-[340px]"
              style={{ backgroundColor: 'rgba(14, 10, 7, 0.9)' }}
            >
              <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setExploreTab('places')}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-extrabold transition-colors ${
                      exploreTab === 'places'
                        ? 'bg-amber-400 text-stone-950'
                        : 'text-amber-100/80 hover:bg-white/10'
                    }`}
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    Mekanlar ({fr.warpSpots.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setExploreTab('npcs')}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-extrabold transition-colors ${
                      exploreTab === 'npcs'
                        ? 'bg-emerald-400 text-stone-950'
                        : 'text-amber-100/80 hover:bg-white/10'
                    }`}
                  >
                    <Users className="h-3.5 w-3.5" />
                    Karakterler ({fr.npcsRoster.length})
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setExploreDrawerOpen(false)}
                  aria-label="Listeyi Kapat"
                  className="cursor-pointer rounded-md p-1 text-amber-100/70 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="max-h-[54vh] overflow-y-auto p-2">
                {exploreTab === 'places' ? (
                  <div className="flex flex-col gap-1.5">
                    {fr.warpSpots.map((spot) => (
                      <button
                        key={spot.id}
                        type="button"
                        data-testid={`warp-spot-${spot.id}`}
                        onClick={() => {
                          onWarpFreeRoam?.(spot.id);
                          setExploreDrawerOpen(false);
                        }}
                        className="flex cursor-pointer flex-col items-start rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-left transition-colors hover:border-amber-300/50 hover:bg-amber-500/15"
                      >
                        <span className="font-display text-xs font-black text-amber-200">
                          {spot.title}
                        </span>
                        <span className="text-[10px] font-medium text-amber-100/70">
                          {spot.subtitle}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    {isNpcMode && (
                      <button
                        type="button"
                        onClick={() => {
                          onReleaseNpcControl?.();
                          setExploreDrawerOpen(false);
                        }}
                        className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/20 px-3 py-2 text-xs font-black text-sky-200 hover:bg-sky-500/30"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        İzleyici Kamerasına Dön
                      </button>
                    )}
                    {fr.npcsRoster.map((npc) => {
                      const isActiveNpc = fr.controlledNpcId === npc.id;
                      return (
                        <button
                          key={npc.id}
                          type="button"
                          data-testid={`possess-npc-${npc.id}`}
                          onClick={() => {
                            onPossessNpc?.(npc.id);
                            setExploreDrawerOpen(false);
                          }}
                          className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors ${
                            isActiveNpc
                              ? 'border-emerald-400 bg-emerald-500/25'
                              : 'border-white/10 bg-white/5 hover:border-emerald-300/50 hover:bg-emerald-500/15'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="font-display text-xs font-black text-white">
                                {npc.name}
                              </span>
                              <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] font-bold text-amber-200">
                                {isActiveNpc ? 'Kontrolde' : ROUTINE_LABELS[npc.routine]}
                              </span>
                            </div>
                            <p className="truncate text-[10px] text-amber-100/75">
                              {npc.districtTitle}
                            </p>
                          </div>
                          <span className="shrink-0 text-[10px] font-extrabold text-emerald-300">
                            {isActiveNpc ? 'Aktif' : 'Kontrol Et'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Compact Active Dialogue Strip / Talk Prompt only when conversing or beside an NPC */}
      {fr.activeDialogue && !exploreDrawerOpen ? (
        <div
          data-testid="free-roam-dialogue-box"
          className="pointer-events-auto mx-auto mt-2 flex w-full max-w-md items-center gap-2 rounded-lg px-3 py-1.5 shadow-md"
          style={{ backgroundColor: 'rgba(14, 10, 7, 0.72)' }}
        >
          <div className="min-w-0 flex-1">
            <span
              className={`mr-1.5 text-[10px] font-black uppercase tracking-wide ${
                fr.activeDialogue.speakerRole === 'player'
                  ? 'text-emerald-300'
                  : 'text-amber-300'
              }`}
            >
              {fr.activeDialogue.speakerLabel}:
            </span>
            <span className="text-xs font-semibold text-amber-50">
              “{fr.activeDialogue.text}”
            </span>
          </div>
          <button
            type="button"
            data-testid="stop-dialogue-btn"
            aria-label="Konuşmayı Bitir"
            onClick={(e) => {
              e.currentTarget.blur();
              onStopDialogue?.();
            }}
            className="shrink-0 cursor-pointer rounded p-0.5 text-amber-100/70 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {!fr.drivingVehicle &&
        !exploreDrawerOpen &&
        ((!fr.activeDialogue &&
          (fr.nearbyTalkNpc || fr.nearbyTramStation || fr.nearbyCheckpoint)) ||
          fr.nearbyDrivableCar) && (
          <div className="mx-auto mt-2 flex flex-wrap items-center justify-center gap-2">
            {fr.nearbyDrivableCar && (
              <button
                type="button"
                data-testid="board-car-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onBoardCar?.();
                }}
                className="pointer-events-auto inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-black text-stone-950 shadow-lg ring-1 ring-amber-200/70 transition-transform hover:bg-amber-300 active:scale-95"
              >
                <Car className="h-4 w-4" />
                <span>{fr.nearbyDrivableCar.label} · Arabaya Bin [E]</span>
              </button>
            )}
            {!fr.activeDialogue && fr.nearbyTalkNpc && (
              <button
                type="button"
                data-testid="talk-npc-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTalkNpc?.();
                }}
                className="pointer-events-auto inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-black text-stone-950 shadow-lg transition-transform hover:bg-emerald-400 active:scale-95"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                {fr.nearbyTalkNpc.name} ile Konuş [E]
              </button>
            )}
            {!fr.activeDialogue && fr.nearbyTramStation && (
              <button
                type="button"
                data-testid="board-tram-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onBoardTram?.();
                }}
                className="pointer-events-auto inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-black text-white shadow-lg transition-transform hover:bg-rose-500 active:scale-95"
              >
                <TrainFront className="h-3.5 w-3.5" />
                {fr.nearbyTramStation.isRidingTram
                  ? `Tramvay → ${fr.nearbyTramStation.nextStationName}`
                  : `Tramvaya Bin → ${fr.nearbyTramStation.nextStationName} [T]`}
              </button>
            )}
            {!fr.activeCheckpointCase && fr.nearbyCheckpoint && (
              <button
                type="button"
                data-testid="police-checkpoint-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenCheckpoint?.();
                }}
                className="pointer-events-auto inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-black text-white shadow-lg ring-1 ring-sky-300/70 transition-transform hover:bg-blue-500 active:scale-95"
              >
                <ShieldCheck className="h-4 w-4 text-amber-300" />
                <span>
                  {fr.nearbyCheckpoint.stoppedVehicleLabel
                    ? `Uygulama · ${fr.nearbyCheckpoint.stoppedVehicleLabel} Kontrolü [K]`
                    : `Polis Uygulama · Ehliyet & Arama [K]`}
                </span>
              </button>
            )}
          </div>
        )}

      {/* Driving near Police Checkpoint Prompt */}
      {fr.drivingVehicle && !fr.activeCheckpointCase && fr.nearbyCheckpoint && (
        <div className="mx-auto mt-2 flex items-center justify-center">
          <button
            type="button"
            data-testid="police-checkpoint-drive-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenCheckpoint?.();
            }}
            className="pointer-events-auto inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-black text-white shadow-lg ring-1 ring-red-400/70 transition-transform hover:bg-blue-500 active:scale-95"
          >
            <ShieldCheck className="h-4 w-4 text-amber-300" />
            <span>DUR · Polis Kontrol Noktası — Ehliyet / Arama [K]</span>
          </button>
        </div>
      )}

      {/* Interactive Antakya Police Control / GBT / License / Body & Vehicle Search Panel */}
      {fr.activeCheckpointCase && (
        <div
          data-testid="police-checkpoint-panel"
          className="pointer-events-auto mx-auto mt-2 w-full max-w-md overflow-hidden rounded-xl border border-sky-400/45 text-slate-100 shadow-2xl"
          style={{ backgroundColor: 'rgba(10, 18, 34, 0.94)' }}
        >
          <div className="flex items-start justify-between gap-2 border-b border-white/10 bg-blue-950/80 px-3.5 py-2.5">
            <div>
              <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.16em] text-amber-300">
                <ShieldCheck className="h-3.5 w-3.5 text-sky-300" />
                <span>{fr.activeCheckpointCase.officerTeam}</span>
              </div>
              <div className="text-sm font-black text-white">
                {fr.activeCheckpointCase.checkpointTitle}
              </div>
              <div className="text-[11px] text-sky-200/80">
                {fr.activeCheckpointCase.mode === 'player_stopped'
                  ? 'Aracınız rutin kontrol için durduruldu.'
                  : 'Durdurulan araç üzerinde GBT, ehliyet ve arama denetimi.'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onCloseCheckpoint?.()}
              className="cursor-pointer rounded p-1 text-slate-300 hover:bg-white/10 hover:text-white"
              aria-label="Kapat"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-2.5 p-3.5">
            <div className="grid grid-cols-3 gap-2 rounded-lg border border-white/10 bg-slate-900/80 p-2.5 text-[11px]">
              <div>
                <div className="text-[9px] font-bold uppercase text-slate-400">Plaka</div>
                <div className="font-mono text-xs font-black text-amber-300">
                  {fr.activeCheckpointCase.plate}
                </div>
              </div>
              <div>
                <div className="text-[9px] font-bold uppercase text-slate-400">Sürücü</div>
                <div className="truncate font-bold text-white">
                  {fr.activeCheckpointCase.driverName}
                </div>
              </div>
              <div>
                <div className="text-[9px] font-bold uppercase text-slate-400">Araç</div>
                <div className="truncate font-bold text-sky-200">
                  {fr.activeCheckpointCase.vehicleLabel}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                data-testid="cp-action-license"
                disabled={fr.activeCheckpointCase.licenseChecked}
                onClick={() => onCheckpointAction?.('license')}
                className="flex cursor-pointer flex-col items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-900/45 px-2 py-2 text-[11px] font-bold text-sky-100 transition hover:bg-sky-800/60 disabled:cursor-default disabled:opacity-65"
              >
                <ShieldCheck className="h-4 w-4 text-sky-300" />
                <span>Ehliyet & Ruhsat</span>
              </button>
              <button
                type="button"
                data-testid="cp-action-body"
                disabled={fr.activeCheckpointCase.bodySearchDone}
                onClick={() => onCheckpointAction?.('body_search')}
                className="flex cursor-pointer flex-col items-center gap-1 rounded-lg border border-amber-400/35 bg-amber-900/40 px-2 py-2 text-[11px] font-bold text-amber-100 transition hover:bg-amber-800/55 disabled:cursor-default disabled:opacity-65"
              >
                <Search className="h-4 w-4 text-amber-300" />
                <span>Üst Arama</span>
              </button>
              <button
                type="button"
                data-testid="cp-action-car"
                disabled={fr.activeCheckpointCase.carSearchDone}
                onClick={() => onCheckpointAction?.('car_search')}
                className="flex cursor-pointer flex-col items-center gap-1 rounded-lg border border-indigo-400/35 bg-indigo-900/45 px-2 py-2 text-[11px] font-bold text-indigo-100 transition hover:bg-indigo-800/60 disabled:cursor-default disabled:opacity-65"
              >
                <Car className="h-4 w-4 text-indigo-300" />
                <span>Araç / Bagaj Ara</span>
              </button>
            </div>

            <div className="space-y-1.5 text-[11px]">
              {fr.activeCheckpointCase.licenseResult && (
                <div
                  className={`rounded-lg border px-2.5 py-1.5 ${
                    fr.activeCheckpointCase.licenseFlag === 'issue'
                      ? 'border-amber-400/45 bg-amber-950/60 text-amber-100'
                      : 'border-emerald-400/40 bg-emerald-950/55 text-emerald-100'
                  }`}
                >
                  <strong className="mr-1">GBT / Ehliyet:</strong>
                  {fr.activeCheckpointCase.licenseResult}
                </div>
              )}
              {fr.activeCheckpointCase.bodySearchResult && (
                <div
                  className={`rounded-lg border px-2.5 py-1.5 ${
                    fr.activeCheckpointCase.bodySearchFlag === 'issue'
                      ? 'border-rose-400/50 bg-rose-950/65 text-rose-100'
                      : 'border-emerald-400/40 bg-emerald-950/55 text-emerald-100'
                  }`}
                >
                  <strong className="mr-1">Üst Arama:</strong>
                  {fr.activeCheckpointCase.bodySearchResult}
                </div>
              )}
              {fr.activeCheckpointCase.carSearchResult && (
                <div
                  className={`rounded-lg border px-2.5 py-1.5 ${
                    fr.activeCheckpointCase.carSearchFlag === 'issue'
                      ? 'border-amber-400/45 bg-amber-950/60 text-amber-100'
                      : 'border-emerald-400/40 bg-emerald-950/55 text-emerald-100'
                  }`}
                >
                  <strong className="mr-1">Araç Arama:</strong>
                  {fr.activeCheckpointCase.carSearchResult}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2">
              <div className="text-[10px] font-semibold text-slate-300">
                Denetim: <span className="text-white">{fr.checkpointStats?.checkedCount ?? 0}</span> ·
                Ceza: <span className="text-rose-300">{fr.checkpointStats?.finedCount ?? 0}</span>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  data-testid="cp-resolve-pass"
                  onClick={() => onResolveCheckpoint?.('pass')}
                  className="cursor-pointer rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-black text-white hover:bg-emerald-500"
                >
                  Geçiş İzni
                </button>
                <button
                  type="button"
                  data-testid="cp-resolve-warning"
                  onClick={() => onResolveCheckpoint?.('warning')}
                  className="cursor-pointer rounded-lg bg-amber-500 px-2.5 py-1.5 text-[11px] font-black text-stone-950 hover:bg-amber-400"
                >
                  Uyarı
                </button>
                <button
                  type="button"
                  data-testid="cp-resolve-fine"
                  onClick={() => onResolveCheckpoint?.('fine')}
                  className="cursor-pointer rounded-lg bg-rose-600 px-2.5 py-1.5 text-[11px] font-black text-white hover:bg-rose-500"
                >
                  Ceza Yaz
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Corner-Docked Driving Controls */}
      {fr.drivingVehicle && (
        <div
          data-testid="driving-controls-hud"
          className="pointer-events-none mt-auto flex items-end justify-between gap-2 pt-2"
        >
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              data-testid="drive-left-btn"
              aria-label="Sola Dön"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture?.(e.pointerId);
                onDriveControl?.({ left: true });
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                onDriveControl?.({ left: false });
              }}
              onPointerCancel={() => onDriveControl?.({ left: false })}
              onPointerLeave={() => onDriveControl?.({ left: false })}
              className="flex h-13 w-13 cursor-pointer touch-none select-none items-center justify-center rounded-xl border border-amber-200/25 text-amber-50 shadow-lg transition-transform active:scale-95 active:border-amber-300 sm:h-14 sm:w-14"
              style={{ backgroundColor: 'rgba(14, 10, 7, 0.72)' }}
            >
              <ChevronLeft className="h-7 w-7" />
            </button>
            <button
              type="button"
              data-testid="drive-right-btn"
              aria-label="Sağa Dön"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture?.(e.pointerId);
                onDriveControl?.({ right: true });
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                onDriveControl?.({ right: false });
              }}
              onPointerCancel={() => onDriveControl?.({ right: false })}
              onPointerLeave={() => onDriveControl?.({ right: false })}
              className="flex h-13 w-13 cursor-pointer touch-none select-none items-center justify-center rounded-xl border border-amber-200/25 text-amber-50 shadow-lg transition-transform active:scale-95 active:border-amber-300 sm:h-14 sm:w-14"
              style={{ backgroundColor: 'rgba(14, 10, 7, 0.72)' }}
            >
              <ChevronRight className="h-7 w-7" />
            </button>
          </div>

          <div className="pointer-events-auto flex flex-col items-end gap-1.5">
            <div className="flex items-center gap-1.5">
              <div
                data-testid="driving-speedometer"
                className="flex h-9 items-center gap-2 rounded-lg border border-white/15 px-2.5 text-xs font-extrabold text-amber-50"
                style={{ backgroundColor: 'rgba(14, 10, 7, 0.72)' }}
              >
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-black ${
                    fr.drivingVehicle.isReversing
                      ? 'bg-rose-500/85 text-white'
                      : 'bg-emerald-500/85 text-stone-950'
                  }`}
                >
                  {fr.drivingVehicle.isReversing ? 'R · Geri' : 'D · İleri'}
                </span>
                <span className="tabular-nums text-amber-300">
                  {fr.drivingVehicle.speedKmh} km/s
                </span>
              </div>

              <button
                type="button"
                data-testid="exit-car-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  e.currentTarget.blur();
                  onExitCar?.();
                }}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-rose-600 px-2.5 text-xs font-black text-white shadow-lg transition-colors hover:bg-rose-500 active:scale-95"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Arabadan İn</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="drive-reverse-btn"
                aria-label="Geri Al"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                  onDriveControl?.({ back: true });
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  onDriveControl?.({ back: false });
                }}
                onPointerCancel={() => onDriveControl?.({ back: false })}
                onPointerLeave={() => onDriveControl?.({ back: false })}
                className="flex h-13 w-16 cursor-pointer touch-none select-none flex-col items-center justify-center rounded-xl border border-rose-300/35 text-rose-100 shadow-lg transition-transform active:scale-95 sm:h-14 sm:w-18"
                style={{ backgroundColor: 'rgba(127, 29, 29, 0.78)' }}
              >
                <ChevronDown className="h-5 w-5" />
                <span className="text-[10px] font-black tracking-wide">GERİ</span>
              </button>

              <button
                type="button"
                data-testid="drive-forward-btn"
                aria-label="İleri Gaz"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                  onDriveControl?.({ forward: true });
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  onDriveControl?.({ forward: false });
                }}
                onPointerCancel={() => onDriveControl?.({ forward: false })}
                onPointerLeave={() => onDriveControl?.({ forward: false })}
                className="flex h-13 w-18 cursor-pointer touch-none select-none flex-col items-center justify-center rounded-xl border border-emerald-300/40 text-stone-950 shadow-lg transition-transform active:scale-95 sm:h-14 sm:w-20"
                style={{ backgroundColor: 'rgba(52, 211, 153, 0.9)' }}
              >
                <ChevronUp className="h-5 w-5" />
                <span className="text-[10px] font-black tracking-wide">GAZ</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
