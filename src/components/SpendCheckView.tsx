import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Calculator,
  Camera,
  CameraOff,
  Check,
  CheckCircle2,
  Delete,
  ImagePlus,
  Minus,
  Plus,
  ScanBarcode,
  ShieldAlert,
  ShoppingBasket,
  Trash2,
} from 'lucide-react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import type {
  CheckListItem,
  ExpenseCategory,
  PriceBookItem,
  StarhopState,
} from '../types';
import { CURRENCY_SYMBOLS, formatMoney, makeId } from '../lib/format';
import {
  evaluateCalculatorExpression,
  evaluateSpend,
  getBudgetContext,
  parseScanPayload,
} from '../lib/spendCheck';
import { CosmicBunny } from './CosmicBunny';

interface SpendCheckViewProps {
  state: StarhopState;
  initialMode?: 'calc' | 'scan';
  onLogExpense: (amount: number, category: ExpenseCategory, note: string) => void;
  onLogCheckedItems: (items: CheckListItem[]) => void;
  onUpsertCheckItem: (item: Omit<CheckListItem, 'id'> & { id?: string }) => void;
  onUpdateCheckQty: (id: string, delta: number) => void;
  onToggleCheckSelected: (id: string) => void;
  onRemoveCheckItem: (id: string) => void;
  onClearCheckList: () => void;
  onSavePriceBook: (entry: Omit<PriceBookItem, 'updatedAt'>) => void;
  onDeletePriceBook: (code: string) => void;
}

const CATEGORIES: ExpenseCategory[] = ['Food', 'Transport', 'School', 'Fun', 'Other'];
const SCANNER_ELEMENT_ID = 'starhop-qr-reader';
const FILE_SCANNER_ELEMENT_ID = 'starhop-qr-file-reader';
const SUPPORTED_FORMATS = [
  Html5QrcodeSupportedFormats.QR_CODE,
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.UPC_A,
  Html5QrcodeSupportedFormats.UPC_E,
  Html5QrcodeSupportedFormats.CODE_128,
];

