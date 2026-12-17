import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastTone = 'success' | 'error' | 'info';

export interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastsProps {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}

const TONE_CLASSES: Record<ToastTone, string> = {
  success: 'border-emerald-400/25 bg-[#0D1A16]/95 text-emerald-50',
  error: 'border-red-400/30 bg-[#1E1013]/95 text-red-50',
  info: 'border-white/10 bg-[#121520]/95 text-slate-100',
};

export function Toasts({ toasts, onDismiss }: ToastsProps) {
  if (toasts.length === 0) return null;
  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-6 z-[140] flex flex-col items-center gap-2 px-4"
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.tone === 'success' ? CheckCircle2 : toast.tone === 'error' ? AlertTriangle : Info;
        const iconColor =
          toast.tone === 'success'
            ? 'text-emerald-400'
            : toast.tone === 'error'
              ? 'text-red-400'
              : 'text-accent';
        return (
          <div
            key={toast.id}
            role={toast.tone === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto flex max-w-[min(680px,calc(100vw-32px))] animate-toast-in items-start gap-2.5 rounded-xl border px-4 py-3 text-[12.5px] font-medium leading-relaxed shadow-[0_24px_60px_-16px_rgba(0,0,0,0.85)] backdrop-blur-xl ${TONE_CLASSES[toast.tone]}`}
          >
            <Icon size={16} className={`mt-0.5 shrink-0 ${iconColor}`} />
            <span className="min-w-0 break-words">{toast.message}</span>
            <button
              type="button"
              aria-label="Dismiss notification"
              className="ml-1 -mr-1 mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md opacity-55 transition hover:bg-white/10 hover:opacity-100"
              onClick={() => onDismiss(toast.id)}
            >
              <X size={13} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
