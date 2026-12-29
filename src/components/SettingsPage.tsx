import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  CreditCard,
  Crown,
  Edit2,
  ExternalLink,
  Globe,
  HelpCircle,
  Info,
  LogOut,
  Mail,
  MessageSquarePlus,
  Phone,
  Play,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
  X,
  XCircle,
} from 'lucide-react';
import type { UserProfile } from '../utils/vipAccess';
import { supabaseClient } from '../lib/supabase';
import {
  clearWatchHistory,
  formatDuration,
  getWatchHistory,
  removeWatchHistoryItem,
  toKhmerDigits,
  type WatchHistoryItem,
} from '../utils/watchHistory';
import {
  getPersistentUserId,
  getSavedUserRegistration,
  saveUserRegistration,
} from '../utils/userProfile';
import {
  closeTelegramApp,
  getTelegramWebApp,
  showTelegramAlert,
  triggerHaptic,
  type TelegramUser,
} from '../types/telegram';

export interface PaymentHistoryItem {
  id?: string | number;
  telegram_id?: string | null;
  plan_type?: string | null;
  movie_id?: string | null;
  movie_title?: string | null;
  amount: number;
  currency: 'USD' | 'KHR';
  duration_days?: number | null;
  status: 'pending' | 'approved' | 'active' | 'rejected' | 'failed' | string;
  payment_method?: string | null;
  created_at?: string | null;
}

interface SettingsPageProps {
  userProfile?: UserProfile | null;
  tgUser?: TelegramUser | null;
  onOpenSubscription: (planId?: 'vip_subscription' | 'single_movie') => void;
  onNavigateHome: () => void;
  onResumeMovie?: (item: WatchHistoryItem) => void;
}

