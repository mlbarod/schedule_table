import { BatteryCharging, ClockPlus, GraduationCap, House, Plane, TreePalm, type LucideIcon } from 'lucide-react'
import type { ShiftType } from '../types'

const SHIFT_ICON: Record<ShiftType, LucideIcon> = {
  특근: ClockPlus,
  연차: TreePalm,
  교육: GraduationCap,
  재택: House,
  출장: Plane,
  재충전: BatteryCharging,
}

/** 앱 아이콘 모양 타일 안에 들어가는 심볼과 이름 */
export function ShiftLabel({ shift }: { shift: ShiftType }) {
  const Icon = SHIFT_ICON[shift]
  return (
    <span className="tile-label">
      <Icon size={17} strokeWidth={2.3} aria-hidden />
      {shift}
    </span>
  )
}
