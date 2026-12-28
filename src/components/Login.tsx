import { useState, type FormEvent } from 'react'
import { registerMe, RejectedError } from '../lib/api'
import type { Me } from '../types'

/** 등록되지 않은 IP로 처음 접속했을 때 knox_id를 입력받는다. */
export function Login({ onDone }: { onDone: (me: Me) => void }) {
  const [error, setError] = useState<string | null>(null)
  const [isSending, setIsSending] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const knoxId = String(new FormData(event.currentTarget).get('knoxId'))
    setIsSending(true)
    try {
      onDone(await registerMe(knoxId))
    } catch (reason) {
      setError(reason instanceof RejectedError ? reason.message : '서버에 연결하지 못했습니다. 다시 시도하세요.')
      setIsSending(false)
    }
  }

  return (
    <main className="login">
      <form className="card login-card" onSubmit={handleSubmit} onChange={() => setError(null)}>
        <h1>팀 근무 캘린더</h1>
        <p>처음 접속한 PC입니다. 본인의 knox_id를 입력하면 다음부터는 이 PC의 IP로 자동 접속됩니다.</p>
        <label className="form-row">
          knox_id
          <input className="field" name="knoxId" maxLength={50} autoComplete="off" autoFocus required />
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="btn btn-primary" disabled={isSending}>
          접속
        </button>
      </form>
    </main>
  )
}
