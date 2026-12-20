import { Home, Play, RotateCcw } from 'lucide-react';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onReturnToTitle: () => void;
}

export function PauseModal({
  onResume,
  onRestart,
  onReturnToTitle,
}: PauseModalProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(15, 10, 6, 0.72)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-amber-300/35 p-6 shadow-2xl"
        style={{ backgroundColor: '#1f1610' }}
      >
        <h2
          id="pause-title"
          className="font-display text-center text-2xl font-extrabold text-white"
        >
          Oyun Duraklatıldı
        </h2>
        <p className="mt-1 text-center text-xs font-medium text-amber-200/75">
          Devam etmek için hazır olduğunda oyuna dön.
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onResume();
            }}
            className="font-display flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-amber-500 px-5 py-3 text-base font-black text-stone-950 transition-colors hover:bg-amber-400"
          >
            <Play className="h-5 w-5 fill-stone-950" />
            Devam Et
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            className="font-display flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-amber-300/30 bg-stone-800 px-5 py-3 text-base font-bold text-white transition-colors hover:bg-stone-700"
          >
            <RotateCcw className="h-4 w-4" />
            Baştan Başla
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onReturnToTitle();
            }}
            className="font-display flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-white/15 bg-stone-900 px-5 py-3 text-sm font-bold text-amber-100 transition-colors hover:bg-stone-800"
          >
            <Home className="h-4 w-4" />
            Ana Menü
          </button>
        </div>
      </div>
    </div>
  );
}
