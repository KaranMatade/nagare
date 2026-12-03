'use client'
import Image from 'next/image'
import { useState, useTransition } from 'react'
import { startFactor, verifyFactor } from './actions'
export function Factor({ initial, next }: { initial: string; next: string }) {
  const [id, setId] = useState(initial),
    [qr, setQr] = useState(''),
    [secret, setSecret] = useState(''),
    [error, setError] = useState(''),
    [pending, run] = useTransition()
  return (
    <div className="space-y-4">
      {id ? (
        <form
          className="space-y-4"
          action={(form) =>
            run(async () => {
              const result = await verifyFactor(
                id,
                String(form.get('code')),
                next,
              )
              setError(result.error || '')
            })
          }
        >
          {qr && (
            <div>
              <Image
                unoptimized
                width={220}
                height={220}
                alt="Scan with your authenticator"
                src={qr}
              />
              <details>
                <summary>Enter setup key manually</summary>
                <code>{secret}</code>
              </details>
            </div>
          )}
          <label className="block">
            Authenticator code
            <input
              className="block rounded border p-3"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              pattern="[0-9]{6}"
              maxLength={6}
            />
          </label>
          <button
            className="rounded bg-black px-5 py-3 text-white"
            disabled={pending}
          >
            Verify and continue
          </button>
        </form>
      ) : (
        <button
          className="rounded bg-black p-3 text-white"
          disabled={pending}
          onClick={() =>
            run(async () => {
              const result = await startFactor()
              if (result.id) {
                setId(result.id)
                setQr(result.qr || '')
                setSecret(result.secret || '')
              } else setError(result.error || 'Try again.')
            })
          }
        >
          Set up authenticator
        </button>
      )}
      <p role="alert">{error}</p>
    </div>
  )
}
