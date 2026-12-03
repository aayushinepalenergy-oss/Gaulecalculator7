import React, { useState, useMemo, useEffect } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  X,
  Check,
  RotateCcw,
} from 'lucide-react';
import {
  BS_MIN_YEAR,
  BS_MAX_YEAR,
  NEPALI_MONTHS,
  WEEKDAYS,
  getBSMonthName,
  getWeekdayShort,
  toDevanagari,
  getBSDaysInMonth,
  getBSMonthFirstDayOfWeek,
  bsToAd,
  adToBs,
  getTodayBS,
} from '../../utils/nepaliCalendar';
import { playTapSound, playSuccessSound } from '../../utils/audio';
import { Language } from '../../types';
import { localizeNumberString } from '../../utils/universalTranslator';
import { pick5 } from '../../utils/i18nHelper';

export interface NepaliBSDatePickerProps {
  value?: string; // ISO date string "YYYY-MM-DD"
  onChange: (dateIso: string, bsDate: { year: number; month: number; day: number; formatted: string }) => void;
  label?: string;
  placeholder?: string;
  inline?: boolean;
  className?: string;
  buttonClassName?: string;
  minYear?: number;
  maxYear?: number;
  language?: Language;
  disabled?: boolean;
}

export const NepaliBSDatePicker: React.FC<NepaliBSDatePickerProps> = ({
  value,
  onChange,
  label,
  placeholder,
  inline = false,
  className = '',
  buttonClassName = '',
  minYear = BS_MIN_YEAR,
  maxYear = BS_MAX_YEAR,
  language = 'ne',
  disabled = false,
}) => {
  const effectivePlaceholder =
    placeholder ||
    pick5(language, {
      en: 'Select Nepali Date',
      hi: 'नेपाली तारीख चुनें',
      bho: 'नेपाली तारीख चुनीं',
      mai: 'नेपाली तारीख चुनू',
      ne: 'नेपाली मिति छान्नुहोस्',
    });

  // Strict active boundary enforcement [BS 2060 to BS 2090]
  const effectiveMinYear = Math.max(BS_MIN_YEAR, minYear ?? BS_MIN_YEAR);
  const effectiveMaxYear = Math.min(BS_MAX_YEAR, maxYear ?? BS_MAX_YEAR);

  const todayBs = useMemo(() => getTodayBS(), []);

  // Parse initial date from value or fallback to today with hard boundary clamping
  const initialBs = useMemo(() => {
    if (!value) return todayBs;
    try {
      const d = new Date(value);
      if (isNaN(d.getTime())) return todayBs;
      const bs = adToBs(d);
      const safeYear = Math.max(effectiveMinYear, Math.min(effectiveMaxYear, bs.year));
      const maxDays = getBSDaysInMonth(safeYear, bs.month);
      const safeDay = Math.max(1, Math.min(maxDays, bs.day));
      return { year: safeYear, month: bs.month, day: safeDay, dayOfWeek: bs.dayOfWeek };
    } catch {
      return todayBs;
    }
  }, [value, todayBs, effectiveMinYear, effectiveMaxYear]);

  const [isOpen, setIsOpen] = useState<boolean>(inline);
  const [currentYear, setCurrentYear] = useState<number>(initialBs.year);
  const [currentMonth, setCurrentMonth] = useState<number>(initialBs.month);
  const [selectedDay, setSelectedDay] = useState<number>(initialBs.day);

  // Sync internal view when value prop changes externally, strictly clamped
  useEffect(() => {
    if (value) {
      try {
        const d = new Date(value);
        if (!isNaN(d.getTime())) {
          const bs = adToBs(d);
          const safeYear = Math.max(effectiveMinYear, Math.min(effectiveMaxYear, bs.year));
          const maxDays = getBSDaysInMonth(safeYear, bs.month);
          const safeDay = Math.max(1, Math.min(maxDays, bs.day));
          setCurrentYear(safeYear);
          setCurrentMonth(bs.month);
          setSelectedDay(safeDay);
        }
      } catch {
        // keep current
      }
    }
  }, [value, effectiveMinYear, effectiveMaxYear]);

  // Calendar calculations for current viewed month
  const daysInMonth = useMemo(() => {
    return getBSDaysInMonth(currentYear, currentMonth);
  }, [currentYear, currentMonth]);

  // Auto-clamp selectedDay when changing month/year if previous day exceeded new month's days
  useEffect(() => {
    const maxDays = getBSDaysInMonth(currentYear, currentMonth);
    if (selectedDay > maxDays) {
      setSelectedDay(maxDays);
    }
  }, [currentYear, currentMonth, selectedDay]);

  const firstDayOfWeek = useMemo(() => {
    return getBSMonthFirstDayOfWeek(currentYear, currentMonth);
  }, [currentYear, currentMonth]);

  const numFmt = (n: number) => localizeNumberString(n, language);

  // Gregorian AD Year range for this BS Year
  const adYearStart = currentYear - 57;
  const adYearEnd = currentYear - 56;
  const adYearText = `${numFmt(adYearStart)} / ${numFmt(adYearEnd)} AD`;

  // Selected date's full BS & AD string for display
  const selectedBsText = useMemo(() => {
    const sMonthName = getBSMonthName(currentMonth, language);
    return `${numFmt(selectedDay)} ${sMonthName} ${numFmt(currentYear)}`;
  }, [currentYear, currentMonth, selectedDay, language]);

  const selectedAdDate = useMemo(() => {
    return bsToAd(currentYear, currentMonth, selectedDay);
  }, [currentYear, currentMonth, selectedDay]);

  const selectedAdIso = useMemo(() => {
    const y = selectedAdDate.getUTCFullYear();
    const m = String(selectedAdDate.getUTCMonth() + 1).padStart(2, '0');
    const d = String(selectedAdDate.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, [selectedAdDate]);

  // Navigation handlers strictly clamped to [effectiveMinYear, effectiveMaxYear]
  const handlePrevMonth = () => {
    playTapSound();
    if (currentMonth === 1) {
      if (currentYear > effectiveMinYear) {
        setCurrentYear((y) => y - 1);
        setCurrentMonth(12);
      }
    } else {
      setCurrentMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    playTapSound();
    if (currentMonth === 12) {
      if (currentYear < effectiveMaxYear) {
        setCurrentYear((y) => y + 1);
        setCurrentMonth(1);
      }
    } else {
      setCurrentMonth((m) => m + 1);
    }
  };

  const handlePrevYear = () => {
    playTapSound();
    if (currentYear > effectiveMinYear) {
      setCurrentYear((y) => y - 1);
    }
  };

  const handleNextYear = () => {
    playTapSound();
    if (currentYear < effectiveMaxYear) {
      setCurrentYear((y) => y + 1);
    }
  };

  const handleJumpToToday = () => {
    playTapSound();
    const safeYear = Math.max(effectiveMinYear, Math.min(effectiveMaxYear, todayBs.year));
    setCurrentYear(safeYear);
    setCurrentMonth(todayBs.month);
    setSelectedDay(todayBs.day);
  };

  const handleSelectDay = (dayNum: number) => {
    playTapSound();
    const safeYear = Math.max(effectiveMinYear, Math.min(effectiveMaxYear, currentYear));
    const maxDays = getBSDaysInMonth(safeYear, currentMonth);
    const safeDay = Math.max(1, Math.min(maxDays, dayNum));
    setSelectedDay(safeDay);
    const ad = bsToAd(safeYear, currentMonth, safeDay);
    const y = ad.getUTCFullYear();
    const m = String(ad.getUTCMonth() + 1).padStart(2, '0');
    const d = String(ad.getUTCDate()).padStart(2, '0');
    const iso = `${y}-${m}-${d}`;

    const sMonthName = getBSMonthName(currentMonth, language);
    const formatted =
      language === 'en'
        ? `${safeDay} ${sMonthName} ${safeYear} BS`
        : `${toDevanagari(safeDay)} ${sMonthName} ${toDevanagari(safeYear)} वि.सं.`;

    onChange(iso, {
      year: safeYear,
      month: currentMonth,
      day: safeDay,
      formatted,
    });

    if (!inline) {
      setIsOpen(false);
    }
  };

  const handleConfirm = () => {
    playSuccessSound();
    handleSelectDay(selectedDay);
    if (!inline) {
      setIsOpen(false);
    }
  };

  // Label display on the button
  const displayButtonText = useMemo(() => {
    if (!value) return effectivePlaceholder;
    try {
      const d = new Date(value);
      if (isNaN(d.getTime())) return effectivePlaceholder;
      const bs = adToBs(d);
      const mName = getBSMonthName(bs.month, language);
      return language === 'en'
        ? `${bs.day} ${mName} ${bs.year} BS`
        : `${toDevanagari(bs.day)} ${mName} ${toDevanagari(bs.year)} वि.सं.`;
    } catch {
      return effectivePlaceholder;
    }
  }, [value, effectivePlaceholder, language]);

  const displayAdText = useMemo(() => {
    if (!value) return '';
    try {
      const d = new Date(value);
      if (isNaN(d.getTime())) return '';
      return `${d.toISOString().split('T')[0]} AD`;
    } catch {
      return '';
    }
  }, [value]);

  const calendarContent = (
    <div className="bg-white dark:bg-[#111B2E] rounded-2xl p-4 sm:p-5 shadow-2xl border border-[#E4EAF2] dark:border-[#22314F] space-y-3.5 select-none text-[#172B4D] dark:text-[#EFF4FB] max-w-sm w-full mx-auto">
      {/* 1. Modal Top Bar (if not inline) */}
      {!inline && (
        <div className="flex items-center justify-between border-b border-[#E4EAF2] dark:border-[#22314F] pb-2.5">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-[#EFF4FF] dark:bg-[#162B52] text-[#155EEF] dark:text-[#93C5FD] flex items-center justify-center">
              <CalendarIcon className="w-4 h-4 stroke-[2.2]" />
            </span>
            <div>
              <h3 className="text-xs font-bold text-[#172B4D] dark:text-[#EFF4FB]">
                {pick5(language, {
                  en: 'Nepali BS Calendar',
                  hi: 'नेपाली कैलेंडर (वि.सं.)',
                  bho: 'नेपाली कैलेंडर (वि.सं.)',
                  mai: 'नेपाली कैलेंडर (वि.सं.)',
                  ne: 'नेपाली पात्रो (वि.सं.)',
                })}
              </h3>
              <p className="text-[10px] text-[#667085] dark:text-[#94A3B8] font-medium tabular-nums">
                {numFmt(effectiveMinYear)} – {numFmt(effectiveMaxYear)} BS
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="p-2 rounded-lg hover:bg-[#F7F9FC] dark:hover:bg-[#17243D] text-[#667085] dark:text-[#94A3B8] transition active:scale-90 cursor-pointer"
            title={pick5(language, {
              en: 'Close',
              hi: 'बंद करें',
              bho: 'बंद करीं',
              mai: 'बंद करू',
              ne: 'बन्द गर्नुहोस्',
            })}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 2. Calendar Header */}
      <div className="bg-[#F7F9FC] dark:bg-[#17243D] rounded-xl p-3 border border-[#E4EAF2] dark:border-[#22314F] space-y-2.5">
        {/* Big Year and Small AD Year Header */}
        <div className="flex items-center justify-between">
          <div className="text-left">
            <div className="text-2xl sm:text-3xl font-black text-[#155EEF] dark:text-[#93C5FD] tracking-tight leading-none tabular-nums">
              {numFmt(currentYear)}
            </div>
            <div className="text-[11px] font-semibold text-[#667085] dark:text-[#94A3B8] mt-0.5 tabular-nums">
              <small>{adYearText}</small>
            </div>
          </div>

          {/* Jump to Today Chip */}
          <button
            type="button"
            onClick={handleJumpToToday}
            className="px-3 py-1.5 min-h-[34px] rounded-lg bg-[#155EEF] dark:bg-[#2563EB] hover:bg-[#1249C4] active:scale-95 text-white text-[11px] font-bold transition flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>
              {pick5(language, {
                en: 'Today',
                hi: 'आज',
                bho: 'आज',
                mai: 'आई',
                ne: 'आज',
              })}
            </span>
          </button>
        </div>

        {/* Month Selector + Year Selector + Chevrons */}
        <div className="flex items-center justify-between gap-1 pt-2 border-t border-[#E4EAF2] dark:border-[#22314F]">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handlePrevYear}
              disabled={currentYear <= effectiveMinYear}
              className="p-1.5 rounded-lg bg-white dark:bg-[#111B2E] border border-[#E4EAF2] dark:border-[#22314F] text-[#667085] dark:text-[#94A3B8] hover:bg-[#EFF4FF] dark:hover:bg-[#162B52] disabled:opacity-30 active:scale-90 transition cursor-pointer"
              title={pick5(language, {
                en: 'Previous Year',
                hi: 'पिछला साल',
                bho: 'पिछला साल',
                mai: 'पाछिला बरख',
                ne: 'अघिल्लो वर्ष',
              })}
            >
              <ChevronsLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handlePrevMonth}
              disabled={currentYear <= effectiveMinYear && currentMonth <= 1}
              className="p-1.5 rounded-lg bg-white dark:bg-[#111B2E] border border-[#E4EAF2] dark:border-[#22314F] text-[#667085] dark:text-[#94A3B8] hover:bg-[#EFF4FF] dark:hover:bg-[#162B52] disabled:opacity-30 active:scale-90 transition cursor-pointer"
              title={pick5(language, {
                en: 'Previous Month',
                hi: 'पिछला महीना',
                bho: 'पिछला महीना',
                mai: 'पाछिला माह',
                ne: 'अघिल्लो महिना',
              })}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 flex-1 justify-center">
            {/* Month Dropdown */}
            <select
              value={currentMonth}
              onChange={(e) => {
                playTapSound();
                setCurrentMonth(parseInt(e.target.value));
              }}
              className="py-1.5 px-2 rounded-lg bg-white dark:bg-[#111B2E] border border-[#E4EAF2] dark:border-[#22314F] text-xs font-bold text-[#172B4D] dark:text-[#EFF4FB] outline-none focus:border-[#155EEF] dark:focus:border-[#3B82F6] cursor-pointer"
            >
              {NEPALI_MONTHS.map((m) => (
                <option key={m.bsMonth} value={m.bsMonth}>
                  {getBSMonthName(m.bsMonth, language)} ({numFmt(m.bsMonth)})
                </option>
              ))}
            </select>

            {/* Year Dropdown */}
            <select
              value={currentYear}
              onChange={(e) => {
                playTapSound();
                const selectedY = parseInt(e.target.value);
                const safeY = Math.max(effectiveMinYear, Math.min(effectiveMaxYear, selectedY));
                setCurrentYear(safeY);
              }}
              className="py-1.5 px-2 rounded-lg bg-white dark:bg-[#111B2E] border border-[#E4EAF2] dark:border-[#22314F] text-xs font-bold text-[#172B4D] dark:text-[#EFF4FB] outline-none focus:border-[#155EEF] dark:focus:border-[#3B82F6] cursor-pointer tabular-nums"
            >
              {Array.from({ length: effectiveMaxYear - effectiveMinYear + 1 }, (_, i) => effectiveMinYear + i).map((y) => (
                <option key={y} value={y}>
                  {language === 'en' ? `${y} BS` : `${numFmt(y)} वि.सं.`}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleNextMonth}
              disabled={currentYear >= effectiveMaxYear && currentMonth >= 12}
              className="p-1.5 rounded-lg bg-white dark:bg-[#111B2E] border border-[#E4EAF2] dark:border-[#22314F] text-[#667085] dark:text-[#94A3B8] hover:bg-[#EFF4FF] dark:hover:bg-[#162B52] disabled:opacity-30 active:scale-90 transition cursor-pointer"
              title={pick5(language, {
                en: 'Next Month',
                hi: 'अगला महीना',
                bho: 'अगिला महीना',
                mai: 'आगू माह',
                ne: 'अर्को महिना',
              })}
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleNextYear}
              disabled={currentYear >= effectiveMaxYear}
              className="p-1.5 rounded-lg bg-white dark:bg-[#111B2E] border border-[#E4EAF2] dark:border-[#22314F] text-[#667085] dark:text-[#94A3B8] hover:bg-[#EFF4FF] dark:hover:bg-[#162B52] disabled:opacity-30 active:scale-90 transition cursor-pointer"
              title={pick5(language, {
                en: 'Next Year',
                hi: 'अगला साल',
                bho: 'अगिला साल',
                mai: 'आगू बरख',
                ne: 'अर्को वर्ष',
              })}
            >
              <ChevronsRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* 3. Weekdays Header Row (Sun to Sat) */}
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold pt-1">
        {WEEKDAYS.map((w, idx) => (
          <div
            key={idx}
            className={`py-1 rounded-lg ${
              w.isHoliday
                ? 'text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 font-extrabold'
                : 'text-[#667085] dark:text-[#94A3B8]'
            }`}
          >
            {getWeekdayShort(idx, language)}
          </div>
        ))}
      </div>

      {/* 4. Calendar Days Grid */}
      <div className="grid grid-cols-7 gap-1 text-center text-xs pt-0.5 tabular-nums">
        {/* Leading spacer slots */}
        {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
          <div key={`spacer-${idx}`} className="h-11 rounded-lg bg-transparent" />
        ))}

        {/* Day buttons */}
        {Array.from({ length: daysInMonth }).map((_, i) => {
          const dayNum = i + 1;
          const adDate = bsToAd(currentYear, currentMonth, dayNum);
          const adDay = adDate.getUTCDate();
          const dayOfWeek = (firstDayOfWeek + i) % 7;
          const isSaturday = dayOfWeek === 6;
          const isToday =
            currentYear === todayBs.year &&
            currentMonth === todayBs.month &&
            dayNum === todayBs.day;
          const isSelected = dayNum === selectedDay;

          return (
            <button
              key={dayNum}
              type="button"
              onClick={() => handleSelectDay(dayNum)}
              className={`h-11 rounded-lg flex flex-col items-center justify-center p-0.5 transition active:scale-90 border cursor-pointer ${
                isSelected
                  ? 'border-[#155EEF] dark:border-[#3B82F6] bg-[#155EEF] dark:bg-[#2563EB] text-white font-bold shadow-xs'
                  : isToday
                  ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-300 ring-1 ring-amber-400/60'
                  : isSaturday
                  ? 'border-rose-200/70 dark:border-rose-900/40 bg-rose-50/60 dark:bg-rose-950/20 hover:bg-rose-100/70 dark:hover:bg-rose-950/35 text-rose-700 dark:text-rose-400'
                  : 'border-[#E4EAF2] dark:border-[#22314F] bg-white dark:bg-[#17243D] hover:bg-[#EFF4FF] dark:hover:bg-[#1E2E4D] text-[#172B4D] dark:text-[#EFF4FB]'
              }`}
            >
              <span
                className={`text-sm font-extrabold leading-tight ${
                  isSelected
                    ? 'text-white'
                    : isSaturday
                    ? 'text-rose-700 dark:text-rose-400'
                    : 'text-[#172B4D] dark:text-[#EFF4FB]'
                }`}
              >
                {numFmt(dayNum)}
              </span>
              <span
                className={`text-[9px] font-mono leading-none ${
                  isSelected
                    ? 'text-[#DBEAFE] opacity-95'
                    : isSaturday
                    ? 'text-rose-500 dark:text-rose-400'
                    : 'text-[#667085] dark:text-[#94A3B8]'
                }`}
              >
                {adDay}
              </span>
            </button>
          );
        })}
      </div>

      {/* 5. Selected Summary + Confirmation Bar */}
      <div className="pt-2.5 border-t border-[#E4EAF2] dark:border-[#22314F] flex items-center justify-between gap-2">
        <div className="text-left">
          <div className="text-xs font-extrabold text-[#155EEF] dark:text-[#93C5FD] tabular-nums">
            {language === 'en' ? `${selectedBsText} BS` : `${selectedBsText} वि.सं.`}
          </div>
          <div className="text-[10px] text-[#667085] dark:text-[#94A3B8] font-medium tabular-nums">
            {selectedAdIso} AD
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {!inline && (
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="py-2 px-3 min-h-[38px] rounded-xl bg-[#F7F9FC] dark:bg-[#17243D] border border-[#E4EAF2] dark:border-[#22314F] hover:bg-[#EFF4FF] dark:hover:bg-[#1E2E4D] text-[#667085] dark:text-[#94A3B8] text-xs font-bold active:scale-95 transition cursor-pointer"
            >
              {pick5(language, {
                en: 'Cancel',
                hi: 'रद्द',
                bho: 'रद्द करीं',
                mai: 'रद्द करू',
                ne: 'रद्द',
              })}
            </button>
          )}
          <button
            type="button"
            onClick={handleConfirm}
            className="py-2 px-3.5 min-h-[38px] rounded-xl bg-[#155EEF] dark:bg-[#2563EB] hover:bg-[#1249C4] text-white text-xs font-bold active:scale-95 transition flex items-center gap-1 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>
              {pick5(language, {
                en: 'Select',
                hi: 'चुनें',
                bho: 'चुनीं',
                mai: 'चुनू',
                ne: 'छान्नुहोस्',
              })}
            </span>
          </button>
        </div>
      </div>
    </div>
  );

  if (inline) {
    return <div className={className}>{calendarContent}</div>;
  }

  return (
    <div className={`relative ${className}`}>
      {label && (
        <label className="text-xs font-bold text-[#667085] dark:text-[#94A3B8] block mb-1">
          {label}
        </label>
      )}

      {/* Main Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          playTapSound();
          setIsOpen(true);
        }}
        className={`w-full flex items-center justify-between p-2.5 min-h-[48px] rounded-xl bg-white dark:bg-[#111B2E] border border-[#E4EAF2] dark:border-[#22314F] hover:border-[#155EEF] focus:border-[#155EEF] focus:ring-2 focus:ring-[#155EEF]/15 text-left transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${buttonClassName}`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#EFF4FF] dark:bg-[#162B52] text-[#155EEF] dark:text-[#93C5FD] flex items-center justify-center shrink-0">
            <CalendarIcon className="w-4 h-4 stroke-[2.2]" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-extrabold text-[#172B4D] dark:text-[#EFF4FB] block truncate tabular-nums">
              {displayButtonText}
            </span>
            {displayAdText && (
              <span className="text-[10px] text-[#667085] dark:text-[#94A3B8] block font-mono tabular-nums">
                {displayAdText}
              </span>
            )}
          </div>
        </div>

        <span className="text-[10px] font-bold text-[#155EEF] dark:text-[#93C5FD] bg-[#EFF4FF] dark:bg-[#162B52] px-2.5 py-1 rounded-lg border border-[#C7D7FE] dark:border-[#23417A] shrink-0">
          {pick5(language, {
            en: 'Pick Date',
            hi: 'कैलेंडर चुनें',
            bho: 'कैलेंडर चुनीं',
            mai: 'कैलेंडर चुनू',
            ne: 'पात्रो छान्नुहोस्',
          })}
        </span>
      </button>

      {/* Modal Popup */}
      {isOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsOpen(false);
          }}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-3 sm:p-4"
        >
          <div className="max-h-[96vh] overflow-y-auto w-full max-w-sm">
            {calendarContent}
          </div>
        </div>
      )}
    </div>
  );
};