export function SettingsPage({
  userProfile = null,
  tgUser = null,
  onOpenSubscription,
  onNavigateHome,
  onResumeMovie,
}: SettingsPageProps) {
  // Telegram & persistent user info resolution
  const webAppUser = getTelegramWebApp()?.initDataUnsafe?.user ?? tgUser;
  const effectiveUserId = getPersistentUserId(webAppUser);
  const telegramId = webAppUser?.id ? String(webAppUser.id) : effectiveUserId;

  const defaultName = webAppUser
    ? `${webAppUser.first_name || ''} ${webAppUser.last_name || ''}`.trim() ||
      webAppUser.username ||
      'អ្នកប្រើប្រាស់'
    : 'អ្នកប្រើប្រាស់';

  const initialData = getSavedUserRegistration(webAppUser);

  // State for account name
  const [displayName, setDisplayName] = useState<string>(
    initialData.displayName || defaultName
  );
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(displayName);

  // State for phone number
  const [phoneNumber, setPhoneNumber] = useState<string>(
    initialData.phoneNumber || ''
  );
  const [isEditingPhone, setIsEditingPhone] = useState(false);
  const [phoneInput, setPhoneInput] = useState(phoneNumber);
  const [isSavingPhone, setIsSavingPhone] = useState(false);
  const [phoneSavedNotice, setPhoneSavedNotice] = useState(false);

  // State for email
  const [email, setEmail] = useState<string>(initialData.email || '');
  const [isEditingEmail, setIsEditingEmail] = useState(false);
  const [emailInput, setEmailInput] = useState(email);
  const [isSavingEmail, setIsSavingEmail] = useState(false);
  const [emailSavedNotice, setEmailSavedNotice] = useState(false);

  // Payment history state
  const [payments, setPayments] = useState<PaymentHistoryItem[]>([]);
  const [isLoadingPayments, setIsLoadingPayments] = useState(false);

  // Watch history state
  const [watchHistoryList, setWatchHistoryList] = useState<WatchHistoryItem[]>(() =>
    getWatchHistory()
  );

  useEffect(() => {
    const handleHistoryUpdate = () => {
      setWatchHistoryList(getWatchHistory());
    };
    window.addEventListener('watch_history_updated', handleHistoryUpdate);
    return () => window.removeEventListener('watch_history_updated', handleHistoryUpdate);
  }, []);

  // Modal dialog states
  const [activeModal, setActiveModal] = useState<
    'anime_request' | 'privacy' | 'about' | 'watch_history' | null
  >(null);
  const [animeRequestText, setAnimeRequestText] = useState('');
  const [animeRequestSent, setAnimeRequestSent] = useState(false);

  // VIP status calculations
  const isVip = Boolean(
    userProfile?.is_vip === true &&
      userProfile?.vip_expires_at &&
      new Date(userProfile.vip_expires_at) > new Date()
  );

  const vipExpiresDate = userProfile?.vip_expires_at
    ? new Date(userProfile.vip_expires_at)
    : null;

  const daysRemaining = vipExpiresDate
    ? Math.max(
        0,
        Math.ceil(
          (vipExpiresDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
        )
      )
    : 0;

  // Format expiration date for Khmer locale
  const formattedVipDate = vipExpiresDate
    ? vipExpiresDate.toLocaleDateString('km-KH', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '';

  // Load payment history from Supabase and LocalStorage
  const loadPaymentHistory = useCallback(async () => {
    setIsLoadingPayments(true);

    // 1. Read locally cached/pending payments
    let localList: PaymentHistoryItem[] = [];
    try {
      const raw = localStorage.getItem('khmer_movie_pending_payments');
      if (raw) {
        localList = JSON.parse(raw) as PaymentHistoryItem[];
      }
    } catch {
      localList = [];
    }

    // 2. Fetch from Supabase payments table
    let remoteList: PaymentHistoryItem[] = [];
    if (supabaseClient) {
      try {
        let query = supabaseClient
          .from('payments')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(25);

        if (telegramId) {
          query = query.eq('telegram_id', telegramId);
        }

        const { data, error } = await query;
        if (!error && Array.isArray(data)) {
          remoteList = data as PaymentHistoryItem[];
        }
      } catch (err) {
        console.warn('Error fetching payments from Supabase:', err);
      }
    }

    // Combine and deduplicate
    const combined: PaymentHistoryItem[] = [...remoteList];
    for (const localItem of localList) {
      const exists = combined.some(
        (r) =>
          (r.id && r.id === localItem.id) ||
          (r.created_at &&
            localItem.created_at &&
            Math.abs(
              new Date(r.created_at).getTime() -
                new Date(localItem.created_at).getTime()
            ) < 5000 &&
            r.amount === localItem.amount)
      );
      if (!exists) {
        combined.unshift(localItem);
      }
    }

    combined.sort((a, b) => {
      const tA = a.created_at ? new Date(a.created_at).getTime() : 0;
      const tB = b.created_at ? new Date(b.created_at).getTime() : 0;
      return tB - tA;
    });

    setPayments(combined);
    setIsLoadingPayments(false);
  }, [telegramId]);

  useEffect(() => {
    void loadPaymentHistory();

    const handleUpdate = () => {
      void loadPaymentHistory();
    };

    window.addEventListener('payment_updated', handleUpdate);
    window.addEventListener('storage', handleUpdate);
    window.addEventListener('focus', handleUpdate);

    return () => {
      window.removeEventListener('payment_updated', handleUpdate);
      window.removeEventListener('storage', handleUpdate);
      window.removeEventListener('focus', handleUpdate);
    };
  }, [loadPaymentHistory]);

  // Handle saving phone number
  const handleSavePhone = async () => {
    triggerHaptic('medium');
    const cleaned = phoneInput.trim();
    setIsSavingPhone(true);

    try {
      await saveUserRegistration({
        displayName,
        phoneNumber: cleaned,
        email,
        tgUser: webAppUser,
      });
      setPhoneNumber(cleaned);
      setPhoneSavedNotice(true);
      setIsEditingPhone(false);
      window.setTimeout(() => setPhoneSavedNotice(false), 2500);
    } catch {
      // Ignore storage errors
    } finally {
      setIsSavingPhone(false);
    }
  };

  // Handle saving email
  const handleSaveEmail = async () => {
    triggerHaptic('medium');
    const cleaned = emailInput.trim();
    setIsSavingEmail(true);

    try {
      await saveUserRegistration({
        displayName,
        phoneNumber,
        email: cleaned,
        tgUser: webAppUser,
      });
      setEmail(cleaned);
      setEmailSavedNotice(true);
      setIsEditingEmail(false);
      window.setTimeout(() => setEmailSavedNotice(false), 2500);
    } catch {
      // Ignore storage errors
    } finally {
      setIsSavingEmail(false);
    }
  };

  // Handle saving custom display name
  const handleSaveName = async () => {
    triggerHaptic('light');
    const trimmed = nameInput.trim() || defaultName;
    setDisplayName(trimmed);
    setIsEditingName(false);
    try {
      await saveUserRegistration({
        displayName: trimmed,
        phoneNumber,
        email,
        tgUser: webAppUser,
      });
    } catch {}
  };

  // Handle Logout / Close App
  const handleLogout = () => {
    triggerHaptic('heavy');
    if (
      window.confirm('តើអ្នកពិតជាចង់ចេញពីកម្មវិធី My Movie Mini App មែនទេ?')
    ) {
      closeTelegramApp();
    }
  };

  // Submit anime request
  const handleSubmitAnimeRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!animeRequestText.trim()) return;
    triggerHaptic('medium');

    try {
      const requestsRaw = localStorage.getItem('khmer_movie_anime_requests');
      const list = requestsRaw ? JSON.parse(requestsRaw) : [];
      list.push({
        title: animeRequestText.trim(),
        telegram_id: telegramId,
        username: webAppUser?.username,
        date: new Date().toISOString(),
      });
      localStorage.setItem(
        'khmer_movie_anime_requests',
        JSON.stringify(list)
      );
    } catch {}

    setAnimeRequestSent(true);
    showTelegramAlert('បានផ្ញើសំណើអេនីមេរួចរាល់! Admin នឹងពិចារណាបន្ថែមជូន។');
    window.setTimeout(() => {
      setAnimeRequestSent(false);
      setAnimeRequestText('');
      setActiveModal(null);
    }, 1800);
  };

  return (
    <div className="space-y-6 pb-12 animate-fadeIn">
      {/* 1. TOP PROFILE CARD */}
      <section
        aria-label="កាតព័ត៌មានផ្ទាល់ខ្លួន"
        className="relative overflow-hidden rounded-3xl border border-[#2e2e2e] bg-gradient-to-b from-[#1c1c1c] via-[#171717] to-[#121212] p-5 sm:p-6 shadow-xl"
      >
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            {/* Avatar Icon */}
            <div className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#f5b400]/30 via-[#262626] to-[#1a1a1a] border border-[#f5b400]/40 text-[#f5b400] shadow-md shadow-[#f5b400]/10">
              {webAppUser?.photo_url ? (
                <img
                  src={webAppUser.photo_url}
                  alt={displayName}
                  className="h-full w-full rounded-2xl object-cover"
                />
              ) : (
                <User className="h-8 w-8 text-[#f5b400]" />
              )}
              {isVip && (
                <div
                  className="absolute -top-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#f5b400] text-[#121212] shadow-sm"
                  title="សមាជិក VIP"
                >
                  <Crown className="h-3.5 w-3.5 fill-current" />
                </div>
              )}
            </div>

            {/* Account Details */}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                {isEditingName ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      className="h-8 rounded-lg border border-[#f5b400] bg-[#1a1a1a] px-2 text-sm font-bold text-[#f5f5f5] focus:outline-none"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={handleSaveName}
                      className="flex h-8 items-center rounded-lg bg-[#f5b400] px-2.5 text-xs font-bold text-[#121212]"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNameInput(displayName);
                        setIsEditingName(false);
                      }}
                      className="flex h-8 items-center rounded-lg bg-[#2a2a2a] px-2 text-xs text-[#a3a3a3]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <>
                    <h2 className="truncate text-lg sm:text-xl font-extrabold text-[#f5f5f5]">
                      {displayName}
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setIsEditingName(true);
                      }}
                      className="p-1 text-[#8f8f8f] hover:text-[#f5b400]"
                      aria-label="កែប្រែឈ្មោះ"
                      title="កែប្រែឈ្មោះ"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </div>

              {/* Username & Telegram ID */}
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#a3a3a3]">
                {webAppUser?.username && (
                  <span className="font-medium text-[#f5b400]">
                    @{webAppUser.username}
                  </span>
                )}
                {telegramId && (
                  <span className="font-mono text-[11px] text-[#8f8f8f]">
                    ID: {telegramId}
                  </span>
                )}
              </div>

              {/* Phone number row */}
              <div className="mt-2 flex items-center gap-2 text-xs">
                {isEditingPhone ? (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <input
                      type="tel"
                      placeholder="បញ្ចូលលេខទូរស័ព្ទ (e.g. 012 345 678)"
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      className="h-8 w-44 rounded-lg border border-[#383838] bg-[#1a1a1a] px-2 text-xs text-[#f5f5f5] placeholder-[#737373] focus:border-[#f5b400] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={isSavingPhone}
                      onClick={() => void handleSavePhone()}
                      className="flex h-8 items-center gap-1 rounded-lg bg-[#f5b400] px-2.5 text-xs font-bold text-[#121212] hover:bg-[#ffc31f]"
                    >
                      {isSavingPhone ? '...' : 'រក្សាទុក'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPhoneInput(phoneNumber);
                        setIsEditingPhone(false);
                      }}
                      className="flex h-8 items-center rounded-lg bg-[#2a2a2a] px-2 text-xs text-[#a3a3a3]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-[#d4d4d4]">
                    <Phone className="h-3.5 w-3.5 text-[#f5b400]" />
                    <span className="font-mono text-xs">
                      {phoneNumber || 'មិនទាន់មានលេខទូរស័ព្ទ'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setIsEditingPhone(true);
                      }}
                      className="text-[11px] text-[#f5b400] hover:underline ml-1"
                    >
                      {phoneNumber ? 'កែប្រែ' : '+ បន្ថែម'}
                    </button>
                    {phoneSavedNotice && (
                      <span className="text-[11px] text-emerald-400 font-semibold ml-1">
                        ✓ បានរក្សាទុក
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Email row */}
              <div className="mt-1.5 flex items-center gap-2 text-xs">
                {isEditingEmail ? (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <input
                      type="email"
                      placeholder="បញ្ចូលអ៊ីមែល (e.g. you@gmail.com)"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      className="h-8 w-44 rounded-lg border border-[#383838] bg-[#1a1a1a] px-2 text-xs text-[#f5f5f5] placeholder-[#737373] focus:border-[#f5b400] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={isSavingEmail}
                      onClick={() => void handleSaveEmail()}
                      className="flex h-8 items-center gap-1 rounded-lg bg-[#f5b400] px-2.5 text-xs font-bold text-[#121212] hover:bg-[#ffc31f]"
                    >
                      {isSavingEmail ? '...' : 'រក្សាទុក'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEmailInput(email);
                        setIsEditingEmail(false);
                      }}
                      className="flex h-8 items-center rounded-lg bg-[#2a2a2a] px-2 text-xs text-[#a3a3a3]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-[#d4d4d4]">
                    <Mail className="h-3.5 w-3.5 text-[#f5b400]" />
                    <span className="font-mono text-xs">
                      {email || 'មិនទាន់មានអ៊ីមែល'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setIsEditingEmail(true);
                      }}
                      className="text-[11px] text-[#f5b400] hover:underline ml-1"
                    >
                      {email ? 'កែប្រែ' : '+ បន្ថែម'}
                    </button>
                    {emailSavedNotice && (
                      <span className="text-[11px] text-emerald-400 font-semibold ml-1">
                        ✓ បានរក្សាទុក
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Red Logout/Close Button */}
          <button
            type="button"
            onClick={handleLogout}
            className="flex min-h-[42px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-red-500/40 bg-red-950/40 px-4 py-2 text-xs sm:text-sm font-bold text-red-300 transition-all hover:bg-red-900/60 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
          >
            <LogOut className="h-4 w-4 text-red-400" />
            <span>ចេញពីកម្មវិធី</span>
          </button>
        </div>
      </section>

      {/* 2. VIP STATUS BANNER INSIDE PROFILE */}
      <section
        aria-label="ស្ថានភាពសមាជិក VIP"
        className={`relative overflow-hidden rounded-3xl border p-5 sm:p-6 transition-all shadow-xl ${
          isVip
            ? 'border-[#f5b400]/60 bg-gradient-to-r from-[#292011] via-[#1e170e] to-[#151515] shadow-lg shadow-[#f5b400]/10'
            : 'border-[#2d2d2d] bg-[#191919]'
        }`}
      >
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border ${
                isVip
                  ? 'border-[#f5b400]/50 bg-gradient-to-tr from-[#f5b400]/30 to-[#f5b400]/10 text-[#f5b400]'
                  : 'border-[#383838] bg-[#222222] text-[#8f8f8f]'
              }`}
            >
              <Crown className="h-6 w-6 fill-current" />
            </div>

            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm sm:text-base font-extrabold text-[#f5f5f5]">
                  {isVip ? 'សមាជិក VIP (VIP Member)' : 'គណនីធម្មតា (Free)'}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    isVip
                      ? 'bg-[#f5b400] text-[#121212]'
                      : 'bg-[#2a2a2a] text-[#a3a3a3]'
                  }`}
                >
                  {isVip ? 'ACTIVE' : 'FREE'}
                </span>
              </div>

              <p className="mt-1 text-xs text-[#cfcfcf]">
                {isVip ? (
                  <span>
                    សុពលភាព៖ <strong className="text-[#f5b400]">{formattedVipDate}</strong> (នៅសល់{' '}
                    <strong className="text-white">{daysRemaining} ថ្ងៃ</strong>)
                  </span>
                ) : (
                  'ជាវគម្រោង VIP ដើម្បីទស្សនាភាពយន្ត VIP ទាំងអស់គ្មានដែនកំណត់ និងគ្មានការរំខាន'
                )}
              </p>
            </div>
          </div>

          {/* Action button */}
          <button
            type="button"
            onClick={() => {
              triggerHaptic('medium');
              onOpenSubscription('vip_subscription');
            }}
            className="flex min-h-[44px] w-full sm:w-auto shrink-0 items-center justify-center gap-2 rounded-xl bg-[#f5b400] px-5 py-2.5 text-xs sm:text-sm font-bold text-[#121212] shadow-md shadow-[#f5b400]/20 transition-all hover:bg-[#ffc31f] active:scale-98 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5b400]"
          >
            <Sparkles className="h-4 w-4" />
            <span>{isVip ? 'បន្តគម្រោង VIP (5,000៛)' : 'ជាវគម្រោង VIP (5,000៛)'}</span>
          </button>
        </div>
      </section>

      {/* 3. PAYMENT HISTORY (ប្រវត្តិការទូទាត់) */}
      <section
        aria-label="ប្រវត្តិការទូទាត់"
        className="rounded-3xl border border-[#2a2a2a] bg-[#171717] p-5 sm:p-6 shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-[#262626] pb-3 mb-4">
          <div className="flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-[#f5b400]" />
            <h3 className="text-base font-bold text-[#f5f5f5]">
              ប្រវត្តិការទូទាត់ (Payment History)
            </h3>
          </div>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              void loadPaymentHistory();
            }}
            disabled={isLoadingPayments}
            className="flex items-center gap-1 rounded-lg border border-[#333333] bg-[#202020] px-2.5 py-1 text-xs text-[#a3a3a3] hover:text-white disabled:opacity-50"
            title="ទាញយកទិន្នន័យឡើងវិញ"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoadingPayments ? 'animate-spin text-[#f5b400]' : ''}`}
            />
            <span className="hidden sm:inline">ផ្ទុកឡើងវិញ</span>
          </button>
        </div>

        {/* Pending payment support notice banner */}
        {payments.some(
          (p) =>
            p.status !== 'approved' &&
            p.status !== 'active' &&
            p.status !== 'completed' &&
            p.status !== 'rejected' &&
            p.status !== 'failed'
        ) && (
          <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-950/20 p-3.5 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400">
                <Clock className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <span className="font-bold text-amber-300 block truncate">
                  មានការទូទាត់កំពុងរង់ចាំត្រួតពិនិត្យ
                </span>
                <p className="text-[11px] text-[#c4c4c4] line-clamp-1">
                  ផ្ញើរូបភាពវិក្កយបត្រ KHQR ទៅ Admin តាម Telegram ដើម្បីបើកសិទ្ធិរហ័ស
                </p>
              </div>
            </div>
            <a
              href="https://t.me/rothachathea"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => triggerHaptic('light')}
              className="flex items-center gap-1 rounded-xl bg-[#0088cc] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0099e6] shrink-0 transition-colors"
            >
              <Send className="h-3 w-3" />
              <span>Telegram</span>
            </a>
          </div>
        )}

        {/* Payments List */}
        {isLoadingPayments && payments.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#8f8f8f]">
            <RefreshCw className="h-5 w-5 animate-spin mx-auto mb-2 text-[#f5b400]" />
            <span>កំពុងទាញយកប្រវត្តិការទូទាត់...</span>
          </div>
        ) : payments.length > 0 ? (
          <div className="space-y-2.5">
            {payments.map((p, idx) => {
              const isApproved =
                p.status === 'approved' ||
                p.status === 'active' ||
                p.status === 'completed';
              const isRejected =
                p.status === 'rejected' || p.status === 'failed';
              const isPending = !isApproved && !isRejected;

              const planLabel =
                p.plan_type === 'vip_subscription' || p.plan_type === 'vip_monthly'
                  ? 'ជាវគម្រោងសមាជិក (VIP)'
                  : p.plan_type === 'single_movie'
                    ? p.movie_title
                      ? `ទិញរឿង "${p.movie_title}"`
                      : 'ទិញរឿងមួយចប់ (រឿងដុំ)'
                    : 'ការទូទាត់ ABA KHQR';

              const formattedAmt =
                p.currency === 'USD'
                  ? `$${Number(p.amount).toFixed(2)}`
                  : `${Number(p.amount).toLocaleString()}៛`;

              const dateStr = p.created_at
                ? new Date(p.created_at).toLocaleString('km-KH', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })
                : 'ថ្មីៗនេះ';

              return (
                <div
                  key={p.id || idx}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-2xl border border-[#262626] bg-[#1d1d1d] p-3.5 text-xs transition-colors hover:border-[#333333]"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-[#f5f5f5]">
                        {planLabel}
                      </span>
                      {p.duration_days && (
                        <span className="rounded bg-[#2a2a2a] px-1.5 py-0.5 text-[10px] text-[#a3a3a3]">
                          {p.duration_days} ថ្ងៃ
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-[#8f8f8f] text-[11px]">
                      <span>{dateStr}</span>
                      <span>·</span>
                      <span>វិធីសាស្ត្រ៖ {p.payment_method || 'KHQR'}</span>
                      {p.id && (
                        <>
                          <span>·</span>
                          <span className="font-mono">#{String(p.id).slice(-8)}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-2.5 pt-1 sm:pt-0 border-t sm:border-t-0 border-[#262626]">
                    <span className="text-sm font-extrabold text-[#f5b400]">
                      {formattedAmt}
                    </span>

                    <div className="flex items-center gap-2">
                      {/* Status Badge */}
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold border ${
                          isApproved
                            ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-400'
                            : isRejected
                              ? 'border-red-500/40 bg-red-950/40 text-red-400'
                              : 'border-amber-500/40 bg-amber-950/40 text-amber-400 animate-pulse'
                        }`}
                      >
                        {isApproved && <CheckCircle2 className="h-3 w-3" />}
                        {isRejected && <XCircle className="h-3 w-3" />}
                        {isPending && <Clock className="h-3 w-3" />}
                        <span>
                          {isApproved
                            ? 'បានអនុម័ត (Approved)'
                            : isRejected
                              ? 'បានបដិសេធ (Rejected)'
                              : 'កំពុងរង់ចាំ (Pending)'}
                        </span>
                      </span>

                      {/* Instant verification button via Telegram */}
                      {isPending && (
                        <a
                          href={`https://t.me/rothachathea?text=${encodeURIComponent(
                            `សួស្តី Admin! ខ្ញុំចង់ផ្ទៀងផ្ទាត់ការបង់ប្រាក់ KHQR៖\n• លេខបញ្ជាទិញ៖ #${String(p.id || '').slice(-8)}\n• គម្រោង៖ ${planLabel}\n• ចំនួនទឹកប្រាក់៖ ${formattedAmt}\nសូមជួយពិនិត្យ និងបើកសិទ្ធិជូនផង។ សូមអរគុណ!`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => triggerHaptic('light')}
                          className="inline-flex items-center gap-1 rounded-full bg-[#0088cc]/20 border border-[#0088cc]/40 px-2.5 py-1 text-[11px] font-semibold text-[#29b6f6] transition-colors hover:bg-[#0088cc]/30"
                          title="ផ្ញើវិក្កយបត្រទៅ Telegram Support"
                        >
                          <Send className="h-3 w-3" />
                          <span className="hidden xs:inline">ផ្ញើវិក្កយបត្រ</span>
                          <span className="xs:hidden">ឆាត</span>
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#2a2a2a] bg-[#141414] py-8 text-center px-4">
            <CreditCard className="h-8 w-8 text-[#4a4a4a] mb-2" />
            <p className="text-sm font-medium text-[#d4d4d4]">
              មិនទាន់មានប្រវត្តិការទូទាត់ទេ
            </p>
            <p className="mt-1 text-xs text-[#8f8f8f] max-w-xs">
              នៅពេលអ្នកជាវគម្រោង VIP ឬទិញរឿងតាម ABA KHQR ប្រតិបត្តិការរបស់អ្នកនឹងបង្ហាញនៅទីនេះ។
            </p>
            <button
              type="button"
              onClick={() => onOpenSubscription('vip_subscription')}
              className="mt-3.5 rounded-xl bg-[#262626] px-3.5 py-1.5 text-xs font-semibold text-[#f5b400] hover:bg-[#303030]"
            >
              ជាវគម្រោង VIP ឥឡូវនេះ (5,000៛)
            </button>
          </div>
        )}
      </section>

      {/* 4. MENU LIST ITEMS */}
      <section
        aria-label="បញ្ជីជម្រើសការកំណត់"
        className="overflow-hidden rounded-3xl border border-[#2a2a2a] bg-[#171717] shadow-xl divide-y divide-[#222222]"
      >
        {/* Item: ភាសា */}
        <div className="flex items-center justify-between p-4 transition-colors hover:bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#222222] text-[#f5b400]">
              <Globe className="h-4 w-4" />
            </div>
            <div>
              <span className="text-sm font-semibold text-[#f5f5f5]">ភាសា</span>
              <p className="text-xs text-[#8f8f8f]">ភាសាបង្ហាញក្នុងកម្មវិធី</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#f5b400] bg-[#f5b400]/10 border border-[#f5b400]/25 rounded-lg px-2.5 py-1">
            <span>ខ្មែរ (Khmer)</span>
          </div>
        </div>

        {/* Item: ប្រវត្តិទស្សនា (Watch History) */}
        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            setActiveModal('watch_history');
          }}
          className="flex w-full items-center justify-between p-4 text-left transition-colors hover:bg-white/[0.03] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#f5b400]"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#222222] text-[#f5b400]">
              <Clock className="h-4 w-4" />
            </div>
            <div>
              <span className="text-sm font-semibold text-[#f5f5f5]">
                ប្រវត្តិទស្សនា (Watch History)
              </span>
              <p className="text-xs text-[#8f8f8f]">
                មើលរឿង និងភាគដែលអ្នកបានទស្សនា
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {watchHistoryList.length > 0 && (
              <span className="rounded-full bg-[#262626] px-2 py-0.5 text-[10px] font-bold text-[#f5b400]">
                {toKhmerDigits(watchHistoryList.length)}
              </span>
            )}
            <ChevronRight className="h-4 w-4 text-[#737373]" />
          </div>
        </button>

        {/* Item: សំណើអេនីមេ */}
        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            setActiveModal('anime_request');
          }}
          className="flex w-full items-center justify-between p-4 text-left transition-colors hover:bg-white/[0.03] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#f5b400]"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#222222] text-[#f5b400]">
              <MessageSquarePlus className="h-4 w-4" />
            </div>
            <div>
              <span className="text-sm font-semibold text-[#f5f5f5]">
                សំណើអេនីមេ
              </span>
              <p className="text-xs text-[#8f8f8f]">
                ស្នើសុំរឿង ឬភាគដែលអ្នកចង់ទស្សនា
              </p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-[#737373]" />
        </button>

        {/* Item: ជំនួយ */}
        <a
          href="https://t.me/rothachathea"
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => triggerHaptic('light')}
          className="flex w-full items-center justify-between p-4 text-left transition-colors hover:bg-white/[0.03] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#f5b400]"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#222222] text-[#f5b400]">
              <HelpCircle className="h-4 w-4" />
            </div>
            <div>
              <span className="text-sm font-semibold text-[#f5f5f5]">ជំនួយ (Support)</span>
              <p className="text-xs text-[#8f8f8f]">
                ទំនាក់ទំនងក្រុមការងារ Telegram (@rothachathea)
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 text-xs text-[#29b6f6] font-medium">
            <span>@rothachathea</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </div>
        </a>

        {/* Item: ឯកជនភាព និង គោលការណ៍ */}
        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            setActiveModal('privacy');
          }}
          className="flex w-full items-center justify-between p-4 text-left transition-colors hover:bg-white/[0.03] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#f5b400]"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#222222] text-[#f5b400]">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <span className="text-sm font-semibold text-[#f5f5f5]">
                ឯកជនភាព និង គោលការណ៍
              </span>
              <p className="text-xs text-[#8f8f8f]">
                គោលការណ៍រក្សាព័ត៌មាន និងលក្ខខណ្ឌប្រើប្រាស់
              </p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-[#737373]" />
        </button>

        {/* Item: អំពីពួកយើង */}
        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            setActiveModal('about');
          }}
          className="flex w-full items-center justify-between p-4 text-left transition-colors hover:bg-white/[0.03] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#f5b400]"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#222222] text-[#f5b400]">
              <Info className="h-4 w-4" />
            </div>
            <div>
              <span className="text-sm font-semibold text-[#f5f5f5]">
                អំពីពួកយើង
              </span>
              <p className="text-xs text-[#8f8f8f]">
                ព័ត៌មានលម្អិតអំពី S_H Donghua Studio
              </p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-[#737373]" />
        </button>
      </section>

      {/* 5. VERSION LABEL AT THE BOTTOM */}
      <div className="pt-2 text-center text-xs text-[#737373]">
        <p className="font-semibold text-[#a3a3a3]">S_H Donghua Studio</p>
        <p className="mt-0.5 font-mono text-[11px]">កំណែទម្រង់ v1.0.8</p>
      </div>

      {/* MODAL: Watch History */}
      {activeModal === 'watch_history' && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[#333333] bg-[#1a1a1a] text-[#f5f5f5] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#2a2a2a] px-5 py-4">
              <div className="flex items-center gap-2 text-sm font-bold text-[#f5b400]">
                <Clock className="h-4 w-4" />
                <span>ប្រវត្តិទស្សនា ({toKhmerDigits(watchHistoryList.length)})</span>
              </div>
              <div className="flex items-center gap-2">
                {watchHistoryList.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('medium');
                      clearWatchHistory();
                      setWatchHistoryList([]);
                    }}
                    className="flex items-center gap-1 rounded-lg bg-red-500/10 border border-red-500/30 px-2 py-1 text-xs font-semibold text-red-300 hover:bg-red-500/20"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>សម្អាតទាំងអស់</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="rounded-lg p-1 text-[#a3a3a3] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* List Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {watchHistoryList.length === 0 ? (
                <div className="py-12 text-center text-[#8f8f8f]">
                  <Clock className="h-10 w-10 mx-auto mb-2 text-[#444]" />
                  <p className="text-sm font-medium text-[#d4d4d4]">
                    មិនទាន់មានប្រវត្តិទស្សនាទេ
                  </p>
                  <p className="mt-1 text-xs text-[#737373]">
                    រាល់ភាពយន្ត និងភាគដែលអ្នកទស្សនានឹងត្រូវបានកត់ត្រានៅទីនេះ។
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveModal(null);
                      onNavigateHome();
                    }}
                    className="mt-4 rounded-xl bg-[#262626] px-4 py-2 text-xs font-bold text-[#f5b400] hover:bg-[#333]"
                  >
                    ទៅកាន់ទំព័រដើម
                  </button>
                </div>
              ) : (
                watchHistoryList.map((item) => {
                  const percent = Math.min(100, Math.max(2, item.percent));
                  return (
                    <div
                      key={`${item.movieId}-${item.episodeId}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#262626] bg-[#141414] p-3 transition-colors hover:border-[#383838]"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        {/* Thumbnail with progress bar */}
                        <div className="relative h-14 w-20 shrink-0 overflow-hidden rounded-lg bg-[#222]">
                          <img
                            src={item.posterUrl}
                            alt={item.movieTitle}
                            className="h-full w-full object-cover"
                          />
                          <div className="absolute inset-x-0 bottom-0 h-1 bg-black/60">
                            <div
                              className="h-full bg-[#f5b400]"
                              style={{ width: `${percent}%` }}
                            />
                          </div>
                        </div>

                        {/* Title and Episode */}
                        <div className="min-w-0 flex-1">
                          <h4 className="truncate text-xs font-bold text-[#f5f5f5] sm:text-sm">
                            {item.movieTitle}
                          </h4>
                          <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[#a3a3a3]">
                            <span className="font-semibold text-[#f5b400]">
                              ភាគ {toKhmerDigits(item.episodeNumber)}
                            </span>
                            <span>·</span>
                            <span>{toKhmerDigits(item.percent)}%</span>
                            <span>·</span>
                            <span>
                              {formatDuration(item.progressSeconds)} / {formatDuration(item.durationSeconds)}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Action buttons */}
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            setActiveModal(null);
                            if (onResumeMovie) {
                              onResumeMovie(item);
                            } else {
                              onNavigateHome();
                            }
                          }}
                          className="flex items-center gap-1 rounded-lg bg-[#f5b400] px-3 py-1.5 text-xs font-bold text-[#121212] hover:bg-[#ffc31f]"
                          title="បន្តទស្សនាភាគនេះ"
                        >
                          <Play className="h-3 w-3 fill-current" />
                          <span>បន្ត</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            removeWatchHistoryItem(item.movieId, item.episodeId);
                            setWatchHistoryList((prev) =>
                              prev.filter(
                                (x) =>
                                  !(
                                    String(x.movieId) === String(item.movieId) &&
                                    String(x.episodeId) === String(item.episodeId)
                                  )
                              )
                            );
                          }}
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#222] text-[#8f8f8f] hover:bg-red-500/20 hover:text-red-400"
                          title="លុបចេញពីប្រវត្តិ"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Anime Request */}
      {activeModal === 'anime_request' && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#333333] bg-[#1a1a1a] p-5 text-[#f5f5f5] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#2a2a2a]">
              <div className="flex items-center gap-2 text-sm font-bold text-[#f5b400]">
                <MessageSquarePlus className="h-4 w-4" />
                <span>សំណើអេនីមេ (Anime Request)</span>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="text-[#a3a3a3] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {animeRequestSent ? (
              <div className="py-8 text-center text-emerald-400">
                <CheckCircle2 className="h-10 w-10 mx-auto mb-2" />
                <p className="font-bold text-base text-white">
                  បានផ្ញើសំណើរួចរាល់!
                </p>
                <p className="text-xs text-[#a3a3a3] mt-1">
                  សូមអរគុណ! ក្រុមការងារនឹងពិនិត្យ និងបន្ថែមរឿងជូន។
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmitAnimeRequest} className="mt-4 space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#c4c4c4] mb-1">
                    ឈ្មោះរឿងអេនីមេ ឬតំណភ្ជាប់ដែលអ្នកចង់ស្នើសុំ៖
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={animeRequestText}
                    onChange={(e) => setAnimeRequestText(e.target.value)}
                    placeholder="ឧទាហរណ៍៖ Battle Through the Heavens (ភាគថ្មី), Soul Land 2..."
                    className="w-full rounded-xl border border-[#333333] bg-[#121212] p-3 text-xs text-white placeholder-[#737373] focus:border-[#f5b400] focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-[#f5b400] py-2.5 text-xs font-bold text-[#121212] hover:bg-[#ffc31f]"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>ផ្ញើសំណើ</span>
                  </button>
                  <a
                    href="https://t.me/rothachathea"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1 rounded-xl border border-[#383838] bg-[#222222] px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-[#2c2c2c]"
                  >
                    <span>ឆាត Admin</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* MODAL: Privacy Policy */}
      {activeModal === 'privacy' && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-2xl border border-[#333333] bg-[#1a1a1a] p-5 text-[#f5f5f5] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#2a2a2a]">
              <div className="flex items-center gap-2 text-sm font-bold text-[#f5b400]">
                <ShieldCheck className="h-4 w-4" />
                <span>ឯកជនភាព និង គោលការណ៍ (Privacy Policy)</span>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="text-[#a3a3a3] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs leading-relaxed text-[#cfcfcf]">
              <p>
                សូមស្វាគមន៍មកកាន់ <strong className="text-white">S_H Donghua Studio</strong>។ យើងប្តេជ្ញាការពារឯកជនភាពរបស់អ្នកប្រើប្រាស់គ្រប់រូប៖
              </p>
              <div className="rounded-xl bg-[#121212] p-3 border border-[#262626] space-y-2">
                <h4 className="font-bold text-[#f5b400]">១. ការប្រមូលទិន្នន័យ</h4>
                <p>
                  យើងប្រមូលតែព័ត៌មានអត្តសញ្ញាណ Telegram សាធារណៈ (Telegram ID, First Name, Username) និងលេខទូរស័ព្ទដែលអ្នកស្ម័គ្រចិត្តបញ្ចូល ដើម្បីផ្ទៀងផ្ទាត់សមាជិកភាព VIP និងកត់ត្រាប្រតិបត្តិការទូទាត់។
                </p>
              </div>

              <div className="rounded-xl bg-[#121212] p-3 border border-[#262626] space-y-2">
                <h4 className="font-bold text-[#f5b400]">២. ការទូទាត់ និងសុវត្ថិភាព</h4>
                <p>
                  ការទូទាត់តាមរយៈ ABA KHQR ត្រូវបានត្រួតពិនិត្យដោយផ្ទាល់។ យើងមិនរក្សាទុកលេខកាតឥណទាន ឬព័ត៌មានសម្ងាត់ធនាគារណាមួយរបស់អ្នកឡើយ។
                </p>
              </div>

              <div className="rounded-xl bg-[#121212] p-3 border border-[#262626] space-y-2">
                <h4 className="font-bold text-[#f5b400]">៣. សិទ្ធិអ្នកប្រើប្រាស់</h4>
                <p>
                  អ្នកអាចស្នើសុំកែប្រែ ឬលុបទិន្នន័យរបស់អ្នកបានគ្រប់ពេលវេលា ដោយទាក់ទងមកកាន់ក្រុមការងារតាមរយៈ Telegram Support។
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="mt-5 w-full rounded-xl bg-[#f5b400] py-2.5 text-xs font-bold text-[#121212] hover:bg-[#ffc31f]"
            >
              យល់ព្រម
            </button>
          </div>
        </div>
      )}

      {/* MODAL: About Us */}
      {activeModal === 'about' && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#333333] bg-[#1a1a1a] p-5 text-[#f5f5f5] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#2a2a2a]">
              <div className="flex items-center gap-2 text-sm font-bold text-[#f5b400]">
                <Info className="h-4 w-4" />
                <span>អំពីពួកយើង (About Us)</span>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="text-[#a3a3a3] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs leading-relaxed text-[#cfcfcf]">
              <div className="flex items-center gap-3 rounded-xl bg-[#121212] p-3 border border-[#262626]">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#f5b400]/20 text-[#f5b400]">
                  <Crown className="h-6 w-6" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-white">S_H Donghua Studio</h4>
                  <p className="text-[11px] text-[#a3a3a3]">Telegram Movie & Donghua Mini App</p>
                </div>
              </div>

              <p>
                S_H Donghua Studio គឺជាកម្មវិធីកម្សាន្តឈានមុខគេលើ Telegram សម្រាប់ទស្សនាភាពយន្តភាគចិន ដុងហួរ (Donghua) និងអេនីមេ (Anime) បកប្រែ និងបញ្ចូលសំឡេងជាភាសាខ្មែរ កម្រិតច្បាស់ HD / FHD។
              </p>

              <div className="rounded-xl bg-[#121212] p-3 border border-[#262626] text-[11px] space-y-1 text-[#8f8f8f]">
                <p>• កំណែទម្រង់៖ <strong className="text-white">v1.0.7</strong></p>
                <p>• ឆានែលផ្លូវការ៖ <strong className="text-[#f5b400]">@rothachathea</strong></p>
                <p>• អ្នកអភិវឌ្ឍន៍៖ S_H Studio Team</p>
              </div>
            </div>

            <div className="mt-5 flex gap-2">
              <a
                href="https://t.me/rothachathea"
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-[#f5b400] py-2.5 text-xs font-bold text-[#121212] hover:bg-[#ffc31f]"
              >
                <span>ឆានែល Telegram</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="rounded-xl border border-[#333333] bg-[#222222] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#2c2c2c]"
              >
                បិទ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
