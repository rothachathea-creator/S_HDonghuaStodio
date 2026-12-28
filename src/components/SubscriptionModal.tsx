import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Clock,
  Copy,
  Crown,
  Download,
  Film,
  Loader2,
  Maximize2,
  QrCode,
  Sparkles,
  X,
} from 'lucide-react';
import khqrImage from '../assets/images/khqr.png';
import khqrFullImage from '../assets/images/khqr-full.jpg';
import type { Movie } from '../data/movies';
import { supabaseClient } from '../lib/supabase';
import {
  getTelegramWebApp,
  showTelegramAlert,
  triggerHaptic,
  type TelegramUser,
} from '../types/telegram';

export interface PaymentPlan {
  id: 'vip_monthly' | 'single_movie';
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
  accountName: 'SOKHORN TENG (ABA KHQR)',
  displayName: 'SOKHORN TENG',
  khrAccount: '012 509 856',
  usdAccount: '086 795 995',
  khqrImageUrl:
    (import.meta.env.VITE_KHQR_IMAGE_URL as string | undefined) ||
    khqrImage,
  khqrFullImageUrl:
    (import.meta.env.VITE_KHQR_FULL_IMAGE_URL as string | undefined) ||
    khqrFullImage,
};

export const PAYMENT_PLANS: PaymentPlan[] = [
  {
    id: 'vip_monthly',
    title: 'ជាវគម្រោងសមាជិក (VIP)',
    subtitle: '$1.25 / 30 ថ្ងៃ',
    currency: 'USD',
    amount: 1.25,
    duration_days: 30,
    badge: 'ពេញនិយម',
    description: 'ទស្សនាភាពយន្ត VIP ទាំងអស់គ្មានដែនកំណត់រយៈពេល 30 ថ្ងៃ',
    features: [
      'ទស្សនាភាពយន្ត VIP ទាំងអស់គ្មានដែនកំណត់',
      'គុណភាពច្បាស់កម្រិត HD / FHD',
      'រហ័ស មិនមានការរំខាន',
      'សុពលភាព 30 ថ្ងៃគត់',
    ],
  },
  {
    id: 'single_movie',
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
  defaultPlanId?: 'vip_monthly' | 'single_movie' | null;
  onPaymentSuccess?: (plan: PaymentPlan) => void;
}

type ModalStep = 'select_plan' | 'khqr_payment' | 'confirmed';

export function SubscriptionModal({
  isOpen,
  onClose,
  movieContext = null,
  defaultPlanId = null,
  onPaymentSuccess,
}: SubscriptionModalProps) {
  const [step, setStep] = useState<ModalStep>('select_plan');
  const [selectedPlan, setSelectedPlan] = useState<PaymentPlan>(PAYMENT_PLANS[0]);
  const [copiedType, setCopiedType] = useState<'khr' | 'usd' | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(120); // 2-minute countdown timer (120 seconds)
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmedTime, setConfirmedTime] = useState<string>('');
  const [qrViewMode, setQrViewMode] = useState<'focused' | 'full'>('focused');
  const [isZoomed, setIsZoomed] = useState<boolean>(false);

  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Initialize or reset modal state when opened
  useEffect(() => {
    if (!isOpen) {
      setStep('select_plan');
      setTimeLeft(120);
      setIsSubmitting(false);
      setErrorMessage(null);
      setQrViewMode('focused');
      setIsZoomed(false);
      return;
    }

    if (defaultPlanId) {
      const found = PAYMENT_PLANS.find((p) => p.id === defaultPlanId);
      if (found) {
        setSelectedPlan(found);
        setStep('khqr_payment');
      }
    } else {
      setStep('select_plan');
    }
    setTimeLeft(120);
  }, [isOpen, defaultPlanId]);

  // 2-minute countdown timer for KHQR payment step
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
      // Fallback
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

  // Generate downloadable QR card canvas or download real ABA KHQR image
  const handleDownloadQr = async () => {
    triggerHaptic('medium');

    const downloadUrl =
      qrViewMode === 'focused'
        ? (PAYMENT_DETAILS.khqrImageUrl || PAYMENT_DETAILS.khqrFullImageUrl)
        : (PAYMENT_DETAILS.khqrFullImageUrl || PAYMENT_DETAILS.khqrImageUrl);

    const isCustomUrl =
      Boolean(downloadUrl) &&
      downloadUrl.trim() !== '' &&
      downloadUrl.trim() !== '[PASTE_YOUR_KHQR_URL_HERE]';

    if (isCustomUrl) {
      const fileName =
        qrViewMode === 'focused'
          ? `ABA_KHQR_${PAYMENT_DETAILS.displayName}_QR_${selectedPlan.amount}.png`
          : `ABA_KHQR_${PAYMENT_DETAILS.displayName}_Full_${selectedPlan.amount}.jpg`;

      try {
        const response = await fetch(downloadUrl);
        const blob = await response.blob();
        const blobUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
        return;
      } catch {
        // Fallback for non-fetchable urls
        const link = document.createElement('a');
        link.href = downloadUrl;
        link.target = '_blank';
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        return;
      }
    }

    // Otherwise, generate a clean ABA KHQR image on canvas and download
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 760;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 600, 760);

    // ABA Brand Header
    ctx.fillStyle = '#003E5C';
    ctx.fillRect(0, 0, 600, 110);

    // Header Red Accent (KHQR Ribbon)
    ctx.fillStyle = '#E1251B';
    ctx.fillRect(0, 106, 600, 8);

    // ABA Text Logo
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText("ABA' PAY", 40, 68);

    // KHQR Tag
    ctx.fillStyle = '#E1251B';
    ctx.beginPath();
    ctx.roundRect(460, 35, 100, 44, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('KHQR', 480, 64);

    // Merchant / Account Name
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(PAYMENT_DETAILS.displayName, 300, 175);

    // Amount Display
    ctx.fillStyle = '#E1251B';
    ctx.font = 'bold 38px sans-serif';
    ctx.fillText(formattedAmount, 300, 225);

    ctx.fillStyle = '#6B7280';
    ctx.font = '16px sans-serif';
    ctx.fillText(selectedPlan.title, 300, 255);

    // Draw stylized QR Frame
    ctx.fillStyle = '#F9FAFB';
    ctx.beginPath();
    ctx.roundRect(140, 280, 320, 320, 16);
    ctx.fill();
    ctx.strokeStyle = '#E5E7EB';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Draw QR pattern simulation with finder patterns
    ctx.fillStyle = '#111827';
    const drawFinder = (x: number, y: number) => {
      ctx.fillRect(x, y, 64, 64);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + 10, y + 10, 44, 44);
      ctx.fillStyle = '#111827';
      ctx.fillRect(x + 20, y + 20, 24, 24);
    };

    drawFinder(170, 310);
    drawFinder(366, 310);
    drawFinder(170, 506);

    // Central KHQR Bakong Heart Symbol
    ctx.fillStyle = '#E1251B';
    ctx.beginPath();
    ctx.roundRect(275, 415, 50, 50, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('KHQR', 300, 445);

    // Random QR modules for authentic visual representation
    ctx.fillStyle = '#1F2937';
    for (let row = 0; row < 18; row++) {
      for (let col = 0; col < 18; col++) {
        const px = 180 + col * 13.5;
        const py = 320 + row * 13.5;
        // Skip corner finder areas and center emblem
        if (
          (px < 240 && py < 380) ||
          (px > 350 && py < 380) ||
          (px < 240 && py > 490) ||
          (px > 265 && px < 335 && py > 405 && py < 475)
        ) {
          continue;
        }
        if ((row * 7 + col * 13 + row * col) % 3 === 0) {
          ctx.fillRect(px, py, 11, 11);
        }
      }
    }

    // Accounts section
    ctx.textAlign = 'center';
    ctx.fillStyle = '#374151';
    ctx.font = '15px sans-serif';
    ctx.fillText(`KHR: ${PAYMENT_DETAILS.khrAccount}   |   USD: ${PAYMENT_DETAILS.usdAccount}`, 300, 640);

    // Footer instruction
    ctx.fillStyle = '#9CA3AF';
    ctx.font = '14px sans-serif';
    ctx.fillText('ស្កេនទូទាត់ជាមួយគ្រប់កម្មវិធីធនាគារ (Bakong, ABA...)', 300, 680);

    // Trigger download
    const link = document.createElement('a');
    link.download = `ABA_KHQR_${PAYMENT_DETAILS.displayName}_${selectedPlan.amount}.png`;
    link.href = canvas.toDataURL('image/png');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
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

    const paymentRecord = {
      telegram_id: tgUser?.id ? String(tgUser.id) : null,
      plan_type: selectedPlan.id,
      amount: selectedPlan.amount,
      currency: selectedPlan.currency,
      duration_days: selectedPlan.duration_days,
      movie_id: movieContext?.id ? String(movieContext.id) : null,
      status: 'pending',
      payment_method: 'KHQR',
      created_at: nowIso,
    };

    // 1. Record pending payment in Supabase payments table
    if (supabaseClient) {
      try {
        const { error } = await supabaseClient
          .from('payments')
          .insert([paymentRecord]);

        if (error) {
          console.warn('Supabase payments insert warning:', error);
          // If RLS or permission error occurs, we still preserve the pending state in localStorage
        }
      } catch (err) {
        console.warn('Supabase payments insert error:', err);
      }
    }

    // 2. Persist in local storage so the Telegram Mini App remembers the pending payment state
    try {
      const storedRaw = localStorage.getItem('khmer_movie_pending_payments');
      const stored = storedRaw ? (JSON.parse(storedRaw) as unknown[]) : [];
      stored.push({
        ...paymentRecord,
        id: `pending_${Date.now()}`,
      });
      localStorage.setItem('khmer_movie_pending_payments', JSON.stringify(stored));
    } catch {
      // Ignore local storage quota errors
    }

    // 3. Notify the admin via Netlify Function /.netlify/functions/notify-payment
    try {
      await fetch('/.netlify/functions/notify-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: tgUser?.id,
          username: tgUser?.username,
          fullName: tgUser
            ? `${tgUser.first_name || ''} ${tgUser.last_name || ''}`.trim()
            : 'Guest',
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
      console.warn('notify-payment call warning:', err);
    }

    setIsSubmitting(false);
    setConfirmedTime(new Date().toLocaleTimeString('km-KH'));
    setStep('confirmed');

    // Notify user via Telegram Alert or in-app
    showTelegramAlert('សូមរង់ចាំ Admin ត្រួតពិនិត្យ និងបើកសិទ្ធិជូន');

    if (onPaymentSuccess) {
      onPaymentSuccess(selectedPlan);
    }
  };

  if (!isOpen) return null;

  const rawUrl = PAYMENT_DETAILS.khqrImageUrl?.trim() || '';
  const hasValidCustomImageUrl =
    rawUrl !== '' &&
    rawUrl !== '[PASTE_YOUR_KHQR_URL_HERE]';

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
                {step === 'select_plan' && 'ជ្រើសរើសគម្រោងសមាជិក'}
                {step === 'khqr_payment' && 'ការទូទាត់តាម ABA KHQR'}
                {step === 'confirmed' && 'បានកត់ត្រាការបង់ប្រាក់'}
              </h2>
              <p className="text-xs text-[#a3a3a3]">
                {step === 'select_plan' && 'ទស្សនាភាពយន្ត និងរឿងដុំគ្រប់ភាគច្បាស់កម្រិតខ្ពស់'}
                {step === 'khqr_payment' && 'ស្កេនទូទាត់ភ្លាមៗជាមួយ ABA ឬ Bakong'}
                {step === 'confirmed' && 'ស្ថានភាពរង់ចាំការត្រួតពិនិត្យ (Pending)'}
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
                          {plan.currency === 'USD' ? `$${plan.amount.toFixed(2)}` : `${plan.amount.toLocaleString()}៛`}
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
                          <span>បន្តទៅទូទាត់ {plan.currency === 'USD' ? `$${plan.amount.toFixed(2)}` : `${plan.amount.toLocaleString()}៛`}</span>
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
              <div className="rounded-2xl border border-[#f5b400]/30 bg-gradient-to-b from-[#251e12] to-[#1c1812] p-4 text-center shadow-lg">
                <span className="text-xs font-medium text-[#c4a15a]">
                  ចំនួនទឹកប្រាក់ត្រូវបង់ ({selectedPlan.title})
                </span>
                <div className="mt-1 flex items-center justify-center gap-1.5">
                  <span className="text-3xl font-black tracking-tight text-[#f5b400] sm:text-4xl">
                    {formattedAmount}
                  </span>
                </div>
                {movieContext && selectedPlan.id === 'single_movie' && (
                  <p className="mt-1 truncate text-xs text-[#d4d4d4]">
                    សម្រាប់រឿង៖ <span className="font-semibold text-white">{movieContext.title}</span>
                  </p>
                )}
              </div>

              {/* Countdown Timer (2 minutes) */}
              <div className="flex items-center justify-between rounded-xl border border-[#2a2a2a] bg-[#1a1a1a] px-3.5 py-2.5">
                <div className="flex items-center gap-2">
                  <Clock
                    className={`h-4 w-4 ${timeLeft <= 30 ? 'animate-pulse text-red-400' : 'text-[#f5b400]'}`}
                  />
                  <span className="text-xs text-[#a3a3a3]">សុពលភាពស្កេនទូទាត់៖</span>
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

              {/* ABA KHQR Card Display */}
              <div className="overflow-hidden rounded-2xl border border-[#333333] bg-[#ffffff] text-[#121212] shadow-xl">
                {/* ABA Red KHQR Header */}
                <div className="bg-[#003E5C] px-3.5 sm:px-4 py-3 flex items-center justify-between text-white border-b-4 border-[#E1251B]">
                  <div className="flex items-center gap-2">
                    <span className="text-base sm:text-lg font-black tracking-wider">ABA' PAY</span>
                  </div>
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    {/* View Switcher: QR Code vs Full Poster */}
                    <div className="flex items-center rounded-lg bg-black/25 p-0.5 text-[11px] font-semibold text-white/90">
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          setQrViewMode('focused');
                        }}
                        className={`flex items-center gap-1 rounded-md px-2 py-0.5 transition-colors ${
                          qrViewMode === 'focused'
                            ? 'bg-[#f5b400] text-[#121212] shadow-xs'
                            : 'text-white/80 hover:text-white'
                        }`}
                      >
                        <QrCode className="h-3 w-3" />
                        <span>QR កូដ</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          setQrViewMode('full');
                        }}
                        className={`flex items-center gap-1 rounded-md px-2 py-0.5 transition-colors ${
                          qrViewMode === 'full'
                            ? 'bg-[#f5b400] text-[#121212] shadow-xs'
                            : 'text-white/80 hover:text-white'
                        }`}
                      >
                        <span>ផ្ទាំង ABA ពេញ</span>
                      </button>
                    </div>

                    <div className="rounded bg-[#E1251B] px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-xs font-bold tracking-widest text-white shadow-sm">
                      KHQR
                    </div>
                  </div>
                </div>

                {/* Card Inner */}
                <div className="p-4 sm:p-5 flex flex-col items-center text-center">
                  {/* Account Name */}
                  <h4 className="text-base sm:text-lg font-extrabold text-[#111827]">
                    {PAYMENT_DETAILS.displayName}
                  </h4>
                  <span className="mt-0.5 text-xs font-medium text-gray-500">
                    {PAYMENT_DETAILS.accountName}
                  </span>

                  {/* QR Image Area */}
                  <div className="mt-3 flex items-center justify-center rounded-2xl border border-gray-200 bg-gray-50 p-2 sm:p-3 shadow-inner max-w-full">
                    {hasValidCustomImageUrl ? (
                      qrViewMode === 'focused' ? (
                        <div
                          className="group relative cursor-pointer"
                          onClick={() => {
                            triggerHaptic('light');
                            setIsZoomed(true);
                          }}
                          title="ចុចដើម្បីពង្រីក"
                        >
                          <img
                            src={PAYMENT_DETAILS.khqrImageUrl}
                            alt="ABA KHQR - SOKHORN TENG"
                            className="h-56 w-56 sm:h-60 sm:w-60 object-contain rounded-xl bg-white p-1.5 shadow-sm transition-transform duration-150 group-hover:scale-102"
                          />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              triggerHaptic('light');
                              setIsZoomed(true);
                            }}
                            className="absolute bottom-2 right-2 flex items-center gap-1 rounded-lg bg-black/75 px-2 py-1 text-[11px] font-medium text-white shadow-md backdrop-blur-xs transition hover:bg-black"
                            aria-label="ពង្រីក QR"
                          >
                            <Maximize2 className="h-3 w-3 text-[#f5b400]" />
                            <span>ពង្រីក</span>
                          </button>
                        </div>
                      ) : (
                        <div
                          className="group relative cursor-pointer flex justify-center"
                          onClick={() => {
                            triggerHaptic('light');
                            setIsZoomed(true);
                          }}
                          title="ចុចដើម្បីពង្រីក"
                        >
                          <img
                            src={PAYMENT_DETAILS.khqrFullImageUrl}
                            alt="ABA Bank KHQR Standee - SOKHORN TENG"
                            className="max-h-72 w-auto object-contain rounded-xl shadow-md transition-transform duration-150 group-hover:scale-102"
                          />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              triggerHaptic('light');
                              setIsZoomed(true);
                            }}
                            className="absolute bottom-2 right-2 flex items-center gap-1 rounded-lg bg-black/75 px-2 py-1 text-[11px] font-medium text-white shadow-md backdrop-blur-xs transition hover:bg-black"
                            aria-label="ពង្រីកផ្ទាំងពេញ"
                          >
                            <Maximize2 className="h-3 w-3 text-[#f5b400]" />
                            <span>ពង្រីក</span>
                          </button>
                        </div>
                      )
                    ) : (
                      /* High Quality Visual Authentic KHQR Pattern with Bakong Center */
                      <div className="relative flex h-52 w-52 flex-col items-center justify-center rounded-xl bg-white p-2 border border-gray-200 shadow-sm">
                        {/* Finder corners */}
                        <div className="absolute top-2 left-2 h-11 w-11 rounded-md border-4 border-[#111827] flex items-center justify-center">
                          <div className="h-5 w-5 bg-[#111827] rounded-sm" />
                        </div>
                        <div className="absolute top-2 right-2 h-11 w-11 rounded-md border-4 border-[#111827] flex items-center justify-center">
                          <div className="h-5 w-5 bg-[#111827] rounded-sm" />
                        </div>
                        <div className="absolute bottom-2 left-2 h-11 w-11 rounded-md border-4 border-[#111827] flex items-center justify-center">
                          <div className="h-5 w-5 bg-[#111827] rounded-sm" />
                        </div>

                        {/* Geometric QR simulation */}
                        <div className="grid grid-cols-12 gap-1 opacity-80">
                          {Array.from({ length: 144 }).map((_, i) => {
                            // Leave finder corners and center clear
                            const row = Math.floor(i / 12);
                            const col = i % 12;
                            const isCorner =
                              (row < 4 && col < 4) ||
                              (row < 4 && col > 7) ||
                              (row > 7 && col < 4);
                            const isCenter = row >= 4 && row <= 7 && col >= 4 && col <= 7;
                            if (isCorner || isCenter) return <div key={i} className="h-2 w-2" />;
                            const fill = (row * 3 + col * 5 + i) % 2 === 0;
                            return (
                              <div
                                key={i}
                                className={`h-2 w-2 rounded-xs ${fill ? 'bg-[#111827]' : 'bg-transparent'}`}
                              />
                            );
                          })}
                        </div>

                        {/* Bakong KHQR Center Emblem */}
                        <div className="absolute inset-0 m-auto flex h-10 w-10 items-center justify-center rounded-lg bg-[#E1251B] text-white shadow-md">
                          <span className="text-[10px] font-black tracking-tighter">KHQR</span>
                        </div>
                      </div>
                    )}
                  </div>

                  <p className="mt-2.5 text-[11px] text-gray-500 font-medium">
                    ស្កេនទូទាត់ជាមួយគ្រប់កម្មវិធីធនាគារ (ABA, Bakong, ACLEDA, Wing...)
                  </p>
                </div>
              </div>

              {/* Account Numbers with Copy Buttons */}
              <div className="space-y-2 rounded-2xl border border-[#2c2c2c] bg-[#1a1a1a] p-3.5">
                <div className="text-xs font-semibold text-[#a3a3a3] mb-1">
                  ព័ត៌មានគណនីផ្ទេរប្រាក់ (ABA Bank)
                </div>

                {/* Account Name */}
                <div className="flex items-center justify-between border-b border-[#262626] pb-2 text-xs">
                  <span className="text-[#8f8f8f]">ឈ្មោះគណនី៖</span>
                  <span className="font-semibold text-[#f5f5f5]">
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
                    <span className="text-[11px] font-medium text-[#a3a3a3]">គណនី USD៖ </span>
                    <span className="font-mono text-sm font-bold text-[#f5f5f5]">
                      {PAYMENT_DETAILS.usdAccount}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyAccount('usd', PAYMENT_DETAILS.usdAccount)}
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
                    <span className="text-[11px] font-medium text-[#a3a3a3]">គណនី KHR៖ </span>
                    <span className="font-mono text-sm font-bold text-[#f5f5f5]">
                      {PAYMENT_DETAILS.khrAccount}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyAccount('khr', PAYMENT_DETAILS.khrAccount)}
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

              {/* Action Buttons: Download QR, Confirm Payment, Cancel */}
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

          {/* STEP 3: Confirmed State */}
          {step === 'confirmed' && (
            <div className="py-2 text-center space-y-5">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
                <Check className="h-8 w-8 stroke-[3]" />
              </div>

              <div>
                <h3 className="text-xl font-bold text-[#f5f5f5]">
                  សូមរង់ចាំ Admin ត្រួតពិនិត្យ និងបើកសិទ្ធិជូន
                </h3>
                <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#b3b3b3] max-w-sm mx-auto">
                  យើងបានកត់ត្រាសំណើបង់ប្រាក់របស់អ្នកក្នុងប្រព័ន្ធរួចរាល់។ Admin នឹងផ្ទៀងផ្ទាត់ប្រតិបត្តិការ ABA KHQR និងបើកសិទ្ធិជូនអ្នកក្នុងពេលឆាប់ៗនេះ។
                </p>
              </div>

              {/* Payment Summary Box */}
              <div className="rounded-2xl border border-[#2c2c2c] bg-[#1a1a1a] p-4 text-left text-xs space-y-2.5">
                <div className="flex items-center justify-between border-b border-[#262626] pb-2">
                  <span className="text-[#8f8f8f]">ស្ថានភាព (Status)៖</span>
                  <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 font-semibold text-amber-400 border border-amber-500/30">
                    កំពុងរង់ចាំ (Pending)
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#8f8f8f]">គម្រោង (Plan)៖</span>
                  <span className="font-semibold text-[#f5f5f5]">{selectedPlan.title}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#8f8f8f]">ចំនួនទឹកប្រាក់ (Amount)៖</span>
                  <span className="font-bold text-[#f5b400] text-sm">{formattedAmount}</span>
                </div>
                {movieContext && selectedPlan.id === 'single_movie' && (
                  <div className="flex items-center justify-between">
                    <span className="text-[#8f8f8f]">ភាពយន្ត (Movie)៖</span>
                    <span className="font-semibold text-[#f5f5f5] truncate max-w-[200px]">
                      {movieContext.title}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-[#8f8f8f]">គណនីទទួល (To)៖</span>
                  <span className="text-[#f5f5f5]">{PAYMENT_DETAILS.accountName}</span>
                </div>
                {confirmedTime && (
                  <div className="flex items-center justify-between text-[#8f8f8f] pt-1 border-t border-[#262626]">
                    <span>ម៉ោងកត់ត្រា៖</span>
                    <span>{confirmedTime}</span>
                  </div>
                )}
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex min-h-[46px] w-full items-center justify-center rounded-xl bg-[#f5b400] px-5 text-sm font-semibold text-[#121212] transition-colors hover:bg-[#ffc31f]"
                >
                  <span>យល់ព្រម</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Fullscreen Zoom Modal for High-Resolution ABA KHQR View */}
      {isZoomed && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/90 p-4 sm:p-6 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          onClick={() => setIsZoomed(false)}
        >
          <div
            className="relative flex max-h-[92vh] max-w-md w-full flex-col items-center justify-center rounded-3xl border border-[#333333] bg-[#1a1a1a] p-4 sm:p-5 text-[#f5f5f5] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex w-full items-center justify-between pb-3 border-b border-[#2a2a2a]">
              <div className="flex items-center gap-2">
                <div className="h-2.5 w-2.5 rounded-full bg-[#f5b400]" />
                <h3 className="text-sm sm:text-base font-bold text-white">
                  {qrViewMode === 'full' ? 'ផ្ទាំង ABA KHQR ផ្លូវការ' : 'ABA KHQR (SOKHORN TENG)'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsZoomed(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#2a2a2a] text-[#a3a3a3] hover:bg-[#333333] hover:text-white"
                aria-label="បិទ"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Image display */}
            <div className="my-4 flex max-h-[58vh] w-full items-center justify-center overflow-auto rounded-2xl bg-white p-2 sm:p-3">
              <img
                src={qrViewMode === 'full' ? PAYMENT_DETAILS.khqrFullImageUrl : PAYMENT_DETAILS.khqrImageUrl}
                alt="ABA KHQR Large View"
                className="max-h-[54vh] w-auto object-contain rounded-xl"
              />
            </div>

            {/* Info and Actions */}
            <div className="w-full space-y-3">
              <div className="flex items-center justify-between rounded-xl bg-[#242424] px-3 py-2 text-xs text-[#a3a3a3]">
                <span>ចំនួនត្រូវបង់៖ <strong className="text-[#f5b400] text-sm">{formattedAmount}</strong></span>
                <span>USD: <strong className="text-white font-mono">{PAYMENT_DETAILS.usdAccount}</strong></span>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleDownloadQr}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#f5b400] py-2.5 text-xs sm:text-sm font-bold text-[#121212] transition hover:bg-[#ffc31f]"
                >
                  <Download className="h-4 w-4" />
                  <span>ទាញយករូបភាព (Download)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsZoomed(false)}
                  className="rounded-xl border border-[#333333] bg-[#242424] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white transition hover:bg-[#303030]"
                >
                  បិទ
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
