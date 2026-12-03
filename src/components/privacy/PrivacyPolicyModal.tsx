import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ShieldCheck,
  Lock,
  MessageCircle,
  ExternalLink,
  Languages,
} from 'lucide-react';
import { Language } from '../../types';
import { playTapSound } from '../../utils/audio';

interface PrivacyPolicyModalProps {
  isOpen: boolean;
  onClose: () => void;
  language?: Language;
}

type PolicyLang = 'hi' | 'en';

export const PrivacyPolicyModal: React.FC<PrivacyPolicyModalProps> = ({
  isOpen,
  onClose,
  language = 'hi',
}) => {
  const [policyLang, setPolicyLang] = useState<PolicyLang>(language === 'en' ? 'en' : 'hi');

  useEffect(() => {
    if (isOpen) {
      setPolicyLang(language === 'en' ? 'en' : 'hi');
    }
  }, [isOpen, language]);

  if (!isOpen) return null;

  const isHi = policyLang === 'hi';

  return (
    <div className="fixed inset-0 z-[80] bg-black/60 flex justify-center items-stretch animate-in fade-in duration-200 overflow-hidden">
      <div className="w-full max-w-md h-full bg-[#F7F9FC] dark:bg-[#0B1220] flex flex-col justify-between shadow-2xl relative select-none font-sans overflow-hidden border-x border-[#E4EAF2] dark:border-[#22314F]">
        {/* Top Navy Header */}
        <div className="bg-[#12316B] dark:bg-[#0F1B33] text-white py-3 px-4 border-b border-[#0E2654] dark:border-[#1E325C] flex-shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  onClose();
                }}
                className="p-2 -ml-1.5 text-white hover:bg-white/10 rounded-xl transition cursor-pointer shrink-0"
                aria-label="Back"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h2 className="text-base font-bold tracking-tight text-white leading-tight truncate">
                  {isHi ? 'गोपनीयता नीति और शर्तें' : 'Privacy Policy & Terms'}
                </h2>
                <p className="text-[11px] text-[#93C5FD] font-medium leading-tight">
                  GAULE CALCULATOR
                </p>
              </div>
            </div>

            {/* Hindi / English Language Switcher */}
            <div className="flex items-center gap-1 bg-white/10 p-1 rounded-xl shrink-0">
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setPolicyLang('hi');
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                  isHi ? 'bg-white text-[#12316B]' : 'text-white/85 hover:text-white'
                }`}
              >
                हिंदी
              </button>
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setPolicyLang('en');
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                  !isHi ? 'bg-white text-[#12316B]' : 'text-white/85 hover:text-white'
                }`}
              >
                English
              </button>
            </div>
          </div>
        </div>

        {/* Content Body */}
        <div className="px-4 py-4 space-y-4 flex-1 overflow-y-auto select-text text-[#172B4D] dark:text-[#EFF4FB]">
          {/* Shield Hero & App Metadata */}
          <div className="text-center pt-1 pb-1">
            <div className="w-14 h-14 mx-auto mb-2 rounded-2xl bg-[#EFF4FF] dark:bg-[#162B52] border border-[#C7D7FE] dark:border-[#23417A] flex items-center justify-center">
              <ShieldCheck className="w-8 h-8 text-[#155EEF] dark:text-[#93C5FD]" />
            </div>

            <h3 className="text-lg font-extrabold text-[#172B4D] dark:text-[#EFF4FB] tracking-tight">
              GAULE CALCULATOR
            </h3>
            <p className="text-xs text-[#155EEF] dark:text-[#93C5FD] font-bold inline-flex items-center gap-1">
              <Languages className="w-3.5 h-3.5" />
              <span>{isHi ? 'गोपनीयता नीति, उपयोग की शर्तें और डेटा हटाना' : 'Privacy Policy, Terms & Data Deletion'}</span>
            </p>
          </div>

          {/* App Info Summary Card */}
          <div className="p-3.5 rounded-2xl bg-white dark:bg-[#111B2E] border border-[#E4EAF2] dark:border-[#22314F] text-[11px] text-[#667085] dark:text-[#94A3B8] space-y-1.5 font-medium">
            <div className="flex items-center justify-between">
              <span className="font-semibold">{isHi ? 'ऐप का नाम:' : 'App Name:'}</span>
              <span className="font-bold text-[#172B4D] dark:text-[#EFF4FB]">GAULE CALCULATOR</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-semibold">{isHi ? 'डेवलपर:' : 'Developer:'}</span>
              <span className="font-bold text-[#172B4D] dark:text-[#EFF4FB]">RAJAN KUMAR THAKUR</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-semibold">{isHi ? 'प्रभावी तिथि:' : 'Effective Date:'}</span>
              <span className="font-bold text-[#155EEF] dark:text-[#93C5FD]">
                {isHi ? '30 नवंबर 2026' : 'November 30, 2026'}
              </span>
            </div>
          </div>

          {/* ========================================================= */}
          {/* 1. PRIVACY POLICY                                         */}
          {/* ========================================================= */}
          <div className="space-y-2.5">
              <div className="flex items-center gap-2 px-1 pt-1">
                <div className="w-7 h-7 rounded-xl bg-[#155EEF] dark:bg-[#2563EB] text-white flex items-center justify-center flex-shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <h4 className="text-sm font-bold text-[#172B4D] dark:text-[#EFF4FB]">
                  {isHi ? '1. गोपनीयता नीति (Privacy Policy)' : '1. Privacy Policy'}
                </h4>
              </div>

              {isHi ? (
                <div className="p-3.5 rounded-2xl bg-white dark:bg-[#111B2E] border border-[#E4EAF2] dark:border-[#22314F] space-y-3 text-[11px] text-[#667085] dark:text-[#94A3B8] leading-relaxed font-medium">
                  <div className="space-y-1">
                    <h5 className="text-xs font-bold text-[#172B4D] dark:text-[#EFF4FB]">
                      1.1 परिचय
                    </h5>
                    <p>
                      GAULE CALCULATOR में आपका स्वागत है। आपकी गोपनीयता हमारे लिए महत्वपूर्ण है। यह नीति सरल भाषा में बताती है कि ऐप का उपयोग करते समय आपके हिसाब और खाते की जानकारी कैसे सहेजी, सिंक की और सुरक्षित रखी जाती है।
                    </p>
                  </div>

                  <div className="space-y-1">
                    <h5 className="text-xs font-bold text-[#172B4D] dark:text-[#EFF4FB]">
                      1.2 अकाउंट-आधारित डेटा स्टोरेज
                    </h5>
                    <p>
                      जब आप अपने Google Account से साइन इन करते हैं, तो आपके ग्राहक खाते, दूध का हिसाब, ब्याज, दुकान के रिकॉर्ड, बैंक व खर्च के रिकॉर्ड, रसीदें, नोट्स और अपलोड किए गए दस्तावेज़ आपके साइन-इन किए गए Google Account के साथ सुरक्षित रूप से सहेजे जाते हैं।
                    </p>
                    <p>
                      ऑफलाइन उपयोग के लिए आपके रिकॉर्ड आपके फोन में भी सुरक्षित रूप से सहेजे रहते हैं ताकि बिना इंटरनेट के भी आप अपना काम जारी रख सकें।
                    </p>
                  </div>

                  <div className="space-y-1">
                    <h5 className="text-xs font-bold text-[#172B4D] dark:text-[#EFF4FB]">
                      1.3 डेटा सिंक्रोनाइज़ेशन (Automatic Data Sync)
                    </h5>
                    <p>
                      इंटरनेट उपलब्ध होने पर आपका डेटा अपने आप आपके Google Account से सिंक होता है। यदि आप ऑफलाइन कोई हिसाब दर्ज करते हैं, तो वह पहले आपके फोन में सेव होता है और इंटरनेट आने पर अपने आप सिंक हो जाता है।
                    </p>
                    <p>
                      नए फोन में या दोबारा लॉगिन करने पर उसी Google Account से साइन इन करके आप अपने सभी सहेजे गए रिकॉर्ड वापस पा सकते हैं।
                    </p>
                  </div>

                  <div className="space-y-1">
                    <h5 className="text-xs font-bold text-[#172B4D] dark:text-[#EFF4FB]">
                      1.4 अकाउंट अलगाव (Account Isolation)
                    </h5>
                    <p>
                      प्रत्येक उपयोगकर्ता का डेटा केवल उसके अपने Google Account तक सीमित और अलग रहता है। एक Google Account के रिकॉर्ड किसी अन्य उपयोगकर्ता के खाते से नहीं देखे या बदले जा सकते। अकाउंट बदलने पर ऐप केवल चुने गए Google Account का ही डेटा दिखाता है।
                    </p>
                  </div>

                  <div className="space-y-1">
                    <h5 className="text-xs font-bold text-[#172B4D] dark:text-[#EFF4FB]">
                      1.5 डेटा सुरक्षा (Data Protection)
                    </h5>
                    <p>
                      हम आपके डेटा को अनधिकृत पहुंच से बचाने के लिए खाता-आधारित सत्यापन और उचित सुरक्षा उपाय अपनाते हैं। हम आपकी व्यक्तिगत या व्यापारिक जानकारी किसी तीसरे पक्ष को नहीं बेचते हैं।
                    </p>
                    <p>
                      कृपया ध्यान दें कि कोई भी डिजिटल स्टोरेज या इंटरनेट ट्रांसमिशन 100% जोखिम-मुक्त होने की गारंटी नहीं दे सकता। अपने Google Account का पासवर्ड सुरक्षित रखें और किसी के साथ साझा न करें।
                    </p>
                  </div>

                  <div className="space-y-1">
                    <h5 className="text-xs font-bold text-[#172B4D] dark:text-[#EFF4FB]">
                      1.6 बैकअप और रीस्टोर (Backup &amp; Restoration)
                    </h5>
                    <p>
                      आप अपने Google Account बैकअप के माध्यम से अपने रिकॉर्ड सुरक्षित रख सकते हैं और आवश्यकता पड़ने पर उन्हें वापस रीस्टोर कर सकते हैं। हटाए गए रिकॉर्ड 30 दिनों तक Recycle Bin में रहते हैं, जहाँ से आप उन्हें वापस ला सकते हैं।
                    </p>
                  </div>

                  <div className="space-y-1">
                    <h5 className="text-xs font-bold text-[#172B4D] dark:text-[#EFF4FB]">
                      1.7 नीति में बदलाव और संपर्क
                    </h5>
                    <p>
                      समय-समय पर इस नीति को अपडेट किया जा सकता है। किसी भी प्रश्न या सहायता के लिए आप नीचे दिए गए माध्यम से संपर्क कर सकते हैं।
                    </p>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-2xl bg-white dark:bg-[#111B2E] border border-[#E4EAF2] dark:border-[#22314F] space-y-3 text-[11px] text-[#667085] dark:text-[#94A3B8] leading-relaxed font-medium">
                  <div className="space-y-1">
                    <h5 className="text-xs font-bold text-[#172B4D] dark:text-[#EFF4FB]">
                      1.1 Introduction
                    </h5>
                    <p>
                      Welcome to GAULE CALCULATOR. Your privacy matters to us. This Privacy Policy explains in plain language how your account information and business or personal records are stored, synchronized, protected, backed up, and deleted.
                    </p>
                  </div>

                  <div className="space-y-1">
                    <h5 className="text-xs font-bold text-[#172B4D] dark:text-[#EFF4FB]">
                      1.2 Account-Based Data Storage
                    </h5>
                    <p>
                      When you sign in with your Google Account, your saved records — including customer ledgers, milk records, interest calculations, shop entries, income and expenses, notes, receipts, and uploaded documents — are securely saved with your Google Account.
                    </p>
                    <p>
                      Your records are also saved on your device so you can keep working even without an internet connection.
                    </p>
                  </div>

                  <div className="space-y-1">
                    <h5 className="text-xs font-bold text-[#172B4D] dark:text-[#EFF4FB]">
                      1.3 Data Synchronization
                    </h5>
                    <p>
                      Your data automatically synchronizes with your Google Account when internet access is available. Records saved while offline stay safely on your device and sync automatically once internet returns.
                    </p>
                    <p>
                      Sign in with the same Google Account on any device to access your saved records.
                    </p>
                  </div>

                  <div className="space-y-1">
                    <h5 className="text-xs font-bold text-[#172B4D] dark:text-[#EFF4FB]">
                      1.4 Account Isolation
                    </h5>
                    <p>
                      Your data stays separate from other users&apos; accounts. Only your signed-in Google Account can view, update, back up, or restore your records. Switching to another Google Account loads only that account&apos;s records.
                    </p>
                  </div>

                  <div className="space-y-1">
                    <h5 className="text-xs font-bold text-[#172B4D] dark:text-[#EFF4FB]">
                      1.5 Data Protection
                    </h5>
                    <p>
                      We use reasonable technical and account-access safeguards to help protect your records against unauthorized access, and we do not sell your personal or business information.
                    </p>
                    <p>
                      However, no digital storage or internet transmission method can be guaranteed to be completely immune from all risks. Please protect your Google Account credentials and never share your password or verification codes.
                    </p>
                  </div>

                  <div className="space-y-1">
                    <h5 className="text-xs font-bold text-[#172B4D] dark:text-[#EFF4FB]">
                      1.6 Backup and Restoration
                    </h5>
                    <p>
                      You can keep copies of your records through Google Account Backup and restore your data whenever needed. Deleted records are kept in your Recycle Bin for up to 30 days so you can recover them if deleted by mistake.
                    </p>
                  </div>

                  <div className="space-y-1">
                    <h5 className="text-xs font-bold text-[#172B4D] dark:text-[#EFF4FB]">
                      1.7 Policy Updates &amp; Children&apos;s Privacy
                    </h5>
                    <p>
                      Children should use this app with guidance from a parent or guardian. We may update this Privacy Policy periodically and publish updated versions inside the app.
                    </p>
                  </div>
                </div>
              )}
          </div>

          {/* ========================================================= */}
          {/* 3. ACCOUNT & DATA DELETION RIGHTS                         */}
          {/* ========================================================= */}
          <div className="space-y-2.5">

              {isHi ? (
                <div className="p-3.5 rounded-2xl bg-rose-50/70 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/50 space-y-3 text-[11px] text-[#667085] dark:text-[#94A3B8] leading-relaxed font-medium">
                  <div className="space-y-1">
                    <h5 className="text-xs font-bold text-[#172B4D] dark:text-[#EFF4FB]">
                      3.1 रिकॉर्ड हटाना और Recycle Bin
                    </h5>
                    <p>
                      जब आप ऐप में कोई रिकॉर्ड हटाते हैं, तो वह पहले आपके Recycle Bin में जाता है और 30 दिनों तक सुरक्षित रहता है। इस दौरान आप उसे वापस ला सकते हैं या हमेशा के लिए हटा सकते हैं। 30 दिन बाद हटाए गए रिकॉर्ड स्थायी रूप से मिटा दिए जाते हैं।
                    </p>
                  </div>

                  <div className="space-y-1">
                    <h5 className="text-xs font-bold text-[#172B4D] dark:text-[#EFF4FB]">
                      3.2 पूरा खाता या डेटा हटाने का अनुरोध
                    </h5>
                    <p>
                      आप अपने प्रोफ़ाइल से अपना खाता हटाने का विकल्प चुन सकते हैं, या नीचे दिए गए WhatsApp / Facebook संपर्क पर अपने Google Account से जुड़े पूरे डेटा को स्थायी रूप से हटाने का अनुरोध कर सकते हैं।
                    </p>
                    <p className="text-rose-800 dark:text-rose-300 font-bold flex items-center gap-1.5 bg-white dark:bg-[#111B2E] p-2.5 rounded-xl border border-rose-200 dark:border-rose-800/60">
                      <Lock className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 flex-shrink-0" />
                      <span>अपनी सुरक्षा के लिए कभी भी पासवर्ड या OTP साझा न करें।</span>
                    </p>
                  </div>

                  <div className="space-y-1">
                    <h5 className="text-xs font-bold text-[#172B4D] dark:text-[#EFF4FB]">
                      3.3 ऐप अनइंस्टॉल करने का प्रभाव
                    </h5>
                    <p>
                      फोन से ऐप हटाने पर आपके Google Account में सिंक किया गया डेटा अपने आप नहीं मिटता है ताकि नए फोन में लॉगिन करने पर आप अपना हिसाब वापस पा सकें। स्थायी रूप से हटाने के लिए ऐप में डेटा डिलीट विकल्प या संपर्क अनुरोध का उपयोग करें।
                    </p>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-2xl bg-rose-50/70 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/50 space-y-3 text-[11px] text-[#667085] dark:text-[#94A3B8] leading-relaxed font-medium">
                  <div className="space-y-1">
                    <h5 className="text-xs font-bold text-[#172B4D] dark:text-[#EFF4FB]">
                      3.1 Deleting Records &amp; 30-Day Recycle Bin
                    </h5>
                    <p>
                      When you delete a record in the app, it moves to your Recycle Bin for 30 days. During those 30 days you may restore it or permanently delete it immediately. After 30 days, expired Recycle Bin records are permanently deleted.
                    </p>
                  </div>

                  <div className="space-y-1">
                    <h5 className="text-xs font-bold text-[#172B4D] dark:text-[#EFF4FB]">
                      3.2 Full Account &amp; Data Deletion Requests
                    </h5>
                    <p>
                      You have the right to delete your account and associated records. You can delete your account directly from your Profile screen or contact the developer via WhatsApp or Facebook below to request permanent deletion of your app records.
                    </p>
                    <p className="text-rose-800 dark:text-rose-300 font-bold flex items-center gap-1.5 bg-white dark:bg-[#111B2E] p-2.5 rounded-xl border border-rose-200 dark:border-rose-800/60">
                      <Lock className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 flex-shrink-0" />
                      <span>For your safety, never share your password or verification code.</span>
                    </p>
                  </div>

                  <div className="space-y-1">
                    <h5 className="text-xs font-bold text-[#172B4D] dark:text-[#EFF4FB]">
                      3.3 Uninstalling the App
                    </h5>
                    <p>
                      Uninstalling GAULE CALCULATOR from your phone does not automatically erase records already synced with your Google Account, so you can recover them when you sign in again. To permanently remove your account records, delete them inside the app or submit a deletion request.
                    </p>
                  </div>
                </div>
              )}
          </div>

          {/* Developer Support Card */}
          <div className="p-4 rounded-2xl bg-[#12316B] dark:bg-[#0F1B33] text-white space-y-2.5 border border-[#0E2654] dark:border-[#1E325C]">
            <div>
              <h5 className="text-xs font-bold tracking-wide">GAULE CALCULATOR</h5>
              <p className="text-[11px] text-[#CBD8F5] font-medium">
                {isHi ? 'डेवलपर: ' : 'Developed by: '}
                <strong className="text-white">RAJAN KUMAR THAKUR</strong>
              </p>
            </div>
            <div className="flex flex-col gap-2 text-[11px] font-bold">
              <a
                href="https://wa.me/9779845723493"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#155EEF] hover:bg-[#1249C4] text-white transition"
              >
                <span className="flex items-center gap-2">
                  <MessageCircle className="w-4 h-4" />
                  <span>{isHi ? 'WhatsApp सहायता: +9779845723493' : 'WhatsApp Support: +9779845723493'}</span>
                </span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <a
                href="https://www.facebook.com/profile.php?id=61596389766576"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition"
              >
                <span className="flex items-center gap-2 truncate">
                  <ExternalLink className="w-4 h-4 flex-shrink-0" />
                  <span className="truncate">
                    {isHi ? 'आधिकारिक Facebook पेज' : 'Facebook Official Profile'}
                  </span>
                </span>
                <ExternalLink className="w-3.5 h-3.5 flex-shrink-0" />
              </a>
            </div>
          </div>
        </div>

        {/* Footer with Effective Date */}
        <div className="p-3.5 text-center border-t border-[#E4EAF2] dark:border-[#22314F] flex-shrink-0 bg-white dark:bg-[#111B2E]">
          <p className="text-[10px] text-[#667085] dark:text-[#94A3B8] font-medium">
            {isHi
              ? 'प्रभावी तिथि: 30 नवंबर 2026 • GAULE CALCULATOR'
              : 'Effective Date: November 30, 2026 • GAULE CALCULATOR'}
          </p>
        </div>
      </div>
    </div>
  );
};
