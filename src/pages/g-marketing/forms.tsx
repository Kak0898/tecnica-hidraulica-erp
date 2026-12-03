import { useEffect, useRef, useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from 'react'
import { Card } from '../../components/Card'
import { supabase } from '../../lib/supabase'
import { formatRut, isValidRut } from '../../../shared/rut.js'
import { criteria, portals, safeUrl, todayInSantiago, type Draft, type Prospect, type TenderLookup } from './model'

export const inputClass = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-950 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200 disabled:bg-slate-100'
export const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-bold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-50'
export const secondary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-50'

type Save = (values: Record<string, string | number | null>) => Promise<boolean>

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="grid content-start gap-1.5 text-sm font-semibold text-slate-700">{label}{children}</label>
}

function Input({ label, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return <Field label={label}><input {...props} className={inputClass} /></Field>
}

function Notes({ label, name, value, required, rows = 3 }: {
  label: string; name: string; value?: string | null; required?: boolean; rows?: number
}) {
  return <Field label={label}><textarea name={name} defaultValue={value ?? ''} required={required} rows={rows} maxLength={20000} className={inputClass} /></Field>
}

function collect(event: FormEvent<HTMLFormElement>) {
  event.preventDefault()
  return Object.fromEntries([...new FormData(event.currentTarget)].map(([key, value]) => [key, String(value).trim() || null]))
}

function FormCard({ title, children, onClose, onSubmit, saving }: {
  title: string; children: ReactNode; onClose: () => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void; saving: boolean
}) {
  const titleRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => { titleRef.current?.focus() }, [])

  return <Card>
    <h3 tabIndex={-1} ref={titleRef} className="mb-4 text-lg font-bold text-slate-950">{title}</h3>
    <form onSubmit={onSubmit} className="space-y-4">
      <fieldset disabled={saving} className="space-y-4">{children}</fieldset>
      <div className="flex flex-wrap gap-2">
        <button className={primary} disabled={saving} type="submit">{saving ? 'Guardando…' : 'Guardar'}</button>
        <button className={secondary} disabled={saving} type="button" onClick={onClose}>Cancelar</button>
      </div>
    </form>
  </Card>
}

