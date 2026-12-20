import {
  Award,
  Camera,
  Play,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ACHIEVEMENT_DEFINITIONS } from '../game/rules';
import { FREE_ROAM_LANDMARKS } from '../game/types';

interface MenuModalProps {
  unlockedAchievementsCount: number;
  discoveredLandmarksCount: number;
  photosCount: number;
  isMuted: boolean;
  onOpenAchievements: () => void;
  onOpenPhotoAlbum: () => void;
  onToggleMute: () => void;
  onStart: () => void;
  onClose: () => void;
}

export function MenuModal({
  unlockedAchievementsCount,
  discoveredLandmarksCount,
  photosCount,
  isMuted,
  onOpenAchievements,
  onOpenPhotoAlbum,
  onToggleMute,
  onStart,
  onClose,
}: MenuModalProps) {
  return (
    <div
      data-testid="menu-modal"
      className="fixed inset-0 z-30 flex items-end justify-center p-4 sm:items-center"
      style={{ backgroundColor: 'rgba(10, 7, 5, 0.56)' }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="menu-modal-title"
    >
      <div
        className="w-full max-w-md rounded-3xl border border-amber-200/15 p-5 shadow-[0_24px_70px_rgba(0,0,0,0.72)] sm:p-6"
        style={{
          background:
            'linear-gradient(165deg, rgba(36, 25, 18, 0.92) 0%, rgba(19, 13, 10, 0.94) 100%)',
          boxShadow:
            'inset 0 1px 0 rgba(255, 240, 220, 0.12), 0 24px 64px rgba(0, 0, 0, 0.72)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2
              id="menu-modal-title"
              className="font-display text-2xl font-black tracking-tight text-amber-50"
            >
              Menü
            </h2>
            <p className="text-xs font-medium text-amber-200/70">
              Hatay Açık Dünya 3D · Antakya
            </p>
          </div>

          <button
            type="button"
            data-testid="close-menu-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onClose();
            }}
            aria-label="Menüyü Kapat"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-2xl border border-white/10 text-amber-100/85 transition-colors hover:border-amber-300/40 hover:text-white"
            style={{ backgroundColor: 'rgba(255, 255, 255, 0.06)' }}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Photo Album Card */}
        <div
          className="mt-5 rounded-2xl border border-white/10 p-3.5"
          style={{ backgroundColor: 'rgba(255, 255, 255, 0.04)' }}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="font-display text-sm font-black text-emerald-300">
                Antakya Fotoğraf Albümü
              </div>
              <div className="mt-0.5 text-[11px] leading-snug text-amber-100/80">
                Şehirde dolaş, araç sür, 4 mevsimi yaşa ve tarihi mekanların fotoğrafını çek.
              </div>
            </div>
            <button
              type="button"
              data-testid="menu-open-album-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenPhotoAlbum();
              }}
              className="font-display flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/20 px-3 py-2 text-xs font-black whitespace-nowrap text-sky-200 transition-colors hover:bg-sky-500/35 hover:text-white"
            >
              <Camera className="h-4 w-4 text-sky-300" />
              <span>
                Albüm ({discoveredLandmarksCount}/{FREE_ROAM_LANDMARKS.length} · {photosCount})
              </span>
            </button>
          </div>
        </div>

        {/* Achievements & Sound */}
        <div className="mt-3 flex items-center gap-2.5">
          <button
            type="button"
            data-testid="menu-achievements-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenAchievements();
            }}
            className="flex min-h-12 flex-1 cursor-pointer items-center justify-between rounded-2xl border border-emerald-300/30 px-3.5 py-2.5 text-left transition-colors hover:border-emerald-300/60"
            style={{ backgroundColor: 'rgba(255, 255, 255, 0.06)' }}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
                <Award className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="font-display text-sm font-black text-amber-50">
                  Başarı Tablosu
                </div>
                <div className="truncate text-[11px] text-emerald-200/80">
                  {unlockedAchievementsCount}/{ACHIEVEMENT_DEFINITIONS.length} Tamamlandı
                </div>
              </div>
            </div>
            <span className="ml-2 shrink-0 text-xs font-bold text-emerald-300">Aç</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={isMuted ? 'Sesi Aç' : 'Sesi Kapat'}
            className="flex min-h-12 cursor-pointer items-center gap-1.5 rounded-2xl border border-white/10 px-3.5 py-2 text-xs font-bold whitespace-nowrap text-amber-100 transition-colors hover:border-amber-300/40 hover:text-white"
            style={{ backgroundColor: 'rgba(255, 255, 255, 0.06)' }}
          >
            {isMuted ? (
              <>
                <VolumeX className="h-4 w-4 text-rose-400" />
                <span>Sessiz</span>
              </>
            ) : (
              <>
                <Volume2 className="h-4 w-4 text-amber-300" />
                <span>Ses Açık</span>
              </>
            )}
          </button>
        </div>

        {/* Direct Play CTA */}
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onStart();
          }}
          className="font-display mt-4 flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-amber-500 px-5 py-3 text-base font-black tracking-wide text-stone-950 shadow-lg transition-transform hover:bg-amber-400 active:scale-[0.99]"
        >
          <Play className="h-5 w-5 fill-stone-950" />
          <span>OYNA</span>
        </button>
      </div>
    </div>
  );
}
