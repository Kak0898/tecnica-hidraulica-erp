import { FormEvent, useRef, useState } from 'react'
import { Eye, EyeOff, LoaderCircle, LockKeyhole, Mail, ScanLine, ShieldCheck, UserRound, X } from 'lucide-react'
import { readScannerAccounts, rememberScannerAccount, type ScannerAccount } from '../../shared/scanner-accounts.js'
import { FeedbackToast } from '../components/FeedbackToast'
import { getSessionNotice, supabase } from '../lib/supabase'

const scannerAccountsKey = 'th_inventory_operators'

function loadOperators() {
  try { return readScannerAccounts(window.localStorage.getItem(scannerAccountsKey)) }
  catch { return [] }
}

function writeOperators(accounts: ScannerAccount[]) {
  try { window.localStorage.setItem(scannerAccountsKey, JSON.stringify(accounts)) }
  catch { /* Sign-in does not depend on device storage. */ }
}

export function Login({ scannerMode = false }: { scannerMode?: boolean } = {}) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [recoveryMode, setRecoveryMode] = useState(false)
  const [message, setMessage] = useState('')
  const [accounts, setAccounts] = useState(() => scannerMode ? loadOperators() : [])
  const [remember, setRemember] = useState(false)
  const passwordRef = useRef<HTMLInputElement>(null)

  function selectOperator(account: ScannerAccount) {
    setEmail(account.email)
    setPassword('')
    setShowPassword(false)
    setRemember(true)
    setMessage('')
    passwordRef.current?.focus()
  }

  function removeOperator(account: ScannerAccount) {
    const next = accounts.filter((entry) => entry.email !== account.email)
    setAccounts(next)
    writeOperators(next)
    if (email === account.email) {
      setEmail('')
      setPassword('')
      setShowPassword(false)
      setRemember(false)
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!email.trim() || (!recoveryMode && !password)) {
      setMessage('Completa tu correo y contraseña.')
      return
    }

    setLoading(true)
    setMessage('')

    if (recoveryMode) {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: window.location.origin,
      })
      setMessage(error ? error.message : 'Te enviamos un enlace seguro para cambiar tu contraseña.')
      setLoading(false)
      return
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })

    if (!error && scannerMode && data.user?.email) {
      const metadata = data.user.user_metadata || {}
      const stored = loadOperators()
      const authenticatedEmail = data.user.email.toLowerCase()
      writeOperators(remember
        ? rememberScannerAccount(stored, { email: authenticatedEmail, name: metadata.erp_nombre || metadata.full_name || metadata.name })
        : stored.filter((account) => account.email !== authenticatedEmail))
    }

    setMessage(error?.message || '')
    setLoading(false)
  }

  return (
    <main className={scannerMode ? 'min-h-screen bg-slate-50' : 'min-h-screen bg-[#07111f] text-white lg:grid lg:grid-cols-[1.15fr_0.85fr]'}>
      {!scannerMode && <section className="relative hidden overflow-hidden p-12 lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -left-32 top-1/3 h-96 w-96 rounded-full bg-blue-500/20 blur-3xl" />
        <div className="absolute right-10 top-10 h-64 w-64 rounded-full bg-cyan-400/10 blur-3xl" />

        <div className="relative flex items-center gap-4">
          <img src="/modulos/cotizaciones/assets/th-logo.jpeg" alt="Técnica Hidráulica" className="h-14 w-14 rounded-2xl object-cover ring-1 ring-white/20" />
          <div>
            <p className="text-lg font-bold">Técnica Hidráulica</p>
            <p className="text-sm text-slate-400">Plataforma de gestión empresarial</p>
          </div>
        </div>

        <div className="relative max-w-2xl">
          <p className="mb-5 text-sm font-semibold uppercase tracking-[0.2em] text-cyan-300">TH Control</p>
          <h1 className="text-5xl font-black leading-[1.08] tracking-tight">Toda la operación de TH, en un solo lugar.</h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-slate-300">
            Cotizaciones, órdenes de trabajo, campañas, trabajadores y remuneraciones con información protegida por empresa.
          </p>

          <div className="mt-10 grid grid-cols-3 gap-4 text-sm">
            {['Operación comercial', 'Google Ads', 'Personas y pagos'].map((label) => (
              <div key={label} className="rounded-2xl border border-white/10 bg-white/5 p-4 text-slate-200 backdrop-blur">
                <ShieldCheck className="mb-3 text-cyan-300" size={20} />
                {label}
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-xs text-slate-500">Acceso interno · Datos protegidos · Sesión segura</p>
      </section>}

      <section className={`flex min-h-screen items-center justify-center bg-slate-50 px-5 text-slate-950 ${scannerMode ? 'py-5' : 'py-10'}`}>
        <div className="w-full max-w-md">
          {scannerMode ? <div className="mb-5 flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-lg bg-blue-700 text-white"><ScanLine size={22} /></span>
            <h1 className="text-lg font-bold">TH Inventario</h1>
          </div> : <div className="mb-9 flex items-center gap-3 lg:hidden">
            <img src="/modulos/cotizaciones/assets/th-logo.jpeg" alt="Técnica Hidráulica" className="h-12 w-12 rounded-xl object-cover" />
            <div>
              <p className="font-bold">TH Control</p>
              <p className="text-sm text-slate-500">Técnica Hidráulica</p>
            </div>
          </div>}

          {!scannerMode ? <div className="mb-8">
            <p className="text-sm font-semibold text-blue-700">Acceso al sistema</p>
            <h2 className="mt-2 text-3xl font-black tracking-tight">{recoveryMode ? 'Recuperar contraseña' : 'Bienvenido nuevamente'}</h2>
            <p className="mt-3 text-slate-500">
              {recoveryMode ? 'Recibirás un enlace de recuperación en tu correo.' : 'Ingresa con el usuario autorizado por TH.'}
            </p>
          </div> : recoveryMode && <h2 className="mb-4 text-lg font-bold">Recuperar contraseña</h2>}

          {getSessionNotice() && <p role="status" className="mb-5 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">{getSessionNotice()}</p>}

          {scannerMode && !recoveryMode && accounts.length > 0 && <section aria-label="Operadores guardados" className="mb-4">
            <h2 className="mb-2 text-sm font-semibold text-slate-700">Operadores guardados</h2>
            <ul className="grid max-h-40 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
              {accounts.map((account) => <li key={account.email} className={`flex min-w-0 rounded-lg border bg-white ${email === account.email ? 'border-blue-600' : 'border-slate-300'}`}>
                <button type="button" onClick={() => selectOperator(account)} disabled={loading} aria-pressed={email === account.email} title={account.email} className="flex min-h-10 min-w-0 flex-1 items-center gap-2 px-2 text-left text-sm font-semibold disabled:opacity-50"><UserRound size={16} className="shrink-0" /><span className="truncate">{account.name}</span></button>
                <button type="button" onClick={() => removeOperator(account)} disabled={loading} aria-label={`Quitar a ${account.name} de este equipo`} title="Quitar de este equipo" className="grid w-9 shrink-0 place-items-center border-l border-slate-200 text-slate-500 disabled:opacity-50"><X size={16} /></button>
              </li>)}
            </ul>
          </section>}

          <form onSubmit={submit} className={scannerMode ? 'space-y-3' : 'space-y-5'}>
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-slate-700">Correo electrónico</span>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={19} />
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => { setEmail(event.target.value); if (scannerMode) { setPassword(''); setShowPassword(false); setRemember(false) } }}
                  placeholder="nombre@tecnicahidraulica.cl"
                  className="h-13 w-full rounded-xl border border-slate-300 bg-white py-3 pl-12 pr-4 outline-none transition focus:border-blue-600 focus:ring-4 focus:ring-blue-100"
                />
              </div>
            </label>

            {!recoveryMode && (
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-slate-700">Contraseña</span>
                <div className="relative">
                  <LockKeyhole className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={19} />
                  <input
                    ref={passwordRef}
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="••••••••"
                    className="h-13 w-full rounded-xl border border-slate-300 bg-white py-3 pl-12 pr-12 outline-none transition focus:border-blue-600 focus:ring-4 focus:ring-blue-100"
                  />
                  <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700">
                    {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                  </button>
                </div>
              </label>
            )}

            {scannerMode && !recoveryMode && <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} className="size-4 accent-blue-700" /> Recordar operador en este equipo
            </label>}

            <FeedbackToast message={message} onClose={() => setMessage('')} />

            <button disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-3.5 font-bold text-white shadow-lg shadow-blue-700/20 transition hover:bg-blue-800 disabled:opacity-60">
              {loading && <LoaderCircle className="animate-spin" size={18} />}
              {recoveryMode ? 'Enviar enlace' : 'Iniciar sesión'}
            </button>
          </form>

          <button onClick={() => { setRecoveryMode((value) => !value); setMessage('') }} className="mt-6 w-full text-center text-sm font-semibold text-blue-700 hover:text-blue-900">
            {recoveryMode ? 'Volver al inicio de sesión' : '¿Olvidaste tu contraseña?'}
          </button>

          {!scannerMode && <p className="mt-10 border-t border-slate-200 pt-6 text-center text-xs leading-5 text-slate-500">
            Las cuentas son creadas por la administración de TH. No compartas tu contraseña.
          </p>}
        </div>
      </section>
    </main>
  )
}
