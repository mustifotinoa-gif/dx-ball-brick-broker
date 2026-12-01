import { useEffect, useState } from 'react';
import { Download, PlusSquare, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

const DISMISS_KEY = 'dxball_pwa_prompt_dismissed_v1';

interface PWAInstallControlsProps {
  introActive: boolean;
}

/**
 * Compact header install button (Android / Desktop one-tap install, iOS opens guide).
 * Automatically hides when running in installed standalone PWA mode.
 */
export function PWAInstallHeaderButton({ onOpenIOSGuide }: { onOpenIOSGuide: () => void }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          void install();
        }}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap shrink-0"
        title="Oyunu cihazına uygulama olarak yükle"
      >
        <Download className="w-3.5 h-3.5" />
        <span>Yükle</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <button
        type="button"
        onClick={onOpenIOSGuide}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/18 text-amber-300 text-xs font-bold transition-colors whitespace-nowrap shrink-0"
        title="iPhone Ana Ekrana Ekleme Talimatı"
      >
        <Smartphone className="w-3.5 h-3.5" />
        <span>iPhone Kur</span>
      </button>
    );
  }

  return null;
}

/**
 * Automatic mobile install experience:
 * - On Android/Chromium when published & installable: automatically shows a one-tap install card after intro.
 * - On iPhone/iPad Safari: automatically shows step-by-step Turkish "Ana Ekrana Ekle" instructions after intro.
 */
export function PWAInstallOverlay({
  introActive,
  forceIOSGuide,
  onCloseIOSGuide,
}: PWAInstallControlsProps & {
  forceIOSGuide: boolean;
  onCloseIOSGuide: () => void;
}) {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [autoShownIOS, setAutoShownIOS] = useState(false);

  // Automatically surface iOS Safari instructions once intro finishes
  useEffect(() => {
    if (!introActive && isIOS && !isInstalled && !dismissed) {
      const id = window.setTimeout(() => setAutoShownIOS(true), 450);
      return () => window.clearTimeout(id);
    }
  }, [introActive, isIOS, isInstalled, dismissed]);

  const handleDismiss = () => {
    setDismissed(true);
    setAutoShownIOS(false);
    onCloseIOSGuide();
    try {
      sessionStorage.setItem(DISMISS_KEY, 'true');
    } catch {
      // ignore
    }
  };

  if (isInstalled || introActive) return null;

  const showIOSModal = forceIOSGuide || autoShownIOS;

  return (
    <>
      {/* Android / Chromium Auto-Prompt Banner (appears automatically when installable) */}
      {isInstallable && !dismissed && (
        <div className="fixed bottom-14 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-md rounded-xl bg-[#151923]/96 border border-emerald-400/45 p-4 shadow-[0_20px_60px_rgba(0,0,0,0.75)] backdrop-blur-md">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center shrink-0">
                <Download className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <div className="text-sm font-bold text-white">
                  {isAndroid ? 'Android Uygulamasını Yükle' : 'DX-Ball Uygulamasını Yükle'}
                </div>
                <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                  Tek dokunuşla ana ekranına kur, tam ekran ve internetsiz oyna.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleDismiss}
              className="p-1 rounded text-slate-400 hover:text-white transition-colors"
              aria-label="Kapat"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-3.5 flex items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                const accepted = await install();
                if (accepted) handleDismiss();
              }}
              className="flex-1 py-2 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors"
            >
              Hemen Yükle
            </button>
            <button
              type="button"
              onClick={handleDismiss}
              className="py-2 px-3 rounded-lg bg-white/8 hover:bg-white/14 text-slate-300 font-semibold text-xs transition-colors"
            >
              Sonra
            </button>
          </div>
        </div>
      )}

      {/* iPhone / iPad Automatic Installation Guide Modal */}
      {showIOSModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="iPhone Yükleme Talimatı"
        >
          <div className="w-full max-w-sm rounded-2xl bg-[#151923] border border-amber-400/40 p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-amber-400">iPhone / iPad Kurulum Rehberi</div>
                <h3 className="font-display text-lg font-extrabold text-white mt-0.5">
                  Ana Ekrana Uygulama Olarak Ekle
                </h3>
              </div>
              <button
                type="button"
                onClick={handleDismiss}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                aria-label="Kapat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300 mt-2 leading-relaxed">
              iPhone&apos;da otomatik uygulama kurulumu için Safari üzerinden şu 3 kısa adımı izle:
            </p>

            <ol className="mt-4 space-y-3 text-xs text-slate-200">
              <li className="flex items-start gap-3 rounded-lg bg-black/30 border border-white/10 p-3">
                <span className="w-6 h-6 rounded-md bg-amber-500/20 text-amber-300 font-mono-num font-bold flex items-center justify-center shrink-0">
                  1
                </span>
                <div className="leading-relaxed">
                  Safari alt çubuğundaki{' '}
                  <span className="inline-flex items-center gap-1 font-bold text-white align-middle">
                    <Share className="w-3.5 h-3.5 text-sky-400" />
                    Paylaş
                  </span>{' '}
                  düğmesine dokun.
                </div>
              </li>

              <li className="flex items-start gap-3 rounded-lg bg-black/30 border border-white/10 p-3">
                <span className="w-6 h-6 rounded-md bg-amber-500/20 text-amber-300 font-mono-num font-bold flex items-center justify-center shrink-0">
                  2
                </span>
                <div className="leading-relaxed">
                  Menüde aşağı kaydır ve{' '}
                  <span className="inline-flex items-center gap-1 font-bold text-white align-middle">
                    <PlusSquare className="w-3.5 h-3.5 text-amber-300" />
                    Ana Ekrana Ekle
                  </span>{' '}
                  seçeneğine dokun.
                </div>
              </li>

              <li className="flex items-start gap-3 rounded-lg bg-black/30 border border-white/10 p-3">
                <span className="w-6 h-6 rounded-md bg-amber-500/20 text-amber-300 font-mono-num font-bold flex items-center justify-center shrink-0">
                  3
                </span>
                <div className="leading-relaxed">
                  Sağ üstten <strong className="text-white">Ekle</strong> butonuna bas. Oyun tam ekran ve çevrimdışı oynanabilir şekilde ana ekranına kurulur.
                </div>
              </li>
            </ol>

            <button
              type="button"
              onClick={handleDismiss}
              className="mt-5 w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors"
            >
              Anladım, Oyuna Geç
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-13 left-4 z-40 inline-flex items-center gap-2 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 shadow-lg">
      <WifiOff className="w-3.5 h-3.5" />
      <span>Çevrimdışı Mod — Önbellekten çalışıyor</span>
    </div>
  );
}
