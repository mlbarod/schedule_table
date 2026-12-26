import { AnimatePresence } from 'motion/react'
import * as m from 'motion/react-m'
import { useEffect } from 'react'

export interface ToastMessage {
  id: number
  text: string
}

export function Toast({ toast, onDone }: { toast: ToastMessage | null; onDone: () => void }) {
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(onDone, 2400)
    return () => clearTimeout(timer)
  }, [toast, onDone])

  return (
    <div className="toast-region" role="status">
      <AnimatePresence mode="wait">
        {toast && (
          <m.div
            key={toast.id}
            className="toast"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18 }}
          >
            {toast.text}
          </m.div>
        )}
      </AnimatePresence>
    </div>
  )
}
