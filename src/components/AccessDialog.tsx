import { X } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { fetchUsers, RejectedError, releaseIp, removeUser, saveUser } from '../lib/api'
import type { AccessUser, Employee, Me } from '../types'
import { Dialog } from './Dialog'

interface Props {
  me: Me
  employees: Employee[]
  onClose: () => void
}

/** 접속할 수 있는 knox_id와 연결된 IP를 관리한다. */
export function AccessDialog({ me, employees, onClose }: Props) {
  const [users, setUsers] = useState<AccessUser[]>([])
  const [error, setError] = useState<string | null>(null)

  const run = async (request: Promise<AccessUser[]>) => {
    try {
      setUsers(await request)
      setError(null)
      return true
    } catch (reason) {
      setError(reason instanceof RejectedError ? reason.message : '서버에 연결하지 못했습니다. 다시 시도하세요.')
      return false
    }
  }

  useEffect(() => {
    void run(fetchUsers())
  }, [])

  const handleAdd = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const knoxId = String(new FormData(form).get('knoxId')).trim().toLowerCase()
    if (users.some((user) => user.knoxId === knoxId)) return setError('이미 등록된 knox_id입니다.')
    if (await run(saveUser({ knoxId, isAdmin: false }))) form.reset()
  }

  return (
    <Dialog title="권한관리" isWide onClose={onClose}>
      <form className="access-add" onSubmit={handleAdd}>
        <input className="field" name="knoxId" aria-label="추가할 knox_id" placeholder="접속을 허용할 knox_id" maxLength={50} autoComplete="off" required />
        <button className="btn btn-primary">추가</button>
      </form>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="access-list">
        <table>
          <thead>
            <tr>
              <th>knox_id</th>
              <th>직원</th>
              <th>연결된 IP</th>
              <th>관리자</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {users.map(({ knoxId, isAdmin, ips }) => (
              <tr key={knoxId}>
                <td>{knoxId}</td>
                <td>{employees.find((employee) => employee.knoxId === knoxId)?.name ?? '-'}</td>
                <td>
                  {ips.length === 0 && '접속 전'}
                  {ips.map((ip) => (
                    <span key={ip} className="access-ip">
                      {ip}
                      <button aria-label={`${ip} 연결 해제`} title="연결 해제" onClick={() => run(releaseIp(ip))}>
                        <X size={12} aria-hidden />
                      </button>
                    </span>
                  ))}
                </td>
                <td>
                  <input
                    type="checkbox"
                    aria-label={`${knoxId} 관리자`}
                    checked={isAdmin}
                    disabled={knoxId === me.knoxId}
                    onChange={() => run(saveUser({ knoxId, isAdmin: !isAdmin }))}
                  />
                </td>
                <td>
                  <button
                    className="btn btn-danger"
                    aria-label={`${knoxId} 삭제`}
                    disabled={knoxId === me.knoxId}
                    onClick={() => run(removeUser(knoxId))}
                  >
                    삭제
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="dialog-actions">
        <button className="btn" onClick={onClose}>
          닫기
        </button>
      </div>
    </Dialog>
  )
}
