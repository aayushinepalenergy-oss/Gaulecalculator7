/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  X,
  AlertCircle,
  AlertTriangle,
  FileText,
  DollarSign,
  PauseCircle,
  PlayCircle,
  CheckCircle2,
} from 'lucide-react';
import { MilkCustomer, MilkFinalBill, MilkPayment } from '../../types/milkManagement';
import { NepaliBSDatePicker } from '../common/NepaliBSDatePicker';
import { buildGauleDoodhBillSummary } from '../../utils/gauleDoodhBillEngine';
import { GauleDoodhTraditionalBill } from './GauleDoodhTraditionalBill';
import { Language } from '../../types';
import { translateUserData, localizeNumberString } from '../../utils/universalTranslator';

interface NoMilkDayModalProps {
  isOpen: boolean;
  customer: MilkCustomer | null;
  dateISO: string;
  onChangeDateISO: (iso: string) => void;
  reason: string;
  onChangeReason: (r: string) => void;
  conflict: { dateBS: string; existingLiters: number } | null;
  onCancelConflict: () => void;
  onConfirmSave: (overrideConflict?: boolean) => void;
  onClose: () => void;
  language?: Language;
}

export const NoMilkDayModal: React.FC<NoMilkDayModalProps> = ({
  isOpen,
  customer,
  dateISO,
  onChangeDateISO,
  reason,
  onChangeReason,
  conflict,
  onCancelConflict,
  onConfirmSave,
  onClose,
  language = 'ne',
}) => {
  if (!isOpen || !customer) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[65] bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150"
    >
      <div className="bg-white dark:bg-[#111B2E] border border-[#E4EAF2] dark:border-[#22314F] w-full max-w-md max-h-[94vh] rounded-t-2xl sm:rounded-2xl shadow-xl flex flex-col overflow-hidden">
        <div className="p-4 border-b border-amber-200 dark:border-amber-900/40 bg-amber-700 dark:bg-amber-800 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-bold truncate">दूध गएन (No Milk Day)</h3>
              <p className="text-[11px] text-amber-100 font-medium truncate">
                {translateUserData(customer.name, language)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-3">
          <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 rounded-xl p-2.5 text-xs font-bold text-amber-900 dark:text-amber-200">
            कुन मितिमा दूध गएन? (Select date when milk was not supplied)
          </div>

          <NepaliBSDatePicker
            inline
            value={dateISO}
            language={language}
            onChange={(iso) => {
              onCancelConflict();
              onChangeDateISO(iso);
            }}
          />

          <div>
            <label className="text-xs font-bold text-[#667085] dark:text-[#94A3B8] block mb-1">
              कारण / कैफियत (Reason - Optional)
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => onChangeReason(e.target.value)}
              placeholder="उदा. ग्राहक घर बाहिर / चाडपर्व / बिदा"
              className="w-full p-2.5 rounded-xl border border-[#E4EAF2] dark:border-[#22314F] bg-[#F7F9FC] dark:bg-[#0D1526] text-[#172B4D] dark:text-[#EFF4FB] text-xs font-bold focus:border-[#155EEF] dark:focus:border-[#3B82F6] focus:outline-none"
            />
          </div>

          {conflict ? (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-300 dark:border-rose-800 space-y-2.5 animate-in fade-in">
              <div className="flex items-start gap-2 text-rose-900 dark:text-rose-200">
                <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <div className="text-xs space-y-1 tabular-nums">
                  <div className="font-bold">
                    चेतावनी: मिति {localizeNumberString(conflict.dateBS, language)} मा पहिले नै{' '}
                    {localizeNumberString(conflict.existingLiters, language)} लिटर दूध रेकर्ड छ!
                  </div>
                  <p className="text-[11px] text-rose-700 dark:text-rose-300 font-medium">
                    के तपाईं यो दिनको दूध हटाएर &quot;दूध गएन (० लिटर / रु ०)&quot; मा बदल्न निश्चित हुनुहुन्छ?
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onCancelConflict}
                  className="w-1/2 min-h-[40px] py-2 rounded-lg bg-white dark:bg-[#17243D] border border-[#E4EAF2] dark:border-[#22314F] text-[#667085] dark:text-[#94A3B8] text-xs font-bold cursor-pointer"
                >
                  रद्द (Keep Milk)
                </button>
                <button
                  type="button"
                  onClick={() => onConfirmSave(true)}
                  className="w-1/2 min-h-[40px] py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                >
                  हो, दूध गएन सेभ गर्नुहोस्
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="w-1/3 min-h-[42px] py-2.5 rounded-lg bg-[#EEF2F7] dark:bg-[#17243D] text-[#667085] dark:text-[#94A3B8] font-bold text-xs cursor-pointer"
              >
                रद्द
              </button>
              <button
                type="button"
                onClick={() => onConfirmSave(false)}
                className="w-2/3 min-h-[42px] py-2.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-bold text-xs active:scale-[0.98] transition cursor-pointer"
              >
                दूध गएन सुरक्षित गर्नुहोस्
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface EndBillModalProps {
  isOpen: boolean;
  customer: MilkCustomer | null;
  startDateISO?: string;
  onChangeStartDateISO?: (iso: string) => void;
  stopDateISO: string;
  onChangeStopDateISO: (iso: string) => void;
  reason: string;
  onChangeReason: (r: string) => void;
  onConfirmGenerate: () => void;
  onClose: () => void;
  language?: Language;
}

export const EndBillModal: React.FC<EndBillModalProps> = ({
  isOpen,
  customer,
  startDateISO,
  onChangeStartDateISO,
  stopDateISO,
  onChangeStopDateISO,
  reason,
  onChangeReason,
  onConfirmGenerate,
  onClose,
  language = 'ne',
}) => {
  if (!isOpen || !customer) return null;

  const effectiveStartISO = startDateISO || customer.startDate;
  const isInvalidOrder = Boolean(effectiveStartISO && stopDateISO && stopDateISO < effectiveStartISO);

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[65] bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150"
    >
      <div className="bg-white dark:bg-[#111B2E] border border-[#E4EAF2] dark:border-[#22314F] w-full max-w-md max-h-[94vh] rounded-t-2xl sm:rounded-2xl shadow-xl flex flex-col overflow-hidden">
        <div className="p-4 border-b border-[#0E2654] dark:border-[#1E325C] bg-[#12316B] dark:bg-[#0F1B33] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText className="w-5 h-5 shrink-0 text-[#93C5FD]" />
            <div className="min-w-0">
              <h3 className="text-sm font-bold truncate">अन्तिम बिल (End Bill / Final Settlement)</h3>
              <p className="text-[11px] text-[#CBD8F5] font-medium truncate">
                {translateUserData(customer.name, language)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-3">
          <div className="bg-[#EFF4FF] dark:bg-[#162B52] border border-[#C7D7FE] dark:border-[#23417A] rounded-xl p-3 text-xs space-y-1">
            <div className="font-bold text-[#155EEF] dark:text-[#93C5FD]">
              GAULE DOODH अन्तिम बिल अवधि छान्नुहोस् (Start Date → End Date)
            </div>
            <p className="text-[11px] text-[#667085] dark:text-[#CBD8F5]">
              छानिएको सुरु मिति देखि अन्तिम मितिसम्मको सम्पूर्ण अवधिगत हिसाब, भुक्तानी इतिहास र बाँकी रकम सहितको पारम्परिक बिल तयार हुनेछ।
            </p>
          </div>

          {onChangeStartDateISO && (
            <div>
              <label className="text-xs font-bold text-[#667085] dark:text-[#94A3B8] block mb-1">
                सुरु मिति (Billing Start Date - BS)
              </label>
              <NepaliBSDatePicker
                value={effectiveStartISO}
                language={language}
                onChange={(iso) => onChangeStartDateISO(iso)}
                buttonClassName="w-full text-xs"
              />
            </div>
          )}

          <div>
            <label className="text-xs font-bold text-[#667085] dark:text-[#94A3B8] block mb-1">
              अन्तिम मिति (Billing End / Milk Stop Date - BS)
            </label>
            <NepaliBSDatePicker
              inline
              value={stopDateISO}
              language={language}
              onChange={(iso) => onChangeStopDateISO(iso)}
            />
          </div>

          <div>
            <label className="text-xs font-bold text-[#667085] dark:text-[#94A3B8] block mb-1">
              बन्द गर्नुको कारण (Stop Reason)
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => onChangeReason(e.target.value)}
              placeholder="उदा. दूध बन्द / बसाइँ सराइ"
              className="w-full p-2.5 rounded-xl border border-[#E4EAF2] dark:border-[#22314F] bg-[#F7F9FC] dark:bg-[#0D1526] text-[#172B4D] dark:text-[#EFF4FB] text-xs font-bold focus:border-[#155EEF] dark:focus:border-[#3B82F6] focus:outline-none"
            />
          </div>

          {isInvalidOrder && (
            <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-[11px] font-bold flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>छानिएको अन्तिम मिति सुरु मिति भन्दा अगाडि छ। कृपया सुरु मिति वा पछिको मिति छान्नुहोस्।</span>
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="w-1/3 min-h-[42px] py-2.5 rounded-lg bg-[#EEF2F7] dark:bg-[#17243D] text-[#667085] dark:text-[#94A3B8] font-bold text-xs cursor-pointer"
            >
              रद्द
            </button>
            <button
              type="button"
              disabled={isInvalidOrder}
              onClick={onConfirmGenerate}
              className="w-2/3 min-h-[42px] py-2.5 rounded-lg bg-rose-700 hover:bg-rose-800 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-xs active:scale-[0.98] transition cursor-pointer"
            >
              अन्तिम मिति पुष्टि र बिल बनाउनुहोस्
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface FinalBillViewerModalProps {
  isOpen: boolean;
  bill: MilkFinalBill | null;
  customer: MilkCustomer | null;
  allCustomerPayments: MilkPayment[];
  onCollectPayment: (cust: MilkCustomer) => void;
  onToast?: (msg: string) => void;
  onClose: () => void;
  language?: Language;
}

export const FinalBillViewerModal: React.FC<FinalBillViewerModalProps> = ({
  isOpen,
  bill,
  customer,
  allCustomerPayments,
  onCollectPayment,
  onToast,
  onClose,
  language = 'ne',
}) => {
  if (!isOpen || !bill) return null;

  const custObj: MilkCustomer = customer || {
    id: bill.customerId,
    name: bill.customerName,
    mobile: bill.customerMobile,
    address: bill.customerAddress,
    startDate: bill.startDateISO,
    startBsDate: bill.startDateBS,
    startBsYear: 2083,
    startBsMonth: 1,
    startBsDay: 1,
    morningMilk: 0,
    eveningMilk: 0,
    milkRate: 0,
    status: 'inactive',
    createdAt: bill.generatedAt,
    updatedAt: bill.generatedAt,
  };

  const summary = buildGauleDoodhBillSummary(custObj, bill.startDateISO, bill.endDateISO, {
    billNumber: `GD-FINAL-${bill.id.slice(-5).toUpperCase()}`,
    billTitle: 'अन्तिम दुध हिसाब तथा अन्तिम बिल (FINAL END BILL)',
    includePostEndPayments: true,
    dailyRecordsOverride: customer ? undefined : bill.dailyRecords,
    paymentsOverride: allCustomerPayments,
  });

  const extraAction = (
    <div className="pt-1">
      {customer && summary.finalRemainingDue > 0 ? (
        <button
          type="button"
          onClick={() => {
            onClose();
            onCollectPayment(customer);
          }}
          className="w-full min-h-[42px] py-2.5 rounded-lg bg-[#155EEF] hover:bg-[#1249C4] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer tabular-nums"
        >
          <DollarSign className="w-4 h-4" />
          <span>बाँकी भुक्तानी लिनुहोस् (रु {summary.finalRemainingDue.toLocaleString()})</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[42px] py-2.5 rounded-lg bg-[#12316B] dark:bg-[#17243D] hover:opacity-90 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>ठीक छ (Close)</span>
        </button>
      )}
    </div>
  );

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[75] bg-black/65 flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150"
    >
      <div className="bg-[#F7F9FC] dark:bg-[#0B1220] border border-[#E4EAF2] dark:border-[#22314F] w-full max-w-2xl max-h-[94vh] rounded-t-2xl sm:rounded-2xl shadow-xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 bg-[#12316B] dark:bg-[#0F1B33] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {bill.customerPhoto ? (
              <img
                src={bill.customerPhoto}
                alt={bill.customerName}
                className="w-10 h-10 rounded-xl object-cover border border-white/25 shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5 text-white" />
              </div>
            )}
            <div className="min-w-0">
              <h3 className="text-sm font-bold truncate">
                GAULE DOODH — अन्तिम बिल (FINAL END BILL)
              </h3>
              <p className="text-[11px] text-[#CBD8F5] truncate tabular-nums">
                {translateUserData(bill.customerName, language)} ·{' '}
                {bill.customerMobile ? localizeNumberString(bill.customerMobile, language) : 'N/A'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body (Traditional Printed Dairy Bill — NO Daily Table) */}
        <div className="p-3 sm:p-4 overflow-y-auto">
          <GauleDoodhTraditionalBill
            summary={summary}
            isFinalEndBill
            onToast={onToast}
            extraActionSlot={extraAction}
          />
        </div>
      </div>
    </div>
  );
};

interface StopResumeModalProps {
  isOpen: boolean;
  customer: MilkCustomer | null;
  reason: string;
  onChangeReason: (r: string) => void;
  onConfirm: () => void;
  onClose: () => void;
  language?: Language;
}

export const StopResumeModal: React.FC<StopResumeModalProps> = ({
  isOpen,
  customer,
  reason,
  onChangeReason,
  onConfirm,
  onClose,
  language = 'ne',
}) => {
  if (!isOpen || !customer) return null;
  const isCurrentlyStopped = customer.status === 'stopped' || customer.status === 'inactive';

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[65] bg-black/60 flex items-center justify-center p-4 animate-in fade-in duration-150"
    >
      <div className="bg-white dark:bg-[#111B2E] border border-[#E4EAF2] dark:border-[#22314F] w-full max-w-sm rounded-2xl shadow-xl p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-[#E4EAF2] dark:border-[#22314F] pb-3">
          <div className="flex items-center gap-2 min-w-0">
            {isCurrentlyStopped ? (
              <PlayCircle className="w-5 h-5 text-[#155EEF] dark:text-[#93C5FD] shrink-0" />
            ) : (
              <PauseCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
            )}
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[#172B4D] dark:text-[#EFF4FB] truncate">
                {isCurrentlyStopped ? 'दूध पुनः सुरु गर्नुहोस् (Resume)' : 'दूध अस्थायी बन्द (Pause Milk)'}
              </h3>
              <p className="text-[11px] text-[#667085] dark:text-[#94A3B8] font-bold truncate">
                {translateUserData(customer.name, language)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#667085] hover:text-[#172B4D] dark:hover:text-[#EFF4FB] rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[#667085] dark:text-[#94A3B8] font-medium leading-relaxed">
          {isCurrentlyStopped
            ? 'यो ग्राहकको दूध आपूर्ति पुनः "Active" अवस्थामा ल्याउन चाहनुहुन्छ? पुराना सबै बिल र हिसाब सुरक्षित रहनेछन्।'
            : 'ग्राहकको दूध अस्थायी रूपमा बन्द (Paused) गर्दा पुराना बिल, भुक्तानी र हिसाब सुरक्षित रहनेछन्।'}
        </p>

        {!isCurrentlyStopped && (
          <div>
            <label className="text-xs font-bold text-[#667085] dark:text-[#94A3B8] block mb-1">
              बन्द गर्नुको कारण (Reason)
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => onChangeReason(e.target.value)}
              placeholder="उदा. गाउँ गएको / केहि दिनको लागि बन्द"
              className="w-full p-2.5 rounded-xl border border-[#E4EAF2] dark:border-[#22314F] bg-[#F7F9FC] dark:bg-[#0D1526] text-[#172B4D] dark:text-[#EFF4FB] text-xs font-bold focus:border-[#155EEF] dark:focus:border-[#3B82F6] focus:outline-none"
            />
          </div>
        )}

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="w-1/2 min-h-[42px] py-2.5 rounded-lg bg-[#EEF2F7] dark:bg-[#17243D] text-[#667085] dark:text-[#94A3B8] text-xs font-bold cursor-pointer"
          >
            रद्द
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`w-1/2 min-h-[42px] py-2.5 rounded-lg text-white text-xs font-bold cursor-pointer ${
              isCurrentlyStopped
                ? 'bg-[#155EEF] hover:bg-[#1249C4] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8]'
                : 'bg-amber-700 hover:bg-amber-800'
            }`}
          >
            {isCurrentlyStopped ? 'सुरु गर्नुहोस् (Resume)' : 'बन्द गर्नुहोस् (Pause)'}
          </button>
        </div>
      </div>
    </div>
  );
};