export function ProspectForm({ prospect, onSave, saving, onClose }: {
  prospect?: Prospect; onSave: Save; saving: boolean; onClose: () => void
}) {
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    const fields: Record<string, string | number | null> = collect(event)
    const rut = fields.rut
    if (typeof rut === 'string' && !isValidRut(rut)) {
      setError('Revisa el número y el dígito verificador del RUT.')
      return
    }
    if (!safeUrl(String(fields.fuente)) || (fields.sitio_web && !safeUrl(String(fields.sitio_web)))) {
      setError('Ingresa enlaces HTTP o HTTPS para la fuente y el sitio web.')
      return
    }
    if (typeof rut === 'string') fields.rut = formatRut(rut)
    for (const [name] of criteria) fields[name] = Number(fields[name] || 0)
    setError('')
    await onSave(fields)
  }

  return <FormCard title={prospect ? 'Editar prospecto' : 'Registrar prospecto'} onSubmit={submit} onClose={onClose} saving={saving}>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <Input label="Razón social" name="razon_social" maxLength={250} required defaultValue={prospect?.razon_social} />
      <Input label="Nombre comercial" name="nombre_comercial" defaultValue={prospect?.nombre_comercial ?? ''} />
      <Input label="RUT empresarial público" name="rut" defaultValue={prospect?.rut ?? ''} />
      <Input label="Rubro" name="rubro" required defaultValue={prospect?.rubro} />
      <Input label="Comuna" name="comuna" required defaultValue={prospect?.comuna} />
      <Input label="Región" name="region" required defaultValue={prospect?.region ?? 'Metropolitana'} />
      <Input label="Sitio web" name="sitio_web" type="url" defaultValue={prospect?.sitio_web ?? ''} />
      <Input label="Correo comercial publicado" name="correo" type="email" defaultValue={prospect?.correo ?? ''} />
      <Input label="Teléfono comercial" name="telefono" type="tel" defaultValue={prospect?.telefono ?? ''} />
      <Input label="Dirección empresarial" name="direccion" defaultValue={prospect?.direccion ?? ''} />
      <Input label="Enlace a la fuente autorizada" name="fuente" type="url" required defaultValue={prospect?.fuente} />
      <Input label="Fecha de investigación" name="investigado_el" type="date" required max={todayInSantiago()} defaultValue={prospect?.investigado_el ?? todayInSantiago()} />
      <Field label="Nivel de confianza">
        <select name="confianza" defaultValue={prospect?.confianza ?? 'media'} className={inputClass}>
          <option value="baja">Baja</option><option value="media">Media</option><option value="alta">Alta</option>
        </select>
      </Field>
      <Input label="Servicio TH potencialmente relevante" name="servicio" defaultValue={prospect?.servicio ?? ''} />
    </div>
    <div className="grid gap-3 md:grid-cols-2">
      <Notes label="Hechos comprobados en la fuente" name="evidencia" value={prospect?.evidencia} required />
      <Notes label="Inferencias o necesidades por confirmar" name="inferencias" value={prospect?.inferencias} />
    </div>
    <fieldset className="rounded-xl border border-slate-200 p-4">
      <legend className="px-2 text-sm font-bold text-slate-900">Puntaje comercial</legend>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {criteria.map(([name, label, limit]) => <Input key={name} label={`${label} (0–${limit})`} name={name} type="number" required min={0} max={limit} defaultValue={prospect?.[name] ?? 0} />)}
      </div>
    </fieldset>
    {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
  </FormCard>
}

export function DraftForm({ prospect, draft, onSave, saving, onClose }: {
  prospect: Prospect; draft?: Draft; onSave: Save; saving: boolean; onClose: () => void
}) {
  const [channel, setChannel] = useState<Draft['canal']>(draft?.canal ?? 'correo')
  const [subject, setSubject] = useState(draft?.asunto ?? '')
  const [body, setBody] = useState(draft?.cuerpo ?? '')

  function fillTemplate() {
    const name = prospect.nombre_comercial || prospect.razon_social
    const topic = prospect.servicio || 'servicios hidráulicos y mantenimiento industrial'
    setSubject(`Conversación con ${name}`.slice(0, 250))
    if (channel === 'whatsapp') {
      setBody(`Hola, equipo de ${name}. Les contacto de Técnica Hidráulica Ltda. ¿Podríamos conversar brevemente para saber si ${topic} les resulta relevante y con quién convendría revisarlo?`)
      return
    }
    const nextStep = channel === 'propuesta'
      ? 'Sugerimos revisar el alcance técnico en una reunión para confirmar requisitos y preparar una cotización.'
      : '¿Podríamos coordinar una breve conversación con la persona encargada de mantenimiento u operaciones?'
    setBody(`Hola, equipo de ${name}:\n\nLes escribo de Técnica Hidráulica Ltda. para consultar si tienen necesidades relacionadas con ${topic}.\n\n${nextStep}\n\nSaludos,\nTécnica Hidráulica Ltda.`)
  }

  return <FormCard title={`Borrador para ${prospect.razon_social}`} onClose={onClose} saving={saving} onSubmit={(event) => { void onSave(collect(event)) }}>
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Canal"><select name="canal" className={inputClass} value={channel} onChange={(event) => setChannel(event.target.value as Draft['canal'])}>
        <option value="correo">Correo</option><option value="whatsapp">WhatsApp</option><option value="propuesta">Propuesta</option>
      </select></Field>
      <Field label="Asunto o título"><input name="asunto" className={inputClass} value={subject} onChange={(event) => setSubject(event.target.value)} maxLength={250} required /></Field>
    </div>
    <button className={secondary} type="button" disabled={Boolean(subject || body)} onClick={fillTemplate}>Preparar texto inicial</button>
    <Field label="Contenido"><textarea name="cuerpo" className={inputClass} rows={8} maxLength={20000} value={body} onChange={(event) => setBody(event.target.value)} required /></Field>
    <p className="text-sm text-slate-600">Un administrador revisará este contenido. Guardar el borrador no inicia un envío.</p>
  </FormCard>
}

