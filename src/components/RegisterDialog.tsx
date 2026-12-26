import { useState, type FormEvent } from 'react'
import { SHIFT_CLASS, SHIFT_TYPES } from '../data/shifts'
import { MAX_DATE, MIN_DATE } from '../lib/holidays'
import type { CellRef, Employee, ShiftType } from '../types'
import { Dialog } from './Dialog'
import { ShiftLabel } from './ShiftLabel'

interface Props {
  employees: Employee[]
  defaultDate: string
  /** 등록하지 못한 이유를 반환한다. 성공하면 null. */
  onSubmit: (cell: CellRef, shift: ShiftType) => string | null
  onClose: () => void
}

export function RegisterDialog({ employees, defaultDate, onSubmit, onClose }: Props) {
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const failure = onSubmit(
      { employeeId: String(form.get('employeeId')), date: String(form.get('date')) },
      form.get('shift') as ShiftType,
    )
    if (failure) setError(failure)
    else onClose()
  }

  return (
    <Dialog title="근무 일정 등록" onClose={onClose}>
      <form onSubmit={handleSubmit} onChange={() => setError(null)}>
        <label className="form-row">
          직원
          <select className="field" name="employeeId">
            {employees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {[employee.name, employee.department].filter(Boolean).join(' · ')}
              </option>
            ))}
          </select>
        </label>
        <label className="form-row">
          날짜
          <input className="field" type="date" name="date" defaultValue={defaultDate} min={MIN_DATE} max={MAX_DATE} required />
        </label>
        <fieldset className="form-row">
          <legend>근무 유형</legend>
          <div className="shift-choices">
            {SHIFT_TYPES.map((type, index) => (
              <label key={type} className={`option tile ${SHIFT_CLASS[type]}`}>
                <input type="radio" name="shift" value={type} defaultChecked={index === 0} />
                <ShiftLabel shift={type} />
              </label>
            ))}
          </div>
        </fieldset>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="dialog-actions">
          <button type="button" className="btn" onClick={onClose}>
            취소
          </button>
          <button type="submit" className="btn btn-primary">
            등록
          </button>
        </div>
      </form>
    </Dialog>
  )
}
