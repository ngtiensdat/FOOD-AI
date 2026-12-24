'use client';

import React, { useState, useEffect, useRef } from 'react';
import { QrCode, Copy, CheckCircle2, Loader2, X, AlertTriangle, RefreshCw, Clock } from 'lucide-react';
import { Button } from '@/components/base/Button';
import { orderService, type CreateOrderPayload, type PaymentState } from '@/services/order.service';
import { formatCurrency } from '@/utils/formatters';
import { toast } from '@/store/useToastStore';
import { LABELS } from '@/constants/labels';

// Constant Configurations
const PAYMENT_TIMEOUT_SECONDS = 300; // 5 minutes in seconds
const CANCEL_COOLDOWN_SECONDS = 30; // 30 seconds block delay
const POLLING_INTERVAL_MS = 3000; // Poll status every 3 seconds

interface PosPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  storageKey: string;
  checkout: CreateOrderPayload | null;
  tableName: string;
  onPaymentSuccess: () => void;
}

export const PosPaymentModal = ({
  isOpen,
  onClose,
  storageKey,
  checkout,
  tableName,
  onPaymentSuccess,
}: PosPaymentModalProps) => {
  const t = LABELS.POS.PAYMENT_MODAL;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [paymentData, setPaymentData] = useState<PaymentState | null>(null);
  const [copied, setCopied] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [timeLeft, setTimeLeft] = useState(PAYMENT_TIMEOUT_SECONDS);
  const [cancelTimeLeft, setCancelTimeLeft] = useState(CANCEL_COOLDOWN_SECONDS);
  const busy = useRef(false);
  const done = useRef(false);
  const mounted = useRef(false);
  const paymentStatus = paymentData?.status;
  const formatTime = (seconds: number) =>
    `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;

  function receive(data: PaymentState) {
    if (!mounted.current || done.current) return;
    setPaymentData(data);
    setError(null);
    setTimeLeft(Math.max(0, Math.ceil((data.expiresAt - Date.now()) / 1000)));
    if (data.status === 'PAID' && data.orderId) {
      done.current = true;
      localStorage.removeItem(storageKey);
      onClose();
      onPaymentSuccess();
    } else if (data.status === 'CANCELLED') {
      done.current = true;
      localStorage.removeItem(storageKey);
      toast.error(t.CANCEL);
      onClose();
    }
  }

  async function createPayment() {
    if (busy.current || done.current) return;
    busy.current = true;
    setLoading(true);
    try {
      const stored = localStorage.getItem(storageKey);
      if (stored) {
        const data = await orderService.resumePayment(stored);
        if (data.status !== 'CANCELLED') {
          receive(data);
          return;
        }
        // Lần trước chưa tạo được QR hoặc đã hủy: bỏ mã cũ và tạo giao dịch mới
        // theo giỏ hàng HIỆN TẠI (không dùng lại giỏ hàng cũ).
        localStorage.removeItem(storageKey);
      }
      if (!checkout) throw new Error(LABELS.UI.POS_PAYMENT.NO_CART);
      const requestId = crypto.randomUUID();
      localStorage.setItem(storageKey, requestId);
      const data = await orderService.createPaymentLink(checkout, requestId);
      receive(data);
    } catch (err) {
      if (mounted.current) setError(err instanceof Error ? err.message : t.ERROR);
    } finally {
      busy.current = false;
      if (mounted.current) setLoading(false);
    }
  }

  useEffect(() => {
    mounted.current = true;
    if (isOpen) void createPayment();
    return () => {mounted.current = false;};
    // The payment snapshot is fixed at the time the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen,storageKey]);

  const expiresAt = paymentData?.expiresAt;
  useEffect(() => {
    if (!expiresAt) return;
    const timer = setInterval(() => {
      setTimeLeft(Math.max(0,Math.ceil((expiresAt - Date.now())/1000)));
      setCancelTimeLeft(prev => Math.max(0,prev-1));
    },1000);
    return () => clearInterval(timer);
  }, [expiresAt]);

  async function check(cancel=false,manual=false) {
    if (!paymentData || busy.current || done.current) return;
    busy.current = true;
    if (manual) setCheckingStatus(true);
    try {
      const data = cancel
        ? await orderService.cancelPaymentLink(paymentData.orderCode)
        : await orderService.getPaymentLinkStatus(paymentData.orderCode);
      receive(data);
      if (manual && data.status === 'PENDING') toast.error(t.NOT_RECEIVED);
    } catch {
      if (manual) toast.error(t.CHECK_ERROR);
    } finally {
      busy.current = false;
      if (mounted.current) setCheckingStatus(false);
    }
  }

  useEffect(() => {
    if (!paymentData?.orderCode) return;
    const timer=setInterval(()=>void check(),POLLING_INTERVAL_MS);
    return ()=>clearInterval(timer);
    // A one-second countdown must not restart the three-second polling interval.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentData?.orderCode]);

  const handleCancelTransaction = () => void check(true,true);
  const handleForceCheckStatus = () => void check(false,true);

  const handleCopy = () => {
    if (!paymentData?.description) return;
    navigator.clipboard.writeText(paymentData.description);
    setCopied(true);
    toast.success(t.COPY_SUCCESS);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!isOpen) return null;

  const isExpired = timeLeft === 0;
  const received = paymentStatus === 'RECEIVED' || paymentStatus === 'REVIEW';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div 
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity" 
        onClick={cancelTimeLeft === 0 && error ? onClose : undefined}
      />
      <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl max-w-2xl w-full relative z-10 space-y-5 animate-in scale-in duration-200">
        
        {/* Header */}
        <div className="flex justify-between items-start border-b border-gray-100 dark:border-slate-800 pb-3">
          <div>
            <h3 className="text-base font-black text-gray-900 dark:text-white flex items-center gap-2">
              <QrCode size={20} className="text-primary-ink animate-pulse" />
              {t.TITLE}
            </h3>
            <p className="text-[11px] text-gray-400 font-bold mt-0.5">
              {t.DESC(tableName)}
            </p>
          </div>
          {cancelTimeLeft === 0 && error && (
            <button 
              onClick={onClose} 
              className="p-1 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg text-gray-400 hover:text-gray-600 transition-colors"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Content Body */}
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center space-y-4">
            <Loader2 size={36} className="text-primary-ink animate-spin" />
            <p className="text-xs font-bold text-gray-500 dark:text-slate-400">{t.LOADING}</p>
          </div>
        ) : error ? (
          <div className="py-10 flex flex-col items-center justify-center text-center space-y-3">
            <AlertTriangle size={40} className="text-rose-600 dark:text-rose-400" />
            <p className="text-sm font-bold text-gray-700 dark:text-slate-300">{error}</p>
            <Button size="sm" onClick={createPayment}>{LABELS.UI.POS_PAYMENT.RETRY}</Button>
            <Button size="sm" onClick={onClose} className="px-5">{t.CLOSE}</Button>
          </div>
        ) : paymentStatus === 'PAID' ? (
          <div className="py-16 flex flex-col items-center justify-center space-y-3 animate-bounce">
            <CheckCircle2 size={56} className="text-emerald-700 dark:text-emerald-400" />
            <p className="text-base font-extrabold text-emerald-700 dark:text-emerald-400">{t.SUCCESS}</p>
            <p className="text-xs text-gray-400">{t.SUCCESS_SUB}</p>
          </div>
        ) : received || isExpired ? (
          <div className="space-y-3 py-8 text-center">
            <Clock className="mx-auto" />
            <p className="font-bold">{received
              ? LABELS.UI.POS_PAYMENT.PAID_RECONCILING
              : LABELS.UI.POS_PAYMENT.EXPIRED_CHECKING}</p>
            <p>{LABELS.UI.POS_PAYMENT.TRANSACTION}{paymentData?.orderCode}</p>
            <Button onClick={handleForceCheckStatus}><RefreshCw size={14}/> {LABELS.UI.POS_PAYMENT.RETRY}</Button>
            {!received && <Button onClick={handleCancelTransaction}>{t.CANCEL}</Button>}
            <Button variant="outline" onClick={onClose}>{t.CLOSE}</Button>
          </div>
        ) : (
          <div className="flex flex-col md:flex-row gap-6 items-center">
            {/* QR Section */}
            <div className="flex flex-col items-center">
              <div className="w-64 h-64 shrink-0 flex items-center justify-center bg-gray-50 dark:bg-slate-950/60 border border-gray-100 dark:border-slate-800/80 rounded-2xl p-4 relative group">
                {paymentData?.qrCode ? (
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=230x230&data=${encodeURIComponent(paymentData.qrCode)}`}
                    alt="VietQR PayOS"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="text-center text-xs text-gray-400">{LABELS.UI.POS_PAYMENT.QR_ERROR}</div>
                )}
              </div>
              
              {/* Countdown badge */}
              <div className="mt-3 flex items-center gap-1.5 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-455 px-3 py-1 rounded-full text-[11px] font-black tracking-wider">
                <Clock size={12} className="animate-spin" style={{ animationDuration: '4s' }} />
                <span>{t.TIME_LEFT(formatTime(timeLeft))}</span>
              </div>
            </div>

            {/* Billing details & status */}
            <div className="flex-1 w-full space-y-4 text-xs font-bold">
              <div className="bg-gray-50 dark:bg-slate-950/40 border border-gray-100 dark:border-slate-800 p-4 rounded-2xl space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-gray-400">{t.AMOUNT_LABEL}</span>
                  <span className="text-lg font-black text-primary-ink">{formatCurrency(paymentData?.amount ?? 0)}</span>
                </div>
                
                <div className="border-t border-gray-100 dark:border-slate-800 pt-2.5 flex justify-between items-center">
                  <span className="text-gray-400">{t.DESC_LABEL}</span>
                  <div className="flex items-center gap-1">
                    <span className="font-extrabold text-gray-900 dark:text-white uppercase font-mono">{paymentData?.description}</span>
                    <button 
                      onClick={handleCopy}
                      className="p-1 hover:bg-gray-200 dark:hover:bg-slate-800 rounded text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
                    >
                      <Copy size={13} />
                    </button>
                  </div>
                </div>
              </div>

              {/* Status indicator */}
              <div className="flex items-center justify-center gap-2 py-2.5 px-4 bg-amber-50 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-900/30 rounded-xl text-amber-700 dark:text-amber-400">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
                </span>
                <span>{t.SYSTEM_CHECKING}</span>
              </div>

              {paymentData?.checkoutUrl && (
                <a 
                  href={paymentData.checkoutUrl} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 py-2.5 px-4 bg-primary/10 hover:bg-primary/20 text-primary-ink border border-primary/20 rounded-xl text-center transition-all cursor-pointer hover:scale-[1.01]"
                >
                  <span>{t.OPEN_PORTAL}</span>
                </a>
              )}
            </div>
          </div>
        )}

        {/* Footer */}
        {!loading && !error && paymentStatus === 'PENDING' && !isExpired && (
          <div className="flex gap-4 pt-3 border-t border-gray-100 dark:border-slate-800">
            <button
              onClick={handleCancelTransaction}
              disabled={cancelTimeLeft > 0 || checkingStatus}
              className={`flex-1 py-2.5 rounded-xl text-xs font-black uppercase border transition-all cursor-pointer text-center ${
                cancelTimeLeft > 0 || checkingStatus
                  ? 'border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-900 text-gray-500 dark:text-slate-600 cursor-not-allowed'
                  : 'border-gray-200 dark:border-slate-700 text-gray-600 dark:text-slate-400 hover:text-rose-500 hover:border-rose-300'
              }`}
            >
              {cancelTimeLeft > 0 ? t.CANCEL_WAITING(cancelTimeLeft) : t.CANCEL}
            </button>
            <button
              onClick={handleForceCheckStatus}
              disabled={checkingStatus}
              className={`flex-1 py-2.5 rounded-xl text-xs font-black uppercase transition-all cursor-pointer text-center flex items-center justify-center gap-1.5 ${
                checkingStatus
                  ? 'bg-gray-100 dark:bg-slate-900 text-gray-500 border border-gray-200 dark:border-slate-800 cursor-not-allowed'
                  : 'bg-primary hover:bg-primary-light text-white shadow-md shadow-primary/10 hover:scale-[1.01]'
              }`}
            >
              {checkingStatus ? (
                <>
                  <Loader2 size={12} className="animate-spin" />
                  {t.CHECKING_BTN}
                </>
              ) : (
                t.CONFIRM_BTN
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
