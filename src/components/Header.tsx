import { CalendarDays, Check, ChevronLeft, ChevronRight, Plus, ShieldCheck, TriangleAlert, User } from 'lucide-react'
import type { SaveStatus } from '../hooks/useSchedule'
import { formatMonth } from '../lib/dates'

interface Props {
  /** 화면 왼쪽 끝에 보이는 달 */
  month: string
  canGoPrevious: boolean
  canGoNext: boolean
  status: SaveStatus
  onMoveMonth: (offset: 1 | -1) => void
  onToday: () => void
  /** 접속한 사용자 */
  knoxId: string
  /** 수정할 수 있는 직원이 없으면 버튼을 숨긴다. */
  onRegister?: () => void
  /** 관리자에게만 있다. */
  onManageAccess?: () => void
}

const STATUS_TEXT: Record<SaveStatus, string> = {
  saved: '저장됨',
  saving: '저장 중',
  error: '저장 실패, 다시 시도 중',
}

export function Header(props: Props) {
  const { month, canGoPrevious, canGoNext, status, onMoveMonth, onToday, knoxId, onRegister, onManageAccess } = props
  return (
    <header className="header">
      <h1 className="brand">
        <span className="brand-mark">
          <CalendarDays size={18} aria-hidden />
        </span>
        <span className="brand-name">팀 근무 캘린더</span>
      </h1>

      <nav className="month-nav" aria-label="월 이동">
        <button className="btn btn-icon" aria-label="이전 달" disabled={!canGoPrevious} onClick={() => onMoveMonth(-1)}>
          <ChevronLeft size={18} aria-hidden />
        </button>
        <strong className="month-label" aria-live="polite">
          {formatMonth(month)}
        </strong>
        <button className="btn btn-icon" aria-label="다음 달" disabled={!canGoNext} onClick={() => onMoveMonth(1)}>
          <ChevronRight size={18} aria-hidden />
        </button>
        <button className="btn btn-today" onClick={onToday}>
          오늘
        </button>
      </nav>

      <div className="header-actions">
        <span className={`save-status${status === 'error' ? ' is-error' : ''}`} role="status">
          {status === 'error' ? <TriangleAlert size={14} aria-hidden /> : <Check size={14} aria-hidden />}
          {STATUS_TEXT[status]}
        </span>
        <span className="save-status" title="접속한 knox_id">
          <User size={14} aria-hidden />
          {knoxId}
        </span>
        {onManageAccess && (
          <button className="btn btn-soft" onClick={onManageAccess}>
            <ShieldCheck size={16} aria-hidden />
            권한관리
          </button>
        )}
        {onRegister && (
          <button className="btn btn-primary" onClick={onRegister}>
            <Plus size={16} aria-hidden />
            일정 등록
          </button>
        )}
      </div>
    </header>
  )
}
