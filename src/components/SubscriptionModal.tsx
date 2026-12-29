import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Download,
  ExternalLink,
  Film,
  Loader2,
  Mail,
  MessageCircle,
  Phone,
  Send,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import localPhotoKhqr from '../assets/images/photo_2026-12-28_21-32-17.jpg';
import type { Movie } from '../data/movies';
import { supabaseClient } from '../lib/supabase';
import {
  getSavedUserRegistration,
  saveUserRegistration,
} from '../utils/userProfile';
import {
  getTelegramWebApp,
  showTelegramAlert,
  triggerHaptic,
  type TelegramUser,
} from '../types/telegram';

export const REAL_KHQR_IMAGE_URL =
  'https://hvhjgseehxdmbmkmwuvu.supabase.co/storage/v1/object/sign/KHQR%20ABA/photo_2026-12-28_21-32-17.jpg?token=eyJraWQiOiIxZjYwN2EzMC1iMzkwLTQyYzQtODE4ZS03YTk4YTg2YjM2ZTMiLCJhbGciOiJFUzI1NiJ9.eyJ1cmwiOiJLSFFSIEFCQS9waG90b18yMDI2LTEyLTI4XzIxLTMyLTE3LmpwZyIsInNjb3BlIjoiZG93bmxvYWQiLCJpYXQiOjE3OTg0NzI1OTksImV4cCI6MTgzMDAwODU5OX0.F7tEyr5StdvjIPCb51VQSH26MqvMqov4IqdQ3IaFW7-3Oz7pn2TQ8qQKxA2dUJvSGnuEew6TKDjCRL0BPkte5A';

export interface PaymentPlan {
  id: 'vip_subscription' | 'single_movie';
  plan_type: 'vip_subscription' | 'single_movie';
  title: string;
  subtitle: string;
  currency: 'USD' | 'KHR';
  amount: number;
  duration_days: number | null;
  badge?: string;
  description: string;
  features: string[];
}

export const PAYMENT_DETAILS = {
  accountName: 'SOKHORN TENG',
  displayName: 'SOKHORN TENG',
  khrAccount: '012 509 856',
  usdAccount: '086 795 995',
  khqrImageUrl: REAL_KHQR_IMAGE_URL,
};

export const SUPPORT_TELEGRAM_USERNAME = 'rothachathea';
export const SUPPORT_TELEGRAM_URL = 'https://t.me/rothachathea';

export function getTelegramSupportPaymentUrl(
  orderRef?: string,
  planTitle?: string,
  amount?: string
): string {
  if (!orderRef) return SUPPORT_TELEGRAM_URL;
  const text = encodeURIComponent(
    `សួស្តី Admin! ខ្ញុំបានទូទាត់ប្រាក់តាម ABA KHQR រួចរាល់៖\n• លេខបញ្ជាទិញ៖ ${orderRef}\n• គម្រោង៖ ${planTitle || 'VIP'}\n• ចំនួនទឹកប្រាក់៖ ${amount || ''}\nសូមជួយត្រួតពិនិត្យ និងបើកសិទ្ធិជូនខ្ញុំផង។ សូមអរគុណ!`
  );
  return `https://t.me/${SUPPORT_TELEGRAM_USERNAME}?text=${text}`;
}

export const PAYMENT_PLANS: PaymentPlan[] = [
  {
    id: 'vip_subscription',
    plan_type: 'vip_subscription',
    title: 'ជាវគម្រោងសមាជិក (VIP)',
    subtitle: '5,000៛ / 30 ថ្ងៃ',
    currency: 'KHR',
    amount: 5000,
    duration_days: 30,
    badge: 'ពេញនិយម',
    description: 'ទស្សនាភាពយន្ត VIP ទាំងអស់គ្មានដែនកំណត់រយៈពេល 30 ថ្ងៃ',
    features: [
      'ទស្សនាភាពយន្ត VIP ទាំងអស់គ្មានដែនកំណត់',
      'គុណភាពច្បាស់កម្រិត HD / FHD',
      'រហ័ស មិនមានការរំខាន',
      'សុពលភាព 30 ថ្ងៃគត់ (5,000៛)',
    ],
  },
  {
    id: 'single_movie',
    plan_type: 'single_movie',
    title: 'ទិញរឿងមួយចប់ (រឿងដុំ)',
    subtitle: '5,000៛',
    currency: 'KHR',
    amount: 5000,
    duration_days: null,
    badge: 'រឿងដុំ',
    description: 'ទស្សនារឿងនេះមួយចប់គ្រប់ភាគ គ្មានថ្ងៃផុតកំណត់',
    features: [
      'ទស្សនារឿងដែលបានជ្រើសរើសមួយចប់',
      'មើលបានរហូត គ្មានថ្ងៃផុតកំណត់ (Permanent)',
      'គុណភាពច្បាស់កម្រិត HD / FHD',
      'គាំទ្រការទូទាត់ជាប្រាក់រៀល (5,000៛)',
    ],
  },
];

