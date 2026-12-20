import React, { useRef, useState } from 'react';
import { Download, Moon, RotateCcw, Smartphone, Sun, Upload, X } from 'lucide-react';
import type { AppSettings, CurrencyCode } from '../types';
import { CURRENCY_SYMBOLS } from '../lib/format';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface SettingsSheetProps {
  open: boolean;
  settings: AppSettings;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onExportJSON: () => void;
  onExportCSV: () => void;
  onImportJSON: (raw: string) => boolean;
  onResetDemo: () => void;
  onClearAll: () => void;
}

const CURRENCIES: CurrencyCode[] = ['PHP', 'USD', 'EUR', 'JPY', 'GBP'];

export const SettingsSheet: React.FC<SettingsSheetProps> = ({
  open,
  settings,
  onClose,
  onUpdateSettings,
  onExportJSON,
  onExportCSV,
  onImportJSON,
  onResetDemo,
  onClearAll,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [importStatus, setImportStatus] = useState('');
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (!open) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = onImportJSON(String(reader.result ?? ''));
      setImportStatus(ok ? 'Backup restored successfully.' : 'Invalid backup file.');
      window.setTimeout(() => setImportStatus(''), 3000);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#170C1B]/45 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Settings and offline backup"
    >
      <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-[28px] bg-[#F8F4E9] p-5 shadow-2xl sm:rounded-[28px] dark:bg-[#26162B]">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#D7C2CC] sm:hidden dark:bg-[#4E3256]" />
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-[#2E1B32] dark:text-[#F8F4E9]">
            Settings & Backup
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-white text-[#68486B] transition hover:bg-[#EFE3E8] dark:bg-[#35213B] dark:text-[#DFC6D1] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {/* Theme */}
          <div className="rounded-2xl bg-white p-4 dark:bg-[#321F38] soft-card">
            <p className="text-sm font-semibold text-[#2E1B32] dark:text-[#F8F4E9]">Theme</p>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: 'light' })}
                className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
                  settings.theme === 'light'
                    ? 'bg-[#502D55] text-white'
                    : 'bg-[#F3E9EC] text-[#664668] dark:bg-[#442B4B] dark:text-[#D6BCC8]'
                }`}
              >
                <Sun className="h-4 w-4" />
                Pastel day
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: 'dark' })}
                className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
                  settings.theme === 'dark'
                    ? 'bg-[#502D55] text-white'
                    : 'bg-[#F3E9EC] text-[#664668] dark:bg-[#442B4B] dark:text-[#D6BCC8]'
                }`}
              >
                <Moon className="h-4 w-4" />
                Starlight
              </button>
            </div>
          </div>

          {/* Currency & Week start */}
          <div className="space-y-3 rounded-2xl bg-white p-4 dark:bg-[#321F38] soft-card">
            <div>
              <p className="text-sm font-semibold text-[#2E1B32] dark:text-[#F8F4E9]">Currency</p>
              <div className="mt-2 grid grid-cols-5 gap-1.5">
                {CURRENCIES.map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => onUpdateSettings({ currency: code })}
                    className={`min-h-[40px] rounded-xl text-xs font-semibold transition cursor-pointer ${
                      settings.currency === code
                        ? 'bg-[#F6DBC0] text-[#502D55] ring-1 ring-[#E2B592] dark:bg-[#43283B] dark:text-[#F6DBC0]'
                        : 'bg-[#F3E9EC] text-[#664668] dark:bg-[#442B4B] dark:text-[#D6BCC8]'
                    }`}
                  >
                    {CURRENCY_SYMBOLS[code]} {code}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-[#EBDFE4] pt-3 dark:border-[#482D4F]">
              <span className="text-sm font-medium text-[#4A2F4F] dark:text-[#EED8E1]">
                Week starts on
              </span>
              <select
                value={settings.weekStartsOn}
                onChange={(e) =>
                  onUpdateSettings({ weekStartsOn: Number(e.target.value) === 0 ? 0 : 1 })
                }
                className="min-h-[38px] rounded-xl bg-[#F3E9EC] px-3 text-sm font-semibold text-[#2E1B32] outline-none dark:bg-[#442B4B] dark:text-white"
              >
                <option value={1}>Monday</option>
                <option value={0}>Sunday</option>
              </select>
            </div>
          </div>

          {/* Install offline app */}
          {!isInstalled && (
            <div className="rounded-2xl bg-[#F6DBC0] p-4 dark:bg-[#382232]">
              <div className="flex items-start gap-2.5">
                <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-[#502D55] dark:text-[#F6DBC0]" />
                <div className="flex-1">
                  <p className="text-sm font-bold text-[#502D55] dark:text-[#F6DBC0]">
                    Install Starhop on your phone
                  </p>
                  <p className="mt-0.5 text-xs text-[#6C3E5F] dark:text-[#EBC9AC]">
                    Works completely offline and stores everything privately on your device.
                  </p>
                  {isInstallable ? (
                    <button
                      type="button"
                      onClick={install}
                      className="mt-3 min-h-[42px] rounded-xl bg-[#502D55] px-4 text-xs font-semibold text-white transition hover:bg-[#3D1F42] cursor-pointer"
                    >
                      Install App
                    </button>
                  ) : isIOS ? (
                    <button
                      type="button"
                      onClick={() => setShowIOSGuide((v) => !v)}
                      className="mt-3 min-h-[40px] rounded-xl bg-white/80 px-3 text-xs font-semibold text-[#502D55] cursor-pointer"
                    >
                      {showIOSGuide ? 'Hide iOS steps' : 'How to install on iPhone'}
                    </button>
                  ) : (
                    <p className="mt-2 text-xs font-medium text-[#502D55] dark:text-[#F6DBC0]">
                      Use your browser menu and choose &ldquo;Add to Home Screen&rdquo;.
                    </p>
                  )}
                  {showIOSGuide && (
                    <p className="mt-2 rounded-xl bg-white/75 p-2.5 text-xs text-[#502D55]">
                      Tap the <strong>Share</strong> button in Safari, then scroll down and tap{' '}
                      <strong>Add to Home Screen</strong>.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Local backups */}
          <div className="space-y-2.5 rounded-2xl bg-white p-4 dark:bg-[#321F38] soft-card">
            <p className="text-sm font-semibold text-[#2E1B32] dark:text-[#F8F4E9]">
              Offline data backup
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onExportJSON}
                className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#F3E9EC] px-3 text-xs font-semibold text-[#502D55] hover:bg-[#E6D5DD] dark:bg-[#442B4B] dark:text-[#F6DBC0] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Backup JSON
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#F3E9EC] px-3 text-xs font-semibold text-[#502D55] hover:bg-[#E6D5DD] dark:bg-[#442B4B] dark:text-[#F6DBC0] cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                Restore JSON
              </button>
            </div>
            <button
              type="button"
              onClick={onExportCSV}
              className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#F3E9EC] px-3 text-xs font-semibold text-[#502D55] hover:bg-[#E6D5DD] dark:bg-[#442B4B] dark:text-[#F6DBC0] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export transactions CSV
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handleFileChange}
            />
            {importStatus && (
              <p className="text-xs font-semibold text-[#502D55] dark:text-[#F6DBC0]">
                {importStatus}
              </p>
            )}
          </div>

          {/* Reset options */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                onResetDemo();
                onClose();
              }}
              className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-white px-3 text-xs font-semibold text-[#664668] hover:bg-[#EFE3E8] dark:bg-[#321F38] dark:text-[#DFC6D1] soft-card cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset demo data
            </button>
            <button
              type="button"
              onClick={() => {
                onClearAll();
                onClose();
              }}
              className="flex min-h-[42px] items-center justify-center rounded-xl bg-[#F3D9E1] px-3 text-xs font-semibold text-[#8B2F4B] hover:bg-[#ECD0D9] dark:bg-[#431E2D] dark:text-[#F2B6C7] cursor-pointer"
            >
              Start fresh (empty)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