export const SpendCheckView: React.FC<SpendCheckViewProps> = ({
  state,
  initialMode = 'calc',
  onLogExpense,
  onLogCheckedItems,
  onUpsertCheckItem,
  onUpdateCheckQty,
  onToggleCheckSelected,
  onRemoveCheckItem,
  onClearCheckList,
  onSavePriceBook,
  onDeletePriceBook,
}) => {
  const { settings, checkList, priceBook, bunny } = state;
  const currency = settings.currency;
  const symbol = CURRENCY_SYMBOLS[currency] ?? '₱';

  const [mode, setMode] = useState<'calc' | 'scan'>(initialMode);
  const [expression, setExpression] = useState('');
  const [calcCategory, setCalcCategory] = useState<ExpenseCategory>('Food');
  const [calcNote, setCalcNote] = useState('');

  // Scanner state
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [scanning, setScanning] = useState(false);
  const [readingPhoto, setReadingPhoto] = useState(false);
  const [scanError, setScanError] = useState('');
  const [lastScannedBanner, setLastScannedBanner] = useState('');

  // Add / encode item form (triggered by scan or manual add)
  const [showItemForm, setShowItemForm] = useState(false);
  const [itemCode, setItemCode] = useState('');
  const [itemName, setItemName] = useState('');
  const [itemPrice, setItemPrice] = useState('');
  const [itemCategory, setItemCategory] = useState<ExpenseCategory>('Food');
  const [saveToBook, setSaveToBook] = useState(true);

  const budget = useMemo(() => getBudgetContext(state), [state]);
  const calcValue = useMemo(() => evaluateCalculatorExpression(expression), [expression]);
  const calcVerdict = useMemo(
    () => evaluateSpend(calcValue, budget, currency),
    [calcValue, budget, currency]
  );

  const checkedItems = useMemo(() => checkList.filter((i) => i.selected), [checkList]);
  const listTotal = useMemo(
    () => checkedItems.reduce((acc, i) => acc + i.price * i.qty, 0),
    [checkedItems]
  );
  const listVerdict = useMemo(
    () => evaluateSpend(listTotal, budget, currency),
    [listTotal, budget, currency]
  );

  // Stop scanner cleanly on unmount or tab switch
  const stopScanner = async () => {
    const inst = scannerRef.current;
    if (!inst) {
      setScanning(false);
      return;
    }
    try {
      if (inst.isScanning) {
        await inst.stop();
      }
      inst.clear();
    } catch {
      // ignore stop errors
    } finally {
      scannerRef.current = null;
      setScanning(false);
    }
  };

  useEffect(() => {
    return () => {
      void stopScanner();
    };
  }, []);

  useEffect(() => {
    if (mode !== 'scan') {
      void stopScanner();
    }
  }, [mode]);

  const handleDecodedCode = (decodedText: string) => {
    const parsed = parseScanPayload(decodedText);
    if (!parsed.code) return;

    const savedProduct = priceBook.find((p) => p.code === parsed.code);
    if (savedProduct) {
      onUpsertCheckItem({
        code: savedProduct.code,
        name: savedProduct.name,
        price: savedProduct.price,
        qty: 1,
        category: savedProduct.category,
        selected: true,
      });
      setLastScannedBanner(
        `Added ${savedProduct.name} (${formatMoney(savedProduct.price, currency)}) from saved prices`
      );
      window.setTimeout(() => setLastScannedBanner(''), 3500);
      return;
    }

    if (parsed.price && parsed.price > 0) {
      const label = parsed.name || `Item (${parsed.code.slice(0, 12)})`;
      onUpsertCheckItem({
        code: parsed.code,
        name: label,
        price: parsed.price,
        qty: 1,
        category: itemCategory,
        selected: true,
      });
      setLastScannedBanner(`Added ${label} (${formatMoney(parsed.price, currency)})`);
      window.setTimeout(() => setLastScannedBanner(''), 3500);
      return;
    }

    // Barcode has no embedded price & isn't in price book yet — ask user once to encode it!
    void stopScanner();
    setItemCode(parsed.code);
    setItemName(parsed.name || '');
    setItemPrice('');
    setSaveToBook(true);
    setShowItemForm(true);
    setLastScannedBanner(`Scanned code ${parsed.code}. Enter its price once to remember it offline.`);
  };

  const startScanner = async () => {
    setScanError('');
    setLastScannedBanner('');
    try {
      const instance = new Html5Qrcode(SCANNER_ELEMENT_ID, {
        formatsToSupport: SUPPORTED_FORMATS,
        verbose: false,
      });
      scannerRef.current = instance;
      await instance.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 230, height: 150 } },
        (decodedText) => {
          handleDecodedCode(decodedText);
        },
        () => {
          // frame read errors are expected while scanning
        }
      );
      setScanning(true);
    } catch {
      scannerRef.current = null;
      setScanning(false);
      setScanError(
        'Camera access was unavailable. You can still pick a barcode photo from your album or add items manually below.'
      );
    }
  };

  const handleImageScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setScanError('');
    setLastScannedBanner('');
    setReadingPhoto(true);

    // Stop active live camera first so file decoding never conflicts
    if (scanning) {
      await stopScanner();
    }

    try {
      // Try native BarcodeDetector first when available (very fast on Android/modern mobile)
      if ('BarcodeDetector' in window) {
        try {
          const DetectorCtor = (
            window as unknown as {
              BarcodeDetector: new (opts?: { formats?: string[] }) => {
                detect: (src: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
              };
            }
          ).BarcodeDetector;
          const detector = new DetectorCtor({
            formats: ['qr_code', 'ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'],
          });
          const bitmap = await createImageBitmap(file);
          const results = await detector.detect(bitmap);
          bitmap.close?.();
          const hit = results.find((r) => r.rawValue)?.rawValue;
          if (hit) {
            handleDecodedCode(hit);
            return;
          }
        } catch {
          // fall through to html5-qrcode decoder
        }
      }

      // Dedicated hidden container so it never clashes with the camera viewport
      const instance = new Html5Qrcode(FILE_SCANNER_ELEMENT_ID, {
        formatsToSupport: SUPPORTED_FORMATS,
        verbose: false,
      });
      try {
        const decoded = await instance.scanFile(file, false);
        handleDecodedCode(decoded);
      } finally {
        try {
          instance.clear();
        } catch {
          // ignore cleanup error
        }
      }
    } catch {
      setScanError(
        'Could not read a QR or barcode from that photo. Try cropping closer to the code with good lighting.'
      );
    } finally {
      setReadingPhoto(false);
    }
  };

  // Calculator keypad actions
  const pressCalcKey = (key: string) => {
    if (key === 'C') {
      setExpression('');
      return;
    }
    if (key === 'DEL') {
      setExpression((prev) => prev.slice(0, -1));
      return;
    }
    if (key === '=') {
      if (!expression) return;
      const res = evaluateCalculatorExpression(expression);
      setExpression(res > 0 ? String(res) : '');
      return;
    }
    const isOp = ['+', '−', '×', '÷'].includes(key);
    setExpression((prev) => {
      if (isOp) {
        if (!prev) return '';
        if (['+', '−', '×', '÷'].includes(prev.slice(-1))) {
          return prev.slice(0, -1) + key;
        }
        return prev + key;
      }
      if (key === '.') {
        const parts = prev.split(/[+−×÷]/);
        if (parts[parts.length - 1].includes('.')) return prev;
        return prev === '' || /[+−×÷]$/.test(prev) ? prev + '0.' : prev + '.';
      }
      return prev.length >= 28 ? prev : prev + key;
    });
  };

  const handleSaveItemForm = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(itemPrice);
    if (!itemName.trim() || Number.isNaN(numeric) || numeric <= 0) return;
    const rounded = Math.round(numeric * 100) / 100;
    const cleanCode = itemCode.trim() || undefined;

    if (cleanCode && saveToBook) {
      onSavePriceBook({
        code: cleanCode,
        name: itemName.trim(),
        price: rounded,
        category: itemCategory,
      });
    }

    onUpsertCheckItem({
      code: cleanCode,
      name: itemName.trim(),
      price: rounded,
      qty: 1,
      category: itemCategory,
      selected: true,
    });

    setItemCode('');
    setItemName('');
    setItemPrice('');
    setShowItemForm(false);
    setLastScannedBanner(`Added ${itemName.trim()} (${formatMoney(rounded, currency)}) to your list`);
    window.setTimeout(() => setLastScannedBanner(''), 3000);
  };

  const handleAddCalcToList = () => {
    if (calcValue <= 0) return;
    onUpsertCheckItem({
      id: makeId('chk'),
      name: calcNote.trim() || `${calcCategory} item`,
      price: calcValue,
      qty: 1,
      category: calcCategory,
      selected: true,
    });
    setExpression('');
    setCalcNote('');
    setMode('scan');
  };

  const verdictStyle = (level: 'safe' | 'stretch' | 'over') => {
    if (level === 'safe') {
      return 'bg-[#F6DBC0] text-[#502D55] dark:bg-[#382232] dark:text-[#F6DBC0]';
    }
    if (level === 'stretch') {
      return 'bg-[#F4E4CE] text-[#6D411E] dark:bg-[#3C291C] dark:text-[#F6DBC0]';
    }
    return 'bg-[#F3D4DD] text-[#842642] dark:bg-[#461E2E] dark:text-[#F2B6C7]';
  };

  const renderVerdictIcon = (level: 'safe' | 'stretch' | 'over') => {
    if (level === 'safe') return <CheckCircle2 className="h-5 w-5 shrink-0" />;
    if (level === 'stretch') return <AlertCircle className="h-5 w-5 shrink-0" />;
    return <ShieldAlert className="h-5 w-5 shrink-0" />;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-[#725170] dark:text-[#CDB1BE] tabular-nums">
            Safe today: {formatMoney(budget.safeToday, currency)} · Week left:{' '}
            {formatMoney(budget.remainingWeek, currency)}
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-[#2E1B32] dark:text-[#F8F4E9]">
            Spend check
          </h1>
        </div>
      </div>

      {/* Mode Switch */}
      <div className="grid max-w-md grid-cols-2 gap-1 rounded-2xl bg-[#ECDFE5] p-1 dark:bg-[#34203A]">
        <button
          type="button"
          onClick={() => setMode('calc')}
          className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold transition cursor-pointer whitespace-nowrap ${
            mode === 'calc'
              ? 'bg-[#502D55] text-white shadow-sm'
              : 'text-[#664668] hover:text-[#2E1B32] dark:text-[#C9ACB9] dark:hover:text-white'
          }`}
        >
          <Calculator className="h-4 w-4" />
          Calculator
        </button>
        <button
          type="button"
          onClick={() => setMode('scan')}
          className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold transition cursor-pointer whitespace-nowrap ${
            mode === 'scan'
              ? 'bg-[#502D55] text-white shadow-sm'
              : 'text-[#664668] hover:text-[#2E1B32] dark:text-[#C9ACB9] dark:hover:text-white'
          }`}
        >
          <ScanBarcode className="h-4 w-4" />
          Scan & List{checkList.length > 0 ? ` (${checkList.length})` : ''}
        </button>
      </div>

      {/* ---------------- CALCULATOR MODE ---------------- */}
      {mode === 'calc' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left: Calculator */}
          <section className="space-y-4 rounded-[26px] bg-white p-5 dark:bg-[#2B1B30] soft-card lg:col-span-7">
            <div className="rounded-2xl bg-[#F3E9EC] px-4 py-4 text-right dark:bg-[#35213B]">
              <p className="min-h-[22px] truncate text-sm font-medium text-[#856282] tabular-nums dark:text-[#C4A6B7]">
                {expression || 'Type an amount to check'}
              </p>
              <p className="mt-1 font-display text-4xl font-bold tracking-tight text-[#2E1B32] tabular-nums sm:text-5xl dark:text-[#F8F4E9]">
                {formatMoney(calcValue, currency)}
              </p>
            </div>

            {/* Keypad */}
            <div className="grid grid-cols-4 gap-2.5">
              {['C', '÷', '×', 'DEL', '7', '8', '9', '−', '4', '5', '6', '+', '1', '2', '3', '='].map(
                (key) => {
                  const isOp = ['÷', '×', '−', '+'].includes(key);
                  const isClear = key === 'C' || key === 'DEL';
                  const isEquals = key === '=';
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => pressCalcKey(key)}
                      aria-label={key === 'DEL' ? 'Delete' : key}
                      className={`flex min-h-[54px] items-center justify-center rounded-2xl text-lg font-bold transition active:scale-95 cursor-pointer ${
                        isEquals
                          ? 'bg-[#502D55] text-white hover:bg-[#3F2243]'
                          : isOp
                          ? 'bg-[#EFE3E8] text-[#502D55] hover:bg-[#E3D2DA] dark:bg-[#3F2745] dark:text-[#F6DBC0]'
                          : isClear
                          ? 'bg-[#F3D9E1] text-[#8B2F4B] hover:bg-[#ECD0D9] dark:bg-[#431E2D] dark:text-[#F2B6C7]'
                          : 'bg-[#F8F4E9] text-[#2E1B32] hover:bg-[#ECDFE5] dark:bg-[#36223C] dark:text-[#F8F4E9]'
                      }`}
                    >
                      {key === 'DEL' ? <Delete className="h-5 w-5" /> : key}
                    </button>
                  );
                }
              )}
              <button
                type="button"
                onClick={() => pressCalcKey('0')}
                className="col-span-2 flex min-h-[54px] items-center justify-center rounded-2xl bg-[#F8F4E9] text-lg font-bold text-[#2E1B32] transition hover:bg-[#ECDFE5] active:scale-95 dark:bg-[#36223C] dark:text-[#F8F4E9] cursor-pointer"
              >
                0
              </button>
              <button
                type="button"
                onClick={() => pressCalcKey('00')}
                className="flex min-h-[54px] items-center justify-center rounded-2xl bg-[#F8F4E9] text-lg font-bold text-[#2E1B32] transition hover:bg-[#ECDFE5] active:scale-95 dark:bg-[#36223C] dark:text-[#F8F4E9] cursor-pointer"
              >
                00
              </button>
              <button
                type="button"
                onClick={() => pressCalcKey('.')}
                className="flex min-h-[54px] items-center justify-center rounded-2xl bg-[#F8F4E9] text-lg font-bold text-[#2E1B32] transition hover:bg-[#ECDFE5] active:scale-95 dark:bg-[#36223C] dark:text-[#F8F4E9] cursor-pointer"
              >
                .
              </button>
            </div>
          </section>

          {/* Right: Live Spend Verdict + quick actions */}
          <div className="space-y-4 lg:col-span-5">
            <section
              className={`rounded-[26px] p-5 transition soft-card ${
                calcValue > 0
                  ? verdictStyle(calcVerdict.level)
                  : 'bg-[#F6DBC0] text-[#502D55] dark:bg-[#382232] dark:text-[#F6DBC0]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 font-bold">
                    {renderVerdictIcon(calcValue > 0 ? calcVerdict.level : 'safe')}
                    <span className="text-lg">
                      {calcValue > 0 ? calcVerdict.title : 'Check before you buy'}
                    </span>
                  </div>
                  <p className="text-sm opacity-90">
                    {calcValue > 0
                      ? calcVerdict.subtitle
                      : `Enter an item price or add items together (like 85 + 45) to see if it fits your ${formatMoney(budget.safeToday, currency)} safe budget today.`}
                  </p>
                </div>
                <CosmicBunny
                  className="h-20 w-20 shrink-0"
                  hat={bunny.hat}
                  charm={bunny.charm}
                  seat={bunny.seat}
                  interactive
                  mood={
                    calcValue === 0
                      ? 'happy'
                      : calcVerdict.level === 'safe'
                      ? 'cheer'
                      : calcVerdict.level === 'stretch'
                      ? 'happy'
                      : 'sleepy'
                  }
                />
              </div>

              {calcValue > 0 && (
                <p className="mt-3 border-t border-current/15 pt-3 text-xs font-semibold tabular-nums">
                  {calcVerdict.detail}
                </p>
              )}
            </section>

            {/* Optional log/add controls */}
            <section className="space-y-3 rounded-[24px] bg-white p-5 dark:bg-[#2B1B30] soft-card">
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCalcCategory(cat)}
                    className={`min-h-[38px] rounded-xl px-3 text-xs font-semibold transition cursor-pointer ${
                      calcCategory === cat
                        ? 'bg-[#F6DBC0] text-[#502D55] ring-1 ring-[#E2B592] dark:bg-[#43283B] dark:text-[#F6DBC0]'
                        : 'bg-[#F3E9EC] text-[#664668] dark:bg-[#3A2440] dark:text-[#D6BCC8]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={calcNote}
                onChange={(e) => setCalcNote(e.target.value)}
                placeholder="Item name (optional)"
                className="min-h-[44px] w-full rounded-xl bg-[#F3E9EC] px-3.5 text-sm text-[#2E1B32] placeholder-[#977794] outline-none focus:ring-2 focus:ring-[#502D55] dark:bg-[#3A2440] dark:text-white"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={calcValue <= 0}
                  onClick={handleAddCalcToList}
                  className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl bg-[#EFE3E8] px-3 text-sm font-semibold text-[#502D55] transition hover:bg-[#E3D2DA] disabled:opacity-50 dark:bg-[#3F2745] dark:text-[#F6DBC0] cursor-pointer whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" />
                  Add to list
                </button>
                <button
                  type="button"
                  disabled={calcValue <= 0}
                  onClick={() => {
                    onLogExpense(calcValue, calcCategory, calcNote.trim() || `${calcCategory} check`);
                    setExpression('');
                    setCalcNote('');
                  }}
                  className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl bg-[#502D55] px-3 text-sm font-semibold text-white transition hover:bg-[#3F2243] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <Check className="h-4 w-4" />
                  Log expense
                </button>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* ---------------- SCAN & SHOPPING CHECK LIST MODE ---------------- */}
      {mode === 'scan' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left: Live scanner + Encode product form */}
          <div className="space-y-4 lg:col-span-5">
            <section className="rounded-[26px] bg-white p-5 dark:bg-[#2B1B30] soft-card">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-[#2E1B32] dark:text-[#F8F4E9]">
                    QR & Barcode scanner
                  </h2>
                  <p className="mt-0.5 text-xs text-[#725170] dark:text-[#CDB1BE]">
                    Reads QR prices or remembers store barcodes offline on your device.
                  </p>
                </div>
              </div>

              <div
                id={SCANNER_ELEMENT_ID}
                className={`mt-3 overflow-hidden rounded-2xl bg-[#F3E9EC] dark:bg-[#35213B] ${
                  scanning ? 'min-h-[220px]' : 'h-0'
                }`}
              />

              <div id={FILE_SCANNER_ELEMENT_ID} className="hidden" aria-hidden="true" />

              {scanError && (
                <p className="mt-3 rounded-xl bg-[#F3D9E1] p-3 text-xs font-medium text-[#8B2F4B] dark:bg-[#431E2D] dark:text-[#F2B6C7]">
                  {scanError}
                </p>
              )}

              {lastScannedBanner && (
                <p className="animate-gentle-pop mt-3 rounded-xl bg-[#F6DBC0] p-3 text-xs font-semibold text-[#502D55] dark:bg-[#43283B] dark:text-[#F6DBC0]">
                  {lastScannedBanner}
                </p>
              )}

              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => (scanning ? void stopScanner() : void startScanner())}
                  className={`flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl px-3 text-sm font-semibold transition cursor-pointer whitespace-nowrap ${
                    scanning
                      ? 'bg-[#9A3453] text-white hover:bg-[#7F2540]'
                      : 'bg-[#502D55] text-white hover:bg-[#3F2243]'
                  }`}
                >
                  {scanning ? (
                    <>
                      <CameraOff className="h-4 w-4" />
                      Stop camera
                    </>
                  ) : (
                    <>
                      <Camera className="h-4 w-4" />
                      Start camera
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={readingPhoto}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl bg-[#EFE3E8] px-3 text-sm font-semibold text-[#502D55] transition hover:bg-[#E3D2DA] disabled:opacity-60 dark:bg-[#3F2745] dark:text-[#F6DBC0] cursor-pointer whitespace-nowrap"
                >
                  <ImagePlus className="h-4 w-4" />
                  {readingPhoto ? 'Reading...' : 'Photo scan'}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={handleImageScan}
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  setItemCode('');
                  setItemName('');
                  setItemPrice('');
                  setShowItemForm((v) => !v);
                }}
                className="mt-2.5 flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#F3E9EC] text-xs font-semibold text-[#5C3C60] transition hover:bg-[#EADBE1] dark:bg-[#3A2440] dark:text-[#DFC6D1] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                {showItemForm ? 'Hide item form' : 'Add item manually'}
              </button>

              {showItemForm && (
                <form
                  onSubmit={handleSaveItemForm}
                  className="animate-gentle-pop mt-3 space-y-2.5 border-t border-[#EBDFE4] pt-3 dark:border-[#3D2643]"
                >
                  <input
                    type="text"
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                    placeholder="Product name (e.g. Iced coffee)"
                    required
                    className="min-h-[42px] w-full rounded-xl bg-[#F3E9EC] px-3 text-sm text-[#2E1B32] outline-none focus:ring-2 focus:ring-[#502D55] dark:bg-[#3A2440] dark:text-white"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={itemPrice}
                      onChange={(e) => setItemPrice(e.target.value)}
                      placeholder={`Price (${symbol})`}
                      required
                      className="min-h-[42px] rounded-xl bg-[#F3E9EC] px-3 text-sm font-semibold tabular-nums text-[#2E1B32] outline-none focus:ring-2 focus:ring-[#502D55] dark:bg-[#3A2440] dark:text-white"
                    />
                    <select
                      value={itemCategory}
                      onChange={(e) => setItemCategory(e.target.value as ExpenseCategory)}
                      className="min-h-[42px] rounded-xl bg-[#F3E9EC] px-2.5 text-sm text-[#2E1B32] outline-none dark:bg-[#3A2440] dark:text-white"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    type="text"
                    value={itemCode}
                    onChange={(e) => setItemCode(e.target.value)}
                    placeholder="Barcode / QR code (optional)"
                    className="min-h-[40px] w-full rounded-xl bg-[#F3E9EC] px-3 text-xs text-[#2E1B32] outline-none dark:bg-[#3A2440] dark:text-white"
                  />
                  {itemCode.trim() && (
                    <label className="flex cursor-pointer items-center justify-between text-xs font-medium text-[#68486B] dark:text-[#D1B5C2]">
                      <span>Remember this barcode price offline</span>
                      <input
                        type="checkbox"
                        checked={saveToBook}
                        onChange={(e) => setSaveToBook(e.target.checked)}
                        className="h-4 w-4 accent-[#502D55]"
                      />
                    </label>
                  )}
                  <button
                    type="submit"
                    className="min-h-[44px] w-full rounded-xl bg-[#935073] text-sm font-semibold text-white hover:bg-[#502D55] cursor-pointer"
                  >
                    Add to check list
                  </button>
                </form>
              )}
            </section>

            {/* Saved Price Book */}
            {priceBook.length > 0 && (
              <section className="rounded-[24px] bg-white p-5 dark:bg-[#2B1B30] soft-card">
                <h3 className="text-sm font-bold text-[#2E1B32] dark:text-[#F8F4E9]">
                  Remembered barcode prices ({priceBook.length})
                </h3>
                <ul className="mt-2 divide-y divide-[#EBDFE4] dark:divide-[#3D2643]">
                  {priceBook.map((item) => (
                    <li key={item.code} className="flex items-center justify-between gap-2 py-2">
                      <button
                        type="button"
                        onClick={() =>
                          onUpsertCheckItem({
                            code: item.code,
                            name: item.name,
                            price: item.price,
                            qty: 1,
                            category: item.category,
                            selected: true,
                          })
                        }
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <p className="truncate text-xs font-semibold text-[#2E1B32] dark:text-[#F8F4E9]">
                          {item.name} · {formatMoney(item.price, currency)}
                        </p>
                        <p className="truncate text-[11px] text-[#856282]">{item.code}</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeletePriceBook(item.code)}
                        aria-label={`Forget ${item.name}`}
                        className="flex min-h-[32px] min-w-[32px] items-center justify-center rounded-lg text-[#A1819E] hover:bg-[#F3D9E1] hover:text-[#8B2F4B] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          {/* Right: Check list + Live Verdict */}
          <div className="space-y-4 lg:col-span-7">
            <section
              className={`rounded-[26px] p-5 transition soft-card ${
                checkedItems.length > 0
                  ? verdictStyle(listVerdict.level)
                  : 'bg-[#F6DBC0] text-[#502D55] dark:bg-[#382232] dark:text-[#F6DBC0]'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 font-bold">
                    {renderVerdictIcon(checkedItems.length > 0 ? listVerdict.level : 'safe')}
                    <span className="text-lg">
                      {checkedItems.length > 0 ? listVerdict.title : 'Basket check ready'}
                    </span>
                  </div>
                  <p className="mt-1 text-sm opacity-90">
                    {checkedItems.length > 0
                      ? listVerdict.subtitle
                      : 'Scan items or add prices manually to test your basket against today’s safe budget.'}
                  </p>
                </div>
                <p className="shrink-0 font-display text-3xl font-bold tabular-nums">
                  {formatMoney(listTotal, currency)}
                </p>
              </div>
              {checkedItems.length > 0 && (
                <p className="mt-2.5 border-t border-current/15 pt-2.5 text-xs font-semibold tabular-nums">
                  {listVerdict.detail}
                </p>
              )}
            </section>

            <section className="rounded-[26px] bg-white p-5 dark:bg-[#2B1B30] soft-card">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShoppingBasket className="h-5 w-5 text-[#502D55] dark:text-[#E3B8CE]" />
                  <h2 className="text-base font-bold text-[#2E1B32] dark:text-[#F8F4E9]">
                    Check list
                  </h2>
                </div>
                {checkList.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearCheckList}
                    className="min-h-[34px] rounded-lg px-2 text-xs font-semibold text-[#92728F] hover:bg-[#F3E9EC] hover:text-[#2E1B32] cursor-pointer"
                  >
                    Clear all
                  </button>
                )}
              </div>

              {checkList.length === 0 ? (
                <div className="flex flex-col items-center py-8 text-center">
                  <CosmicBunny
                    className="h-20 w-20"
                    hat={bunny.hat}
                    charm={bunny.charm}
                    seat={bunny.seat}
                    interactive
                  />
                  <p className="mt-2 text-sm text-[#725170] dark:text-[#CDB1BE]">
                    No items in your check list yet.
                  </p>
                </div>
              ) : (
                <ul className="mt-3 divide-y divide-[#EBDFE4] dark:divide-[#3D2643]">
                  {checkList.map((item) => (
                    <li
                      key={item.id}
                      className="flex min-h-[60px] flex-wrap items-center justify-between gap-2 py-2.5"
                    >
                      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={item.selected}
                          onChange={() => onToggleCheckSelected(item.id)}
                          className="h-4.5 w-4.5 shrink-0 accent-[#502D55]"
                        />
                        <div className="min-w-0">
                          <p
                            className={`truncate text-sm font-semibold ${
                              item.selected
                                ? 'text-[#2E1B32] dark:text-[#F8F4E9]'
                                : 'text-[#977794] line-through'
                            }`}
                          >
                            {item.name}
                          </p>
                          <p className="text-xs text-[#7A5878] tabular-nums dark:text-[#BD9FB0]">
                            {item.category} · {formatMoney(item.price, currency)} each
                          </p>
                        </div>
                      </label>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onUpdateCheckQty(item.id, -1)}
                          aria-label={`Decrease quantity of ${item.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F3E9EC] text-[#5C3C60] hover:bg-[#E6D5DD] dark:bg-[#3A2440] dark:text-[#F6DBC0] cursor-pointer"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-6 text-center text-sm font-bold tabular-nums">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateCheckQty(item.id, 1)}
                          aria-label={`Increase quantity of ${item.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F3E9EC] text-[#5C3C60] hover:bg-[#E6D5DD] dark:bg-[#3A2440] dark:text-[#F6DBC0] cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                        <span className="ml-1 min-w-[54px] text-right text-sm font-bold tabular-nums">
                          {formatMoney(item.price * item.qty, currency)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onRemoveCheckItem(item.id)}
                          aria-label={`Remove ${item.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[#A98AA5] hover:bg-[#F3D9E1] hover:text-[#8B2F4B] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {checkedItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => onLogCheckedItems(checkedItems)}
                  className="mt-4 flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#502D55] px-5 text-sm font-semibold text-white transition hover:bg-[#3F2243] active:scale-[0.98] hero-card-shadow cursor-pointer"
                >
                  <Check className="h-4 w-4" />
                  Buy & log checked ({formatMoney(listTotal, currency)})
                </button>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