interface SubscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  movieContext?: Movie | null;
  defaultPlanId?: 'vip_subscription' | 'single_movie' | 'vip_monthly' | null;
  onPaymentSuccess?: (plan: PaymentPlan) => void;
  onNavigateToSettings?: () => void;
  onNavigateHome?: () => void;
}

type ModalStep = 'select_plan' | 'khqr_payment' | 'confirmed';

export function SubscriptionModal({
  isOpen,
  onClose,
  movieContext = null,
  defaultPlanId = null,
  onPaymentSuccess,
  onNavigateToSettings,
  onNavigateHome,
}: SubscriptionModalProps) {
  const [step, setStep] = useState<ModalStep>('select_plan');
  const [selectedPlan, setSelectedPlan] = useState<PaymentPlan>(PAYMENT_PLANS[0]);
  const [copiedType, setCopiedType] = useState<'khr' | 'usd' | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(120); // 2-minute countdown timer (120s)
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [orderReferenceId, setOrderReferenceId] = useState<string>('');

  // Inline user registration state
  const [payerName, setPayerName] = useState<string>('');
  const [payerPhone, setPayerPhone] = useState<string>('');
  const [payerEmail, setPayerEmail] = useState<string>('');

  // Reset or initialize modal state
  useEffect(() => {
    if (!isOpen) {
      setStep('select_plan');
      setTimeLeft(120);
      setIsSubmitting(false);
      setErrorMessage(null);
      return;
    }

    // Load saved profile data
    const saved = getSavedUserRegistration();
    setPayerName(saved.displayName);
    setPayerPhone(saved.phoneNumber);
    setPayerEmail(saved.email);

    if (defaultPlanId) {
      const normalizedId =
        defaultPlanId === 'vip_monthly' ? 'vip_subscription' : defaultPlanId;
      const found = PAYMENT_PLANS.find((p) => p.id === normalizedId);
      if (found) {
        setSelectedPlan(found);
        setStep('khqr_payment');
      }
    } else {
      setStep('select_plan');
    }
    setTimeLeft(120);
  }, [isOpen, defaultPlanId]);

  // 2-minute countdown timer for KHQR step
  useEffect(() => {
    if (!isOpen || step !== 'khqr_payment') return;

    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isOpen, step]);

  // Format timer as MM:SS
  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const formattedAmount =
    selectedPlan.currency === 'USD'
      ? `$${selectedPlan.amount.toFixed(2)}`
      : `${selectedPlan.amount.toLocaleString()}៛`;

  const handleCopyAccount = async (type: 'khr' | 'usd', number: string) => {
    triggerHaptic('light');
    try {
      await navigator.clipboard.writeText(number.replace(/\s+/g, ''));
      setCopiedType(type);
      window.setTimeout(() => setCopiedType(null), 2500);
    } catch {
      setCopiedType(type);
      window.setTimeout(() => setCopiedType(null), 2500);
    }
  };

  const handleSelectPlan = (plan: PaymentPlan) => {
    triggerHaptic('light');
    setSelectedPlan(plan);
    setTimeLeft(120);
    setStep('khqr_payment');
  };

  const handleResetTimer = () => {
    triggerHaptic('light');
    setTimeLeft(120);
  };

  // Download the real KHQR image
  const handleDownloadQr = async () => {
    triggerHaptic('medium');
    const fileName = `ABA_KHQR_${PAYMENT_DETAILS.displayName}_${selectedPlan.amount}.jpg`;

    try {
      const response = await fetch(REAL_KHQR_IMAGE_URL);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
    } catch {
      // Direct link fallback
      const link = document.createElement('a');
      link.href = REAL_KHQR_IMAGE_URL;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  // Submit payment confirmation
  const handleConfirmPayment = async () => {
    if (isSubmitting) return;
    triggerHaptic('medium');
    setIsSubmitting(true);
    setErrorMessage(null);

    const tg = getTelegramWebApp();
    const tgUser: TelegramUser | null = tg?.initDataUnsafe?.user ?? null;
    const nowIso = new Date().toISOString();
    const refId = `ORD-${Math.floor(100000 + Math.random() * 900000)}`;
    setOrderReferenceId(refId);

    // Save or update user profile registration in localStorage & Supabase users table
    const reg = await saveUserRegistration({
      displayName: payerName,
      phoneNumber: payerPhone,
      email: payerEmail,
      tgUser,
    });

    const paymentRecord = {
      telegram_id: reg.userId,
      plan_type: selectedPlan.plan_type,
      movie_id:
        selectedPlan.plan_type === 'single_movie' && movieContext?.id
          ? String(movieContext.id)
          : null,
      amount: selectedPlan.amount,
      currency: selectedPlan.currency,
      duration_days: selectedPlan.duration_days,
      status: 'pending',
      payment_method: 'KHQR',
      payer_name: reg.displayName || payerName || null,
      phone_number: reg.phoneNumber || payerPhone || null,
      email: reg.email || payerEmail || null,
      created_at: nowIso,
    };

    // 1. Insert row into Supabase payments
    if (supabaseClient) {
      try {
        const { error } = await supabaseClient
          .from('payments')
          .insert([paymentRecord]);

        if (error) {
          // If custom columns don't exist in Supabase payments, fallback to standard schema
          const { payer_name, phone_number, email, ...standardRecord } = paymentRecord;
          await supabaseClient.from('payments').insert([standardRecord]);
        }
      } catch (err) {
        console.warn('Supabase payments insert error caught:', err);
      }
    }

    // 2. Persist in local storage so payment appears instantly in Payment History
    try {
      const storedRaw = localStorage.getItem('khmer_movie_pending_payments');
      const stored = storedRaw ? (JSON.parse(storedRaw) as unknown[]) : [];
      stored.unshift({
        ...paymentRecord,
        id: refId,
        movie_title: movieContext?.title ?? null,
      });
      localStorage.setItem(
        'khmer_movie_pending_payments',
        JSON.stringify(stored)
      );
      // Dispatch custom event so SettingsPage updates immediately
      window.dispatchEvent(new Event('payment_updated'));
    } catch {
      // Ignore quota error
    }

    // 3. Call /.netlify/functions/notify-payment silently in try/catch
    try {
      await fetch('/.netlify/functions/notify-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: refId,
          orderReferenceId: refId,
          userId: reg.userId,
          username: tgUser?.username,
          fullName: reg.displayName || 'Guest',
          phoneNumber: reg.phoneNumber || payerPhone || null,
          email: reg.email || payerEmail || null,
          planName: selectedPlan.title,
          amount: selectedPlan.amount,
          currency: selectedPlan.currency,
          durationDays: selectedPlan.duration_days,
          movieId: movieContext?.id,
          movieTitle: movieContext?.title,
          accountName: PAYMENT_DETAILS.accountName,
          accountNumber:
            selectedPlan.currency === 'USD'
              ? PAYMENT_DETAILS.usdAccount
              : PAYMENT_DETAILS.khrAccount,
          status: 'pending',
          createdAt: nowIso,
        }),
      });
    } catch (err) {
      console.warn('notify-payment call error caught silently:', err);
    }

    setIsSubmitting(false);
    setStep('confirmed');

    showTelegramAlert('បានបញ្ជូនការបញ្ជាក់រួចរាល់! សូមរង់ចាំ Admin ត្រួតពិនិត្យ។');

    if (onPaymentSuccess) {
      onPaymentSuccess(selectedPlan);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/80 p-3 sm:p-5 backdrop-blur-md overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="subscription-modal-title"
      onClick={onClose}
    >
      <div
        className="relative flex w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-[#2e2e2e] bg-[#161616] text-[#f5f5f5] shadow-2xl my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="flex items-center justify-between border-b border-[#262626] bg-[#1b1b1b] px-5 py-4">
          <div className="flex items-center gap-2.5">
            {step === 'khqr_payment' && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setStep('select_plan');
                }}
                aria-label="ត្រឡប់ក្រោយ"
                className="mr-1 flex h-8 w-8 items-center justify-center rounded-lg text-[#a3a3a3] hover:bg-white/[0.06] hover:text-[#f5f5f5]"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
            )}
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-[#f5b400]/20 to-[#f5b400]/5 text-[#f5b400] border border-[#f5b400]/30">
              <Crown className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="subscription-modal-title"
                className="text-base font-bold text-[#f5f5f5] sm:text-lg"
              >
                {step === 'select_plan' && 'ជ្រើសរើសគម្រោង'}
                {step === 'khqr_payment' && 'ការទូទាត់តាម ABA KHQR'}
                {step === 'confirmed' && 'បានបញ្ជូនការបញ្ជាក់រួចរាល់!'}
              </h2>
              <p className="text-xs text-[#a3a3a3]">
                {step === 'select_plan' && 'ទស្សនាភាពយន្ត និងរឿងដុំគ្រប់ភាគច្បាស់កម្រិតខ្ពស់'}
                {step === 'khqr_payment' && 'ស្កេនទូទាត់ភ្លាមៗជាមួយ ABA ឬ Bakong'}
                {step === 'confirmed' && 'ស្ថានភាពកំពុងរង់ចាំត្រួតពិនិត្យ (Pending)'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="បិទ"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#242424] text-[#a3a3a3] transition-colors hover:bg-[#333333] hover:text-[#f5f5f5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5b400]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="max-h-[82vh] overflow-y-auto p-5 sm:p-6">
          {errorMessage && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-950/30 p-3 text-xs text-red-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* STEP 1: Select Plan */}
          {step === 'select_plan' && (
            <div className="space-y-4">
              {movieContext && (
                <div className="flex items-center gap-3 rounded-2xl border border-[#2a2a2a] bg-[#1d1d1d] p-3.5">
                  <Film className="h-5 w-5 shrink-0 text-[#f5b400]" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-[#a3a3a3]">កំពុងជ្រើសរើសសម្រាប់រឿង៖</p>
                    <p className="truncate text-sm font-semibold text-[#f5f5f5]">
                      {movieContext.title}
                    </p>
                  </div>
                </div>
              )}

              <div className="grid gap-3.5">
                {PAYMENT_PLANS.map((plan) => {
                  const isSelected = selectedPlan.id === plan.id;
                  const isSingleMovie = plan.id === 'single_movie';

                  return (
                    <div
                      key={plan.id}
                      onClick={() => setSelectedPlan(plan)}
                      className={`relative cursor-pointer rounded-2xl border p-4 sm:p-5 transition-all duration-150 ${
                        isSelected
                          ? 'border-[#f5b400] bg-gradient-to-b from-[#241e12] to-[#1a1712] shadow-lg shadow-[#f5b400]/5 ring-1 ring-[#f5b400]'
                          : 'border-[#2a2a2a] bg-[#1c1c1c] hover:border-[#3a3a3a] hover:bg-[#202020]'
                      }`}
                    >
                      {plan.badge && (
                        <div className="absolute right-4 top-4">
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#f5b400] px-2.5 py-0.5 text-[10px] font-bold text-[#121212]">
                            <Sparkles className="h-3 w-3" />
                            {plan.badge}
                          </span>
                        </div>
                      )}

                      <div className="flex items-start justify-between pr-16">
                        <div>
                          <h3 className="text-base font-bold text-[#f5f5f5]">
                            {isSingleMovie && movieContext
                              ? `ទិញរឿង "${movieContext.title}"`
                              : plan.title}
                          </h3>
                          <p className="mt-0.5 text-xs text-[#a3a3a3]">
                            {plan.description}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 flex items-baseline gap-2">
                        <span className="text-2xl font-extrabold text-[#f5b400]">
                          {plan.currency === 'USD'
                            ? `$${plan.amount.toFixed(2)}`
                            : `${plan.amount.toLocaleString()}៛`}
                        </span>
                        {plan.duration_days && (
                          <span className="text-xs text-[#8f8f8f]">/ 30 ថ្ងៃ</span>
                        )}
                      </div>

                      <ul className="mt-3 space-y-1.5 border-t border-white/[0.06] pt-3 text-xs text-[#d1d1d1]">
                        {plan.features.map((feat, idx) => (
                          <li key={idx} className="flex items-center gap-2">
                            <Check className="h-3.5 w-3.5 shrink-0 text-[#f5b400]" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>

                      <div className="mt-4 pt-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectPlan(plan);
                          }}
                          className={`w-full min-h-[44px] rounded-xl font-semibold text-sm transition-all flex items-center justify-center gap-2 ${
                            isSelected
                              ? 'bg-[#f5b400] text-[#121212] hover:bg-[#ffc31f] shadow-md shadow-[#f5b400]/20'
                              : 'bg-[#292929] text-[#f5f5f5] hover:bg-[#333333]'
                          }`}
                        >
                          <span>
                            បន្តទៅទូទាត់{' '}
                            {plan.currency === 'USD'
                              ? `$${plan.amount.toFixed(2)}`
                              : `${plan.amount.toLocaleString()}៛`}
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 2: KHQR Payment Screen */}
          {step === 'khqr_payment' && (
            <div className="space-y-4">
              {/* Amount to pay clearly above QR code */}
              <div className="rounded-2xl border border-[#f5b400]/40 bg-gradient-to-b from-[#281f12] via-[#201a11] to-[#17140e] p-4 text-center shadow-lg">
                <span className="text-xs font-semibold text-[#f5b400]">
                  ចំនួនទឹកប្រាក់ត្រូវបង់ ({selectedPlan.title})
                </span>
                <div className="mt-1 flex items-center justify-center gap-1.5">
                  <span className="text-3xl font-black tracking-tight text-[#f5b400] sm:text-4xl">
                    {formattedAmount}
                  </span>
                </div>
                {movieContext && selectedPlan.plan_type === 'single_movie' && (
                  <p className="mt-1 truncate text-xs text-[#d4d4d4]">
                    សម្រាប់រឿង៖{' '}
                    <span className="font-semibold text-white">
                      {movieContext.title}
                    </span>
                  </p>
                )}
              </div>

              {/* Countdown Timer (2 minutes) */}
              <div className="flex items-center justify-between rounded-xl border border-[#2a2a2a] bg-[#1a1a1a] px-3.5 py-2.5">
                <div className="flex items-center gap-2">
                  <Clock
                    className={`h-4 w-4 ${
                      timeLeft <= 30 ? 'animate-pulse text-red-400' : 'text-[#f5b400]'
                    }`}
                  />
                  <span className="text-xs text-[#a3a3a3]">
                    សុពលភាពស្កេនទូទាត់៖
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`font-mono text-sm font-bold tabular-nums ${
                      timeLeft <= 30 ? 'text-red-400' : 'text-[#f5b400]'
                    }`}
                  >
                    {formatTimer(timeLeft)}
                  </span>
                  {timeLeft === 0 && (
                    <button
                      type="button"
                      onClick={handleResetTimer}
                      className="rounded bg-[#2a2a2a] px-2 py-0.5 text-[11px] font-semibold text-[#f5f5f5] hover:bg-[#333333]"
                    >
                      កំណត់ឡើងវិញ
                    </button>
                  )}
                </div>
              </div>

              {/* Real ABA KHQR Image Display */}
              <div className="overflow-hidden rounded-2xl border border-[#333333] bg-[#ffffff] p-4 text-center shadow-xl">
                <p className="text-xs font-bold text-[#111827] mb-2 tracking-wide uppercase">
                  ABA' PAY · KHQR
                </p>

                {/* Real KHQR Image requested by user */}
                <div className="my-1 flex items-center justify-center">
                  <img
                    src={REAL_KHQR_IMAGE_URL}
                    alt="ABA KHQR"
                    className="w-full max-w-[260px] mx-auto rounded-xl object-contain"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = localPhotoKhqr;
                    }}
                  />
                </div>

                <p className="mt-2.5 text-[11px] text-gray-500 font-medium">
                  ស្កេនទូទាត់ជាមួយគ្រប់កម្មវិធីធនាគារ (ABA, Bakong, ACLEDA, Wing...)
                </p>
              </div>

              {/* Account Numbers with Copy Buttons */}
              <div className="space-y-2 rounded-2xl border border-[#2c2c2c] bg-[#1a1a1a] p-3.5">
                <div className="text-xs font-semibold text-[#a3a3a3] mb-1">
                  ព័ត៌មានគណនីផ្ទេរប្រាក់ (ABA Bank)
                </div>

                {/* Account Name */}
                <div className="flex items-center justify-between border-b border-[#262626] pb-2 text-xs">
                  <span className="text-[#8f8f8f]">ឈ្មោះគណនី៖</span>
                  <span className="font-bold text-[#f5f5f5]">
                    {PAYMENT_DETAILS.accountName}
                  </span>
                </div>

                {/* USD Account */}
                <div
                  className={`flex items-center justify-between rounded-xl px-3 py-2 transition-colors ${
                    selectedPlan.currency === 'USD'
                      ? 'bg-[#f5b400]/10 border border-[#f5b400]/30'
                      : 'bg-[#222222]'
                  }`}
                >
                  <div>
                    <span className="text-[11px] font-medium text-[#a3a3a3]">
                      គណនី USD៖{' '}
                    </span>
                    <span className="font-mono text-sm font-bold text-[#f5f5f5]">
                      {PAYMENT_DETAILS.usdAccount}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyAccount('usd', PAYMENT_DETAILS.usdAccount)
                    }
                    className="flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#2e2e2e] px-2.5 text-xs font-semibold text-[#f5f5f5] hover:bg-[#383838]"
                  >
                    {copiedType === 'usd' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        <span className="text-emerald-400">បានចម្លង</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>ចម្លង</span>
                      </>
                    )}
                  </button>
                </div>

                {/* KHR Account */}
                <div
                  className={`flex items-center justify-between rounded-xl px-3 py-2 transition-colors ${
                    selectedPlan.currency === 'KHR'
                      ? 'bg-[#f5b400]/10 border border-[#f5b400]/30'
                      : 'bg-[#222222]'
                  }`}
                >
                  <div>
                    <span className="text-[11px] font-medium text-[#a3a3a3]">
                      គណនី KHR៖{' '}
                    </span>
                    <span className="font-mono text-sm font-bold text-[#f5f5f5]">
                      {PAYMENT_DETAILS.khrAccount}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyAccount('khr', PAYMENT_DETAILS.khrAccount)
                    }
                    className="flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#2e2e2e] px-2.5 text-xs font-semibold text-[#f5f5f5] hover:bg-[#383838]"
                  >
                    {copiedType === 'khr' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        <span className="text-emerald-400">បានចម្លង</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>ចម្លង</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Telegram Support Contact Option */}
              <div className="flex items-center justify-between rounded-xl border border-[#2a2a2a] bg-[#181818] p-3 text-xs">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0088cc]/15 text-[#29b6f6]">
                    <MessageCircle className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="font-semibold text-[#f5f5f5]">
                      ត្រូវការជំនួយពេលទូទាត់?
                    </span>
                    <p className="text-[11px] text-[#8f8f8f]">
                      ទាក់ទង Admin តាម Telegram (@{SUPPORT_TELEGRAM_USERNAME})
                    </p>
                  </div>
                </div>
                <a
                  href={SUPPORT_TELEGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => triggerHaptic('light')}
                  className="flex items-center gap-1 rounded-lg border border-[#3a3a3a] bg-[#222222] px-2.5 py-1.5 text-xs font-semibold text-[#f5f5f5] hover:border-[#f5b400]/50 hover:bg-[#282828]"
                >
                  <span>ឆាត</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              {/* Inline User Registration (Name, Phone, Email) */}
              <div className="space-y-2.5 rounded-2xl border border-[#2c2c2c] bg-[#1a1a1a] p-3.5 text-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-semibold text-[#f5f5f5]">
                    <User className="h-3.5 w-3.5 text-[#f5b400]" />
                    <span>ព័ត៌មានអ្នកបង់ប្រាក់ (សម្រាប់ផ្ទៀងផ្ទាត់)</span>
                  </div>
                  <span className="text-[10px] text-[#8f8f8f]">
                    {payerPhone || payerEmail ? '✓ បានបំពេញ' : 'ស្រេចចិត្ត / ផ្ទៀងផ្ទាត់'}
                  </span>
                </div>

                <div className="space-y-2">
                  <div>
                    <label className="block text-[11px] text-[#a3a3a3] mb-1">
                      ឈ្មោះបង្ហាញ (Display Name)៖
                    </label>
                    <input
                      type="text"
                      placeholder="ឈ្មោះរបស់អ្នក"
                      value={payerName}
                      onChange={(e) => setPayerName(e.target.value)}
                      className="w-full h-9 rounded-xl border border-[#333333] bg-[#121212] px-3 text-xs text-white placeholder-[#666] focus:border-[#f5b400] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] text-[#a3a3a3] mb-1 flex items-center gap-1">
                        <Phone className="h-3 w-3 text-[#f5b400]" />
                        <span>លេខទូរស័ព្ទ (Phone)៖</span>
                      </label>
                      <input
                        type="tel"
                        placeholder="012 345 678"
                        value={payerPhone}
                        onChange={(e) => setPayerPhone(e.target.value)}
                        className="w-full h-9 rounded-xl border border-[#333333] bg-[#121212] px-3 text-xs text-white placeholder-[#666] focus:border-[#f5b400] focus:outline-none font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-[#a3a3a3] mb-1 flex items-center gap-1">
                        <Mail className="h-3 w-3 text-[#f5b400]" />
                        <span>អ៊ីមែល (Email)៖</span>
                      </label>
                      <input
                        type="email"
                        placeholder="you@gmail.com"
                        value={payerEmail}
                        onChange={(e) => setPayerEmail(e.target.value)}
                        className="w-full h-9 rounded-xl border border-[#333333] bg-[#121212] px-3 text-xs text-white placeholder-[#666] focus:border-[#f5b400] focus:outline-none font-mono"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Buttons: Confirm Payment, Download QR, Cancel */}
              <div className="space-y-2.5 pt-1">
                {/* 1. Confirm Payment Button */}
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleConfirmPayment}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#f5b400] px-4 text-sm font-bold text-[#121212] shadow-lg shadow-[#f5b400]/20 transition-all hover:bg-[#ffc31f] active:scale-[0.99] disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>កំពុងបញ្ជាក់ការបង់ប្រាក់...</span>
                    </>
                  ) : (
                    <>
                      <Check className="h-4 w-4 stroke-[3]" />
                      <span>បញ្ជាក់ថាបានបង់ប្រាក់</span>
                    </>
                  )}
                </button>

                {/* 2. Download QR Button */}
                <button
                  type="button"
                  onClick={handleDownloadQr}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#3a3a3a] bg-[#222222] px-4 text-xs sm:text-sm font-semibold text-[#f5f5f5] transition-colors hover:border-[#f5b400]/60 hover:bg-[#282828]"
                >
                  <Download className="h-4 w-4 text-[#f5b400]" />
                  <span>ទាញយក KHQR</span>
                </button>

                {/* 3. Cancel Button */}
                <button
                  type="button"
                  onClick={onClose}
                  className="flex min-h-[42px] w-full items-center justify-center rounded-xl bg-transparent px-4 text-xs sm:text-sm font-medium text-[#a3a3a3] transition-colors hover:text-[#f5f5f5]"
                >
                  <span>បោះបង់</span>
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: SUCCESS / PENDING CONFIRMATION SCREEN */}
          {step === 'confirmed' && (
            <div className="py-2 text-center space-y-5 animate-fadeIn">
              {/* Green checkmark / clock icon */}
              <div className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/15 border-2 border-emerald-500/40 text-emerald-400 shadow-lg shadow-emerald-500/10">
                <Check className="h-8 w-8 stroke-[3]" />
                <div className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-[#181818] border border-amber-400 text-amber-400">
                  <Clock className="h-3.5 w-3.5" />
                </div>
              </div>

              <div>
                <h3 className="text-xl font-extrabold text-[#f5f5f5]">
                  បានបញ្ជូនការបញ្ជាក់រួចរាល់!
                </h3>
                <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#c4c4c4] max-w-sm mx-auto">
                  សូមរង់ចាំ Admin ត្រួតពិនិត្យប្រតិបត្តិការ ABA KHQR និងបើកសិទ្ធិជូនក្នុងពេលឆាប់ៗ។
                </p>
              </div>

              {/* Order summary card */}
              <div className="rounded-2xl border border-[#2c2c2c] bg-[#1a1a1a] p-4 text-left text-xs space-y-2.5 shadow-inner">
                {/* Status Badge */}
                <div className="flex items-center justify-between border-b border-[#262626] pb-2">
                  <span className="text-[#8f8f8f]">ស្ថានភាព (Status)៖</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 font-bold text-amber-400 border border-amber-500/30">
                    <Clock className="h-3 w-3" />
                    <span>កំពុងរង់ចាំត្រួតពិនិត្យ (Pending)</span>
                  </span>
                </div>

                {/* Reference ID */}
                <div className="flex items-center justify-between">
                  <span className="text-[#8f8f8f]">លេខកូដបញ្ជាទិញ (Order Ref)៖</span>
                  <span className="font-mono font-bold text-[#f5f5f5]">
                    {orderReferenceId || 'N/A'}
                  </span>
                </div>

                {/* Plan */}
                <div className="flex items-center justify-between">
                  <span className="text-[#8f8f8f]">គម្រោង (Plan)៖</span>
                  <span className="font-semibold text-[#f5f5f5]">
                    {selectedPlan.title}
                  </span>
                </div>

                {/* Amount */}
                <div className="flex items-center justify-between">
                  <span className="text-[#8f8f8f]">ចំនួនទឹកប្រាក់ (Amount)៖</span>
                  <span className="font-extrabold text-[#f5b400] text-sm">
                    {formattedAmount}
                  </span>
                </div>

                {/* Movie (if single movie) */}
                {movieContext && selectedPlan.plan_type === 'single_movie' && (
                  <div className="flex items-center justify-between">
                    <span className="text-[#8f8f8f]">ភាពយន្ត (Movie)៖</span>
                    <span className="font-semibold text-[#f5f5f5] truncate max-w-[180px]">
                      {movieContext.title}
                    </span>
                  </div>
                )}

                {/* Contact info if provided */}
                {(payerPhone || payerEmail) && (
                  <div className="flex items-center justify-between">
                    <span className="text-[#8f8f8f]">ទំនាក់ទំនង (Contact)៖</span>
                    <span className="font-mono text-white font-medium">
                      {[payerPhone, payerEmail].filter(Boolean).join(' · ')}
                    </span>
                  </div>
                )}

                {/* Account */}
                <div className="flex items-center justify-between border-t border-[#262626] pt-2 text-[#8f8f8f]">
                  <span>ផ្ញើទៅកាន់៖</span>
                  <span className="text-white font-medium">
                    {PAYMENT_DETAILS.accountName} (ABA KHQR)
                  </span>
                </div>
              </div>

              {/* Action Buttons: ផ្ញើវិក្កយបត្រតាម Telegram, មើលប្រវត្តិទូទាត់ & ត្រឡប់ទៅទំព័រដើម */}
              <div className="space-y-2.5 pt-2">
                {/* 1. Send receipt to Telegram Support */}
                <a
                  href={getTelegramSupportPaymentUrl(
                    orderReferenceId,
                    selectedPlan.title,
                    formattedAmount
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => triggerHaptic('medium')}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0088cc] px-5 text-sm font-bold text-white shadow-lg shadow-[#0088cc]/20 transition-all hover:bg-[#0099e6] active:scale-[0.99]"
                >
                  <Send className="h-4 w-4" />
                  <span>ផ្ញើវិក្កយបត្រទៅ Telegram (@{SUPPORT_TELEGRAM_USERNAME})</span>
                  <ExternalLink className="h-3.5 w-3.5 opacity-80" />
                </a>

                {/* 2. View Payment History */}
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    window.dispatchEvent(new Event('payment_updated'));
                    onClose();
                    onNavigateToSettings?.();
                  }}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#f5b400] px-5 text-sm font-bold text-[#121212] transition-colors hover:bg-[#ffc31f]"
                >
                  <span>មើលប្រវត្តិទូទាត់</span>
                </button>

                {/* 3. Return Home */}
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    onClose();
                    onNavigateHome?.();
                  }}
                  className="flex min-h-[42px] w-full items-center justify-center rounded-xl border border-[#333333] bg-[#222222] px-4 text-xs sm:text-sm font-semibold text-[#d4d4d4] transition-colors hover:bg-[#2c2c2c] hover:text-white"
                >
                  <span>ត្រឡប់ទៅទំព័រដើម</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