export function TenderLookupForm({ onFound, onClose }: { onFound: (tender: TenderLookup) => void; onClose: () => void }) {
  const [error, setError] = useState('')
  const [looking, setLooking] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    const { codigo } = collect(event)
    setLooking(true)
    setError('')
    try {
      const result = await supabase.functions.invoke('consultar-mercado-publico', { body: { codigo } })
      if (result.error) setError(result.error.message)
      else onFound(result.data as TenderLookup)
    } finally {
      setLooking(false)
    }
  }

  return <Card>
    <h3 className="mb-4 text-lg font-bold text-slate-950">Consultar en Mercado Público</h3>
    <form onSubmit={submit} className="space-y-3">
      <Input label="Identificador de licitación pública" name="codigo" required disabled={looking} maxLength={100} />
      {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button className={primary} disabled={looking} type="submit">{looking ? 'Consultando…' : 'Consultar por código'}</button>
        <button className={secondary} disabled={looking} type="button" onClick={onClose}>Cancelar</button>
      </div>
    </form>
  </Card>
}

export function TenderForm({ imported, onSave, saving, onClose }: {
  imported?: TenderLookup; onSave: Save; saving: boolean; onClose: () => void
}) {
  const [error, setError] = useState('')
  function submit(event: FormEvent<HTMLFormElement>) {
    const fields = collect(event)
    if (!safeUrl(String(fields.enlace))) {
      setError('Ingresa un enlace HTTP o HTTPS a la publicación original.')
      return
    }
    if (fields.publicada_el && fields.cierre_el && fields.cierre_el < fields.publicada_el) {
      setError('El cierre debe ser posterior o igual a la publicación.')
      return
    }
    setError('')
    void onSave(fields)
  }
  return <FormCard title="Registrar licitación" onSubmit={submit} saving={saving} onClose={onClose}>
    {imported && <p className="text-sm text-slate-600">Datos consultados en Mercado Público. Revisa los campos y agrega el enlace de la publicación original.</p>}
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <Field label="Portal"><select className={inputClass} name="portal" defaultValue={imported?.portal}>{portals.map((portal) => <option key={portal}>{portal}</option>)}</select></Field>
      <Input label="Identificador" name="codigo" required defaultValue={imported?.codigo} />
      <Input label="Organismo comprador" name="comprador" required defaultValue={imported?.comprador} />
      <Input label="Ubicación" name="ubicacion" defaultValue={imported?.ubicacion ?? ''} />
      <Input label="Enlace original" name="enlace" type="url" required />
      <Input label="Fecha de publicación" name="publicada_el" type="date" defaultValue={imported?.publicada_el ?? ''} />
      <Input label="Fecha de cierre" name="cierre_el" type="date" required defaultValue={imported?.cierre_el ?? ''} />
      <Input label="Presupuesto disponible (CLP)" name="presupuesto" type="number" min={0} step={1} defaultValue={imported?.presupuesto ?? ''} />
      <Input label="Compatibilidad (0–100)" name="compatibilidad" type="number" min={0} max={100} defaultValue={0} required />
    </div>
    <Notes label="Descripción" name="descripcion" value={imported?.descripcion} required />
    <div className="grid gap-3 lg:grid-cols-3">
      <Notes label="Requisitos técnicos" name="requisitos" />
      <Notes label="Documentación requerida" name="documentacion" />
      <Notes label="Riesgos y pendientes" name="riesgos" />
    </div>
    {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
  </FormCard>
}
