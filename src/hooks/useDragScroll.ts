import { useEffect, useRef, type MouseEvent, type PointerEvent } from 'react'

const THRESHOLD = 5
const FRICTION = 0.94

/** 마우스로 빈 곳을 잡고 좌우로 끌어 스크롤한다. 터치는 브라우저 기본 스크롤을 사용한다. */
export function useDragScroll() {
  const pan = useRef<{ x: number; left: number; lastX: number; lastTime: number; speed: number } | null>(null)
  const isPanning = useRef(false)
  const frame = useRef(0)

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  const glide = (scroller: HTMLElement, initialSpeed: number) => {
    let speed = initialSpeed
    let left = scroller.scrollLeft
    const step = () => {
      // 버튼 등으로 다른 이동이 시작됐으면 멈춘다.
      if (Math.abs(scroller.scrollLeft - left) > 2) return
      left -= speed * 16
      speed *= FRICTION
      scroller.scrollLeft = left
      if (Math.abs(speed) > 0.03) frame.current = requestAnimationFrame(step)
    }
    frame.current = requestAnimationFrame(step)
  }

  const finish = (event: PointerEvent<HTMLElement>) => {
    const current = pan.current
    pan.current = null
    if (!current || !isPanning.current) return
    event.currentTarget.removeAttribute('data-panning')
    const isStopped = event.timeStamp - current.lastTime > 60
    if (!isStopped && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      glide(event.currentTarget, current.speed)
    }
  }

  return {
    onWheel: () => cancelAnimationFrame(frame.current),
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      cancelAnimationFrame(frame.current)
      isPanning.current = false
      // 근무 막대는 드래그 이동, 이름과 업무 칸은 클릭에 사용한다.
      const isReserved = (event.target as Element).closest('[data-filled], [data-edit]')
      if (event.pointerType !== 'mouse' || event.button !== 0 || isReserved) return
      const { scrollLeft, clientWidth, clientHeight } = event.currentTarget
      const rect = event.currentTarget.getBoundingClientRect()
      // 스크롤바를 잡은 경우
      if (event.clientX - rect.left > clientWidth || event.clientY - rect.top > clientHeight) return
      pan.current = { x: event.clientX, left: scrollLeft, lastX: event.clientX, lastTime: event.timeStamp, speed: 0 }
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const current = pan.current
      if (!current) return
      const distance = event.clientX - current.x
      if (!isPanning.current) {
        if (Math.abs(distance) < THRESHOLD) return
        isPanning.current = true
        event.currentTarget.setPointerCapture(event.pointerId)
        event.currentTarget.setAttribute('data-panning', '')
      }
      const elapsed = event.timeStamp - current.lastTime
      if (elapsed > 0) {
        current.speed = 0.6 * ((event.clientX - current.lastX) / elapsed) + 0.4 * current.speed
        current.lastX = event.clientX
        current.lastTime = event.timeStamp
      }
      event.currentTarget.scrollLeft = current.left - distance
    },
    onPointerUp: finish,
    onPointerCancel: finish,
    // 끌어서 스크롤한 뒤에는 셀이 클릭되지 않게 한다.
    onClickCapture: (event: MouseEvent) => {
      if (isPanning.current) event.stopPropagation()
      isPanning.current = false
    },
  }
}
