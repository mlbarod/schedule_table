import { useState, type FormEvent } from 'react'
import type { Employee } from '../types'
import { Dialog } from './Dialog'

type Field = 'name' | 'department' | 'task1' | 'task2'

interface Props {
  /** 없으면 새 직원을 추가한다. */
  employee?: Employee
  /** 입력 추천에 사용할 전체 직원 */
  employees: Employee[]
  shiftCount: number
  onSave: (employee: Employee) => void
  onDelete: (employee: Employee) => void
  onClose: () => void
}

export function EmployeeDialog({ employee, employees, shiftCount, onSave, onDelete, onClose }: Props) {
  const [isConfirming, setIsConfirming] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const read = (field: Field) => String(form.get(field)).trim()
    const name = read('name')
    if (!name) return setError('이름을 입력하세요.')
    onSave({
      id: employee?.id ?? `e${Date.now().toString(36)}`,
      name,
      department: read('department'),
      task1: read('task1'),
      task2: read('task2'),
    })
  }

  const renderField = (field: Field, label: string) => (
    <label className="form-row">
      {label}
      <input
        className="field"
        name={field}
        defaultValue={employee?.[field]}
        maxLength={20}
        autoComplete="off"
        list={field === 'name' ? undefined : `${field}-options`}
      />
      {field !== 'name' && (
        <datalist id={`${field}-options`}>
          {[...new Set(employees.map((item) => item[field]))].filter(Boolean).map((value) => (
            <option key={value} value={value} />
          ))}
        </datalist>
      )}
    </label>
  )

  if (employee && isConfirming) {
    return (
      <Dialog key="confirm" title={`${employee.name} 직원을 삭제할까요?`} onClose={onClose}>
        <p className="form-error">
          {shiftCount > 0 && `등록된 근무 일정 ${shiftCount}건도 함께 삭제됩니다. `}
          삭제한 뒤에는 되돌릴 수 없습니다.
        </p>
        <div className="dialog-actions">
          <button className="btn" onClick={() => setIsConfirming(false)}>
            돌아가기
          </button>
          <button className="btn btn-danger-fill" onClick={() => onDelete(employee)}>
            삭제
          </button>
        </div>
      </Dialog>
    )
  }

  return (
    <Dialog key="form" title={employee ? '직원 정보 수정' : '직원 추가'} onClose={onClose}>
      <form onSubmit={handleSubmit} onChange={() => setError(null)}>
        {renderField('name', '이름')}
        {renderField('department', '부서')}
        <div className="form-pair">
          {renderField('task1', '업무 1')}
          {renderField('task2', '업무 2')}
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="dialog-actions">
          {employee && (
            <button type="button" className="btn btn-danger" onClick={() => setIsConfirming(true)}>
              직원 삭제
            </button>
          )}
          <button type="button" className="btn" onClick={onClose}>
            취소
          </button>
          <button type="submit" className="btn btn-primary">
            {employee ? '저장' : '추가'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
