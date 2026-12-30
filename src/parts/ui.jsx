import { useId, useState } from 'react'
import { useEffect } from 'react'

export function useTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | Touba Hair Salon` : 'Touba Hair Salon | African hair braiding in Columbia, SC'
  }, [title])
}
export function Field({ label, hint, as: Tag = 'input', children, ...props }) {
  const fid = useId()
  const [show, setShow] = useState(false)
  const secret = props.type === 'password'
  return (
    <div className="field">
      <label htmlFor={fid}>{label}</label>
      <div className="control">
        <Tag id={fid} aria-describedby={hint ? `${fid}h` : undefined} {...props} type={secret && show ? 'text' : props.type}>{children}</Tag>
        {secret && <button type="button" className="peek" aria-pressed={show} onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button>}
      </div>
      {hint && <p className="hint" id={`${fid}h`}>{hint}</p>}
    </div>
  )
}
// A form that shows its own progress and errors.
export function Form({ onSubmit, button, children, className = '' }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return (
    <form
      className={`form ${className}`}
      onSubmit={async (e) => {
        e.preventDefault()
        if (busy) return
        setBusy(true)
        setError('')
        try {
          await onSubmit(Object.fromEntries(new FormData(e.currentTarget)))
        } catch (err) {
          setError(err.message)
        }
        setBusy(false)
      }}
    >
      {children}
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn" disabled={busy}>{busy ? 'One moment' : button}</button>
    </form>
  )
}
export const Page = ({ title, lead, children, className = '' }) => {
  useTitle(title)
  return (
    <div className={`page wrap ${className}`}>
      <h1>{title}</h1>
      {lead && <p className="lead">{lead}</p>}
      {children}
    </div>
  )
}
export function Picks({ legend, name, options, value, onPick, className = '' }) {
  return (
    <fieldset className={`picks ${className}`}>
      <legend>{legend}</legend>
      <div>
        {options.map((o) => (
          <label key={o.value} className="pick">
            <input type="radio" name={name} checked={value === o.value} disabled={o.disabled} onChange={() => onPick(o.value)} />
            <span>{o.label}{o.note && <small>{o.note}</small>}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
