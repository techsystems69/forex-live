'use client'

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Icon } from './icon'

type ToastType = 'success' | 'error'

interface Toast {
  id: number
  message: string
  type: ToastType
}

interface ToastContextValue {
  toast: (message: string, type?: ToastType) => void
}

const ToastContext = createContext<ToastContextValue>({ toast: () => {} })

let seq = 0

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const layer = useRef<HTMLDivElement>(null)

  const toast = useCallback((message: string, type: ToastType = 'success') => {
    const id = ++seq
    setToasts((prev) => [...prev, { id, message, type }])
    setTimeout(
      () => setToasts((prev) => prev.filter((t) => t.id !== id)),
      type === 'error' ? 6000 : 3500,
    )
  }, [])

  // A popover lives in the browser's top layer, so a toast shows above an open dialog too.
  // Hiding then showing it again moves it above a dialog that opened after the last toast.
  useEffect(() => {
    const el = layer.current
    if (!el?.showPopover) return
    try {
      if (el.matches(':popover-open')) el.hidePopover()
      if (toasts.length > 0) el.showPopover()
    } catch {
      /* popover unsupported: toasts still render in the normal layer */
    }
  }, [toasts])

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div
        ref={layer}
        popover="manual"
        className="pointer-events-none fixed inset-auto bottom-4 left-1/2 m-0 flex w-[calc(100%-2rem)] -translate-x-1/2 flex-col items-stretch gap-3 overflow-visible border-0 bg-transparent p-0 sm:left-auto sm:right-6 sm:w-96 sm:translate-x-0"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role={t.type === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border-2 px-4 py-3.5 text-base font-bold motion-safe:animate-[toast-slide-in_0.2s_ease-out] ${
              t.type === 'success' ? 'border-ok bg-white text-ok' : 'border-bad bg-white text-bad'
            }`}
          >
            <Icon name={t.type === 'success' ? 'check' : 'cross'} className="mt-0.5 size-5" />
            <span className="min-w-0">{t.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  return useContext(ToastContext)
}
