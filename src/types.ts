export type ShiftType = '특근' | '연차' | '교육' | '재택' | '출장' | '재충전'

export interface Employee {
  id: string
  name: string
  department?: string
  /** 이 knox_id로 접속한 사람이 본인 근무를 수정할 수 있다. */
  knoxId?: string
  /** 이름 옆 컬럼에 표시할 업무 */
  task?: string
}

/** 접속한 사용자 */
export interface Me {
  knoxId: string
  isAdmin: boolean
}

/** 접속이 허용된 사용자와 연결된 IP */
export interface AccessUser extends Me {
  ips: string[]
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
