"use client";

import { Bell } from "lucide-react";

export interface ToastState {
  text: string;
  onUndo?: (() => void) | null;
}

interface ToastProps {
  toast: ToastState | null;
  onDismiss: () => void;
}

export default function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-pop-in fixed right-6 top-[72px] z-[200] flex max-w-[400px] items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-900 shadow-lg"
    >
      <Bell className="h-[18px] w-[18px] shrink-0 fill-brand text-brand" />
      <span className="text-[13.5px] font-bold leading-snug">{toast.text}</span>
      {toast.onUndo && (
        <button
          type="button"
          onClick={() => {
            toast.onUndo?.();
            onDismiss();
          }}
          className="ml-auto shrink-0 text-[12.5px] font-bold text-brand hover:underline"
        >
          Undo
        </button>
      )}
    </div>
  );
}
