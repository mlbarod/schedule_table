export type ShiftType = '특근' | '연차' | '교육' | '재택' | '출장' | '재충전'

export interface Employee {
  id: string
  name: string
  department?: string
  /** 이름 옆 두 컬럼에 표시할 업무 카테고리 */
  task1?: string
  task2?: string
}

export interface Schedule {
  [employeeId: string]: {
    /** key: YYYY-MM-DD */
    [date: string]: ShiftType | null
  }
}

export interface CellRef {
  employeeId: string
  date: string
}

/** 마지막으로 바뀐 셀. 해당 Badge에만 애니메이션을 적용하기 위해 사용한다. */
export interface CellChange {
  employeeId: string
  dates: string[]
  kind: 'set' | 'drop'
  seq: number
}
