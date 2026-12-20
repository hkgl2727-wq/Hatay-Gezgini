import { Download, Film, Play, X } from 'lucide-react';
import { useState } from 'react';

interface TitleOverlayProps {
  onStart: () => void;
}

const TRAILER_URL = './media/hatay_izleyici_3dk.mp4';
const TRAILER_FILENAME = 'hatay_izleyici_3dk.mp4';
const TRAILER_CHAPTERS = [
  { label: 'Panorama', time: 0 },
  { label: 'Trafik', time: 11 },
  { label: 'Polis & GBT', time: 21 },
  { label: 'Uzun Çarşı', time: 31 },
  { label: 'Habib-i Neccar', time: 42 },
  { label: 'Cumhuriyet', time: 52 },
  { label: '6 Şubat Anıtı', time: 63 },
  { label: 'Konaklar', time: 72 },
  { label: 'BİM·ŞOK·A101', time: 81 },
  { label: 'Tramvay', time: 91 },
  { label: 'Asi Nehri', time: 100 },
  { label: 'Harbiye', time: 111 },
  { label: 'Park & Kaynak', time: 121 },
  { label: 'Hakan & Burak', time: 130 },
  { label: 'Furkan & Zeynep', time: 140 },
  { label: '1. Şahıs Yürüyüş', time: 152 },
  { label: '1. Şahıs Sürüş', time: 162 },
  { label: 'Gün Batımı', time: 171 },
];

export function TitleOverlay({ onStart }: TitleOverlayProps) {
  const [trailerOpen, setTrailerOpen] = useState(false);
  const [videoEl, setVideoEl] = useState<HTMLVideoElement | null>(null);
  const [dlStatus, setDlStatus] = useState<string | null>(null);

  const handleDownload = async () => {
    setDlStatus('İndirme hazırlanıyor...');
    try {
      const res = await fetch(TRAILER_URL);
      if (!res.ok) throw new Error('Dosya alınamadı');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = TRAILER_FILENAME;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setDlStatus(`Cihazına indirildi: ${TRAILER_FILENAME}`);
    } catch {
      setDlStatus('Otomatik indirme engellendi; "Doğrudan MP4" bağlantısına dokunabilirsin.');
    }
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-5 sm:p-8">
      {/* Top Right: 3-Minute Spectator Mode Gameplay Video Button */}
      <div className="pointer-events-auto flex justify-end">
        <button
          type="button"
          onClick={() => setTrailerOpen(true)}
          className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-amber-300/35 bg-stone-950/85 px-4 py-2 text-xs font-extrabold tracking-wide text-amber-100 shadow-lg transition hover:border-amber-300 hover:bg-stone-900"
        >
          <Film className="h-4 w-4 text-amber-400" />
          3 dk Video (MP4)
        </button>
      </div>

      {/* Bottom Center: Only Hakan + Direct Play Button */}
      <div className="pointer-events-auto mb-3 flex flex-col items-center gap-3 self-center sm:mb-5">
        <h1
          data-testid="stage-character-name"
          className="font-display text-center text-3xl font-black tracking-tight text-white drop-shadow-[0_4px_16px_rgba(0,0,0,0.88)] sm:text-4xl"
        >
          Hakan
        </h1>
        <button
          type="button"
          data-start="true"
          onClick={(e) => {
            e.currentTarget.blur();
            onStart();
          }}
          aria-label="Oyna"
          title="Oyna"
          className="flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-amber-500 text-stone-950 shadow-[0_10px_28px_rgba(245,158,11,0.45)] transition-transform hover:scale-105 hover:bg-amber-400 active:scale-95"
        >
          <Play className="ml-0.5 h-7 w-7 fill-stone-950" />
        </button>
      </div>

      {/* Inline Downloadable 3-Minute Spectator Tour Video Modal */}
      {trailerOpen && (
        <div
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-4"
          onClick={() => setTrailerOpen(false)}
        >
          <div
            className="max-h-[95vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-amber-300/30 bg-stone-950 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
              <div>
                <h2 className="font-display text-lg font-extrabold text-amber-50">
                  Hatay 3D · 3 Dakikalık İzleyici Modu Oynanış Videosu
                </h2>
                <p className="text-xs text-amber-200/70">
                  Trafik, Polis/GBT, tarihi dokular, marketler, tramvay, Asi Nehri, Harbiye, sesli sohbetler ve 1. şahıs
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-amber-500 px-4 py-2 text-xs font-extrabold text-stone-950 transition hover:bg-amber-400"
                >
                  <Download className="h-3.5 w-3.5" />
                  Cihaza İndir (MP4)
                </button>
                <a
                  href={TRAILER_URL}
                  download={TRAILER_FILENAME}
                  className="inline-flex items-center rounded-full border border-white/25 px-3.5 py-2 text-xs font-bold text-stone-100 transition hover:bg-white/10"
                >
                  Doğrudan MP4
                </a>
                <a
                  href="./fragman.html"
                  className="inline-flex items-center rounded-full border border-amber-300/35 px-3.5 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-500/15"
                >
                  Tam Ekran Sayfa
                </a>
                <button
                  type="button"
                  onClick={() => setTrailerOpen(false)}
                  aria-label="Kapat"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/20 text-stone-200 transition hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="aspect-video w-full bg-black">
              <video
                ref={setVideoEl}
                controls
                autoPlay
                playsInline
                preload="metadata"
                src={TRAILER_URL}
                className="h-full w-full"
              />
            </div>

            <div className="flex flex-col gap-2 border-t border-white/10 px-5 py-3">
              <div className="flex flex-wrap gap-1.5">
                {TRAILER_CHAPTERS.map((ch) => (
                  <button
                    key={ch.label}
                    type="button"
                    onClick={() => {
                      if (!videoEl) return;
                      videoEl.currentTime = ch.time;
                      videoEl.play().catch(() => {});
                    }}
                    className="cursor-pointer rounded-md border border-blue-400/30 bg-blue-950/60 px-2 py-1 text-[11px] font-bold text-blue-100 transition hover:bg-blue-900/70"
                  >
                    {ch.label}
                  </button>
                ))}
              </div>
              {dlStatus && <span className="text-xs text-amber-200/85">{dlStatus}</span>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
