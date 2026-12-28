import { useLayoutEffect, useRef, type ReactNode } from 'react'

interface Props {
  title: string
  isWide?: boolean
  onClose: () => void
  children: ReactNode
}

export function Dialog({ title, isWide, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)

  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    // close()를 호출해야 브라우저가 이전 포커스를 복원한다.
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={ref}
      className={`dialog${isWide ? ' is-wide' : ''}`}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="dialog-body">
        <h2>{title}</h2>
        {children}
      </div>
    </dialog>
  )
}
