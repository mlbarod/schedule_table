import type { ShiftType } from '../types'

export const SHIFT_TYPES: readonly ShiftType[] = ['특근', '연차', '교육', '재택', '출장', '재충전']

/** 대시보드에서 집계하는 상태. 특근은 근무에 포함한다. */
export type StatusType = '근무' | Exclude<ShiftType, '특근'>

export const STATUS_TYPES: readonly StatusType[] = ['근무', '연차', '교육', '재택', '출장', '재충전']

/** 이름 옆에 올해 개수를 표시할 근무 유형 */
export const COUNTED_SHIFTS: readonly ShiftType[] = ['교육', '연차', '재충전']

/** 근무 유형 → CSS 클래스. 실제 색상은 styles/tokens.css에서 관리한다. */
export const SHIFT_CLASS: Record<ShiftType, string> = {
  특근: 'shift-extra',
  연차: 'shift-leave',
  교육: 'shift-training',
  재택: 'shift-remote',
  출장: 'shift-trip',
  재충전: 'shift-recharge',
}

/** 근무는 특근과 같은 색을 쓴다. */
export const STATUS_CLASS: Record<StatusType, string> = { ...SHIFT_CLASS, 근무: SHIFT_CLASS.특근 }
