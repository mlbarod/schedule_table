import { Search, UserPlus } from 'lucide-react'
import { SHIFT_TYPES } from '../data/shifts'
import type { ShiftType } from '../types'

export interface Filters {
  query: string
  department: string
  shift: ShiftType | ''
}

interface Props {
  filters: Filters
  departments: string[]
  count: number
  onChange: (filters: Filters) => void
  /** 관리자에게만 있다. */
  onAddEmployee?: () => void
}

export function Toolbar({ filters, departments, count, onChange, onAddEmployee }: Props) {
  return (
    <div className="toolbar" role="search">
      <label className="search">
        <Search size={16} aria-hidden />
        <input
          type="search"
          placeholder="직원 이름 검색"
          aria-label="직원 이름 검색"
          value={filters.query}
          onChange={(event) => onChange({ ...filters, query: event.target.value })}
        />
      </label>
      <select
        className="field"
        aria-label="부서 필터"
        value={filters.department}
        onChange={(event) => onChange({ ...filters, department: event.target.value })}
      >
        <option value="">전체 부서</option>
        {departments.map((department) => (
          <option key={department}>{department}</option>
        ))}
      </select>
      <select
        className="field"
        aria-label="근무 유형 필터"
        value={filters.shift}
        onChange={(event) => onChange({ ...filters, shift: event.target.value as Filters['shift'] })}
      >
        <option value="">전체 유형</option>
        {SHIFT_TYPES.map((type) => (
          <option key={type}>{type}</option>
        ))}
      </select>
      <span className="toolbar-count">{count}명</span>
      {onAddEmployee && (
        <button className="btn btn-soft" onClick={onAddEmployee}>
          <UserPlus size={16} aria-hidden />
          직원 추가
        </button>
      )}
    </div>
  )
}
