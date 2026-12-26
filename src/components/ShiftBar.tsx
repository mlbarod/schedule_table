import * as m from 'motion/react-m'
import type { CSSProperties } from 'react'
import { SHIFT_CLASS } from '../data/shifts'
import type { ShiftRun } from '../lib/runs'
import type { CellChange } from '../types'
import { ShiftLabel } from './ShiftLabel'

interface Props {
  run: ShiftRun
  /** 막대를 그리는 셀보다 앞에 있는 일수 */
  before: number
  dimmed: boolean
  /** 방금 바뀐 묶음에만 전달된다. 나머지는 일반 span으로 그려 렌더링 비용을 줄인다. */
  change?: CellChange['kind']
}

/** 이어지는 같은 근무를 하나로 묶은 막대. 클릭과 드래그는 아래의 날짜 셀이 받는다. */
export function ShiftBar({ run, before, dimmed, change }: Props) {
  const props = {
    className: `bar tile ${SHIFT_CLASS[run.shift]}${run.length > 1 ? ' is-wide' : ''}${dimmed ? ' is-dimmed' : ''}`,
    style: { '--before': before, '--length': run.length } as CSSProperties,
    'data-run': run.start,
  }
  const label = <ShiftLabel shift={run.shift} />
  if (!change) return <span {...props}>{label}</span>
  return (
    <m.span
      {...props}
      initial={change === 'drop' ? { opacity: 0.6, scale: 1.06 } : { opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
    >
      {label}
    </m.span>
  )
}
