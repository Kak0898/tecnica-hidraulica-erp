import { useEffect, useState, type ReactNode } from 'react'
import { CalendarClock, ClipboardCheck, Kanban, Plus, Radar, RefreshCw, Target, Upload, UsersRound } from 'lucide-react'
import { Card } from '../components/Card'
import { useEmpresa } from '../lib/empresa'
import { usePermisos } from '../lib/permisos'
import { supabase } from '../lib/supabase'
import { DraftForm, Field, inputClass, primary, ProspectForm, secondary, TenderForm, TenderLookupForm } from './g-marketing/forms'
import { ProspectImport } from './g-marketing/ProspectImport'
import { type ProspectImportValues } from '../../shared/g-marketing-import.js'
import {
  clpLabel, dateLabel, draftStates, isClosed, normalizeSearch, priority, safeUrl, stages, todayInSantiago,
  type Draft, type FollowUp, type Prospect, type Stage, type Tender, type TenderLookup,
} from './g-marketing/model'

const sections = [
  ['prospectos', 'Prospectos', Radar],
  ['pipeline', 'Pipeline', Kanban],
  ['seguimientos', 'Seguimientos', CalendarClock],
  ['licitaciones', 'Licitaciones', Target],
  ['borradores', 'Aprobaciones', ClipboardCheck],
] as const

type Section = (typeof sections)[number][0]
type Table = 'gm_prospectos' | 'gm_seguimientos' | 'gm_licitaciones' | 'gm_borradores'
type Values = Record<string, string | number | boolean | null>
type Form =
  | { kind: 'prospecto'; prospect?: Prospect }
  | { kind: 'importar_prospectos' }
  | { kind: 'licitacion'; imported?: TenderLookup }
  | { kind: 'consulta_licitacion' }
  | { kind: 'borrador'; prospect: Prospect; draft?: Draft }

type Records = { prospects: Prospect[]; followUps: FollowUp[]; tenders: Tender[]; drafts: Draft[] }

function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-base text-slate-600">{children}</p>
}

function Badge({ children, tone = 'slate' }: { children: ReactNode; tone?: 'slate' | 'blue' | 'amber' | 'green' }) {
  const classes = {
    slate: 'bg-slate-100 text-slate-700', blue: 'bg-blue-100 text-blue-900',
    amber: 'bg-amber-100 text-amber-900', green: 'bg-emerald-100 text-emerald-900',
  }
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-sm font-semibold ${classes[tone]}`}>{children}</span>
}

function SourceLink({ url, children }: { url: string; children: ReactNode }) {
  const href = safeUrl(url)
  return href && <a href={href} target="_blank" rel="noopener noreferrer" className="font-semibold text-blue-800 underline underline-offset-2">{children}</a>
}

function Metric({ label, count, icon: Icon }: { label: string; count: number; icon: typeof Radar }) {
  return <Card className="flex items-start justify-between gap-3">
    <div>
      <div className="text-sm font-semibold text-slate-600">{label}</div>
      <div className="mt-2 text-3xl font-bold tabular-nums text-slate-950">{count}</div>
    </div>
    <Icon className="shrink-0 text-blue-700" size={20} aria-hidden="true" />
  </Card>
}

function StageSelect({ prospect, disabled, onChange }: {
  prospect: Prospect; disabled: boolean; onChange: (stage: Stage) => void
}) {
  return <Field label={`Etapa de ${prospect.razon_social}`}>
    <select className={inputClass} value={prospect.etapa} disabled={disabled} onChange={(event) => onChange(event.target.value as Stage)}>
      {Object.entries(stages).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select>
  </Field>
}

export function GMarketing() {
  const { activeEmpresaId } = useEmpresa()
  const { isAdmin } = usePermisos()
  const [section, setSection] = useState<Section>('prospectos')
  const [records, setRecords] = useState<Records | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [notice, setNotice] = useState<{ message: string; tone: 'success' | 'error' } | null>(null)
  const [form, setForm] = useState<Form | null>(null)
  const [search, setSearch] = useState('')
  const [priorityOnly, setPriorityOnly] = useState(false)
  const [showHistory, setShowHistory] = useState(false)

  async function refresh() {
    setLoading(true)
    setLoadError('')
    try {
      const [prospects, followUps, tenders, drafts] = await Promise.all([
        supabase.from('gm_prospectos').select().eq('empresa_id', activeEmpresaId).order('puntaje', { ascending: false }).order('created_at', { ascending: false }),
        supabase.from('gm_seguimientos').select().eq('empresa_id', activeEmpresaId).order('vence_el'),
        supabase.from('gm_licitaciones').select().eq('empresa_id', activeEmpresaId).order('cierre_el'),
        supabase.from('gm_borradores').select().eq('empresa_id', activeEmpresaId).order('created_at', { ascending: false }),
      ])
      const error = [prospects, followUps, tenders, drafts].find((result) => result.error)?.error
      if (error) {
        setLoadError(/tabla gm_.*no existe/i.test(error.message)
          ? 'La base de esta intranet requiere la migración de TH G-Marketing.'
          : error.message)
        return
      }
      setRecords({ prospects: prospects.data, followUps: followUps.data, tenders: tenders.data, drafts: drafts.data })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void refresh() }, [activeEmpresaId])

  async function save(table: Table, values: Values, id?: string, expected: Values = {}) {
    setSaving(true)
    setNotice(null)
    try {
      const query = supabase.from(table)
      if (id) {
        query.update(values).eq('empresa_id', activeEmpresaId).eq('id', id)
        for (const [column, value] of Object.entries(expected)) query.eq(column, value)
      } else {
        query.insert({ ...values, empresa_id: activeEmpresaId })
      }
      const result = await query
      if (result.error || !result.data?.length) {
        const message = result.error?.code === '23505' ? 'Ya existe un registro con estos datos de identificación.' :
          result.error?.message || 'El registro ya no está disponible. Actualiza el panel e inténtalo de nuevo.'
        setNotice({ message, tone: 'error' })
        return false
      }
      setForm(null)
      setNotice({ message: 'Cambio guardado.', tone: 'success' })
      await refresh()
      return true
    } finally {
      setSaving(false)
    }
  }

  async function importProspects(values: ProspectImportValues[]) {
    if (!activeEmpresaId || saving || !values.length) return
    setSaving(true)
    setNotice(null)
    try {
      const { data, error } = await supabase.from('gm_prospectos')
        .insert(values.map((row) => ({ ...row, empresa_id: activeEmpresaId }))).select('id')
      if (error?.code === '23505') {
        setNotice({ message: 'El lote no se guardó: apareció un duplicado. Revisa la vista previa actualizada.', tone: 'error' })
        await refresh()
      } else if (error || data?.length !== values.length) {
        setNotice({ message: error?.message || 'No se pudo confirmar la importación. Actualiza y revisa antes de reintentar.', tone: 'error' })
      } else {
        setForm(null)
        setNotice({ message: `${data.length} prospectos importados.`, tone: 'success' })
        await refresh()
      }
    } finally {
      setSaving(false)
    }
  }

  const { prospects = [], followUps = [], tenders = [], drafts = [] } = records ?? {}
  const prospectMap = new Map(prospects.map((prospect) => [prospect.id, prospect]))
  const today = todayInSantiago()
  const pending = followUps.filter((item) => item.estado === 'pendiente')
  const needsReview = drafts.filter((item) => item.estado === 'borrador')
  const urgentUntil = new Date(`${today}T00:00:00Z`)
  urgentUntil.setUTCDate(urgentUntil.getUTCDate() + 7)
  const urgentDate = urgentUntil.toISOString().slice(0, 10)
  const urgent = tenders.filter((item) => item.estado !== 'descartada' && item.cierre_el >= today && item.cierre_el <= urgentDate)
  const filtered = prospects.filter((item) => {
    if (priorityOnly && item.puntaje < 80) return false
    const searchable = [item.razon_social, item.nombre_comercial, item.rut, item.rubro, item.comuna, item.region, item.servicio].join(' ')
    return normalizeSearch(searchable).includes(normalizeSearch(search))
  })
  const blocked = loading || saving || Boolean(loadError)

  function newDraft(prospect: Prospect) {
    setSection('borradores')
    setForm({ kind: 'borrador', prospect })
  }

  function changeStage(prospect: Prospect, stage: Stage) {
    void save('gm_prospectos', { etapa: stage }, prospect.id, { etapa: prospect.etapa })
  }

  function reviewDraft(draft: Draft, state: 'aprobado' | 'rechazado') {
    void save('gm_borradores', { estado: state }, draft.id, {
      estado: 'borrador', asunto: draft.asunto, cuerpo: draft.cuerpo, canal: draft.canal,
    })
  }

  return <div className="mx-auto max-w-[96rem] space-y-5 pb-8">
    <header className="rounded-2xl bg-[#091525] p-5 text-white sm:p-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-1 text-sm font-semibold text-cyan-200">Inteligencia comercial</p>
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">TH G-Marketing</h2>
          <p className="mt-2 text-base text-slate-300">Prospección B2B, seguimiento comercial y licitaciones.</p>
        </div>
        <button type="button" className={secondary} onClick={() => void refresh()} disabled={loading || saving}>
          <RefreshCw size={17} aria-hidden="true" /> Actualizar
        </button>
      </div>
    </header>
    {loadError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-900">{loadError}</p>}
    {loading && <p role="status" className="text-sm font-semibold text-slate-600">Cargando datos comerciales…</p>}
    {records && <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-4">
        <Metric label="Prospectos en gestión" count={prospects.filter((item) => !isClosed(item.etapa)).length} icon={UsersRound} />
        <Metric label="Seguimientos hasta hoy" count={pending.filter((item) => item.vence_el <= today).length} icon={CalendarClock} />
        <Metric label="Licitaciones próximas a cerrar" count={urgent.length} icon={Target} />
        <Metric label="Borradores por revisar" count={needsReview.length} icon={ClipboardCheck} />
      </div>
      <nav aria-label="Secciones de TH G-Marketing" className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-2">
        {sections.map(([key, name, Icon]) => <button
          key={key} type="button" aria-current={section === key ? 'page' : undefined} disabled={saving}
          onClick={() => { setSection(key); setForm(null); setShowHistory(false) }}
          className={`flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-blue-700 ${section === key ? 'bg-blue-100 text-blue-950' : 'text-slate-700 hover:bg-slate-100'}`}
        >
          <Icon size={17} aria-hidden="true" /> {name}
        </button>)}
      </nav>
      {notice && <p role={notice.tone === 'error' ? 'alert' : 'status'} className={`rounded-lg border px-4 py-3 text-sm font-semibold ${notice.tone === 'error' ? 'border-red-200 bg-red-50 text-red-900' : 'border-emerald-200 bg-emerald-50 text-emerald-900'}`}>
        {notice.message}
      </p>}

      {form?.kind === 'prospecto' && <ProspectForm key={form.prospect?.id ?? 'nuevo'} prospect={form.prospect} saving={saving} onClose={() => setForm(null)} onSave={(values) => save('gm_prospectos', values, form.prospect?.id)} />}
      {form?.kind === 'importar_prospectos' && <ProspectImport prospects={prospects} today={today} saving={saving} blocked={blocked} onClose={() => setForm(null)} onImport={importProspects} />}
      {form?.kind === 'consulta_licitacion' && <TenderLookupForm onClose={() => setForm(null)} onFound={(imported) => setForm({ kind: 'licitacion', imported })} />}
      {form?.kind === 'licitacion' && <TenderForm key={form.imported?.codigo ?? 'manual'} imported={form.imported} saving={saving} onClose={() => setForm(null)} onSave={(values) => save('gm_licitaciones', values)} />}
      {form?.kind === 'borrador' && <DraftForm key={form.draft?.id ?? form.prospect.id} prospect={form.prospect} draft={form.draft} saving={saving} onClose={() => setForm(null)} onSave={(values) => save('gm_borradores', form.draft ? values : { ...values, prospecto_id: form.prospect.id }, form.draft?.id)} />}

      {(section === 'prospectos' || section === 'pipeline') && <>
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-52 flex-1 sm:max-w-md">
            <Field label="Buscar por empresa, rubro o comuna"><input type="search" className={inputClass} value={search} onChange={(event) => setSearch(event.target.value)} /></Field>
          </div>
          <label className="flex min-h-11 items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={priorityOnly} onChange={(event) => setPriorityOnly(event.target.checked)} /> Solo prioridad alta</label>
          <button type="button" className={`${primary} sm:ml-auto`} disabled={blocked} onClick={() => setForm({ kind: 'prospecto' })}><Plus size={17} aria-hidden="true" /> Registrar prospecto</button>
          {section === 'prospectos' && <button type="button" className={secondary} disabled={blocked} onClick={() => { setNotice(null); setForm({ kind: 'importar_prospectos' }) }}><Upload size={17} aria-hidden="true" /> Importar JSON</button>}
        </div>
        {!filtered.length && <Empty>{search || priorityOnly ? 'No hay prospectos que coincidan con estos filtros.' : 'Registra un prospecto y su fuente para iniciar la prospección.'}</Empty>}
      </>}

      {section === 'prospectos' && <div className="grid gap-3 2xl:grid-cols-2">
        {filtered.map((item) => <Card key={item.id}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="break-words text-xl font-bold text-slate-950">{item.razon_social}</h3>
              <p className="mt-1 text-sm text-slate-600">{item.rubro} · {item.comuna}, {item.region}</p>
            </div>
            <Badge tone={item.puntaje >= 80 ? 'blue' : 'slate'}>{item.puntaje}/100 · {priority(item.puntaje)}</Badge>
          </div>
          <p className="mt-3 break-words text-base"><strong>Evidencia</strong> · {item.evidencia}</p>
          {item.inferencias && <p className="mt-2 break-words text-slate-700"><strong>Hipótesis</strong> · {item.inferencias}</p>}
          {item.servicio && <p className="mt-2 break-words text-slate-700"><strong>Servicio potencial</strong> · {item.servicio}</p>}
          <p className="mt-3 text-sm text-slate-600"><SourceLink url={item.fuente}>Fuente registrada</SourceLink> · {dateLabel(item.investigado_el)} · Confianza {item.confianza}</p>
          {(item.correo || item.telefono) && <p className="mt-2 break-words text-sm text-slate-700">{[item.correo, item.telefono].filter(Boolean).join(' · ')}</p>}
          <div className="mt-4 space-y-3 border-t border-slate-200 pt-4">
            <StageSelect prospect={item} disabled={blocked} onChange={(stage) => changeStage(item, stage)} />
            {item.etapa === 'prospecto' || item.etapa === 'investigado' || item.etapa === 'calificado' ? <p className="text-sm text-slate-600">Marca «Contactado» al registrar la presentación comercial del día 0.</p> : null}
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-sm font-semibold">
                <input type="checkbox" checked={item.no_contactar} disabled={blocked} onChange={(event) => void save('gm_prospectos', { no_contactar: event.target.checked }, item.id)} /> No contactar
              </label>
              <label className="flex items-center gap-2 text-sm font-semibold">
                <input type="checkbox" checked={item.respondio} disabled={blocked} onChange={(event) => void save('gm_prospectos', { respondio: event.target.checked }, item.id)} /> Respondió
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={secondary} disabled={blocked} onClick={() => setForm({ kind: 'prospecto', prospect: item })}>Editar ficha</button>
              <button type="button" className={primary} disabled={blocked || item.no_contactar || isClosed(item.etapa)} onClick={() => newDraft(item)}>Preparar borrador</button>
            </div>
          </div>
        </Card>)}
      </div>}

      {section === 'pipeline' && filtered.length > 0 && <div tabIndex={0} aria-label="Tablero de etapas comerciales" role="region" className="max-w-full overflow-x-auto rounded-xl focus-visible:outline-2 focus-visible:outline-blue-700">
        <div className="flex w-max gap-3 pb-3">
          {Object.entries(stages).map(([stage, label]) => {
            const items = filtered.filter((item) => item.etapa === stage)
            return <section key={stage} aria-label={label} className="w-64 space-y-3 rounded-xl border border-slate-200 bg-slate-100 p-3">
              <h3 className="flex min-h-10 items-center justify-between gap-2 font-bold">{label}<Badge>{items.length}</Badge></h3>
              {!items.length && <p className="text-sm text-slate-600">Sin prospectos.</p>}
              {items.map((item) => <Card className="space-y-3 !p-3" key={item.id}>
                <h4 className="break-words font-bold text-slate-950">{item.razon_social}</h4>
                <p className="text-sm text-slate-600">{item.comuna} · {item.puntaje}/100</p>
                <StageSelect prospect={item} disabled={blocked} onChange={(next) => changeStage(item, next)} />
              </Card>)}
            </section>
          })}
        </div>
      </div>}

      {section === 'seguimientos' && <>
        <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={showHistory} onChange={(event) => setShowHistory(event.target.checked)} /> Mostrar el historial</label>
        {!(showHistory ? followUps : pending).length && <Empty>Los seguimientos aparecen al marcar un prospecto como contactado.</Empty>}
        <div className="space-y-3">
          {(showHistory ? followUps : pending).map((item) => <Card key={item.id} className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-bold">{prospectMap.get(item.prospecto_id)?.razon_social}</h3>
              <p className="mt-1 text-sm text-slate-600">Día {item.dia} · {dateLabel(item.vence_el)}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={item.estado === 'pendiente' && item.vence_el <= today ? 'amber' : 'slate'}>{
                item.estado === 'pendiente' && item.vence_el < today ? 'Vencido' : { pendiente: 'Pendiente', completado: 'Completado', cancelado: 'Cancelado' }[item.estado]
              }</Badge>
              {item.estado === 'pendiente' && <>
                <button type="button" className={secondary} disabled={blocked} onClick={() => void save('gm_seguimientos', { estado: 'completado' }, item.id)}>Completar</button>
                <button type="button" className={secondary} disabled={blocked} onClick={() => void save('gm_seguimientos', { estado: 'cancelado' }, item.id)}>Cancelar seguimiento</button>
              </>}
            </div>
          </Card>)}
        </div>
      </>}

      {section === 'licitaciones' && <>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-slate-700">Registro manual de oportunidades y vencimientos.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={secondary} disabled={blocked || form?.kind === 'consulta_licitacion'} onClick={() => setForm({ kind: 'consulta_licitacion' })}>Consultar Mercado Público</button>
            <button type="button" className={primary} disabled={blocked} onClick={() => setForm({ kind: 'licitacion' })}><Plus size={17} aria-hidden="true" /> Registrar licitación</button>
          </div>
        </div>
        {!tenders.length && <Empty>No hay licitaciones registradas.</Empty>}
        <div className="grid gap-3 2xl:grid-cols-2">
          {tenders.map((item) => <Card key={item.id} className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-blue-800">{item.portal} · {item.codigo}</p>
                <h3 className="mt-1 break-words text-xl font-bold">{item.comprador}</h3>
              </div>
              {item.cierre_el < today && <Badge>Vencida</Badge>}
              {item.estado !== 'descartada' && item.cierre_el >= today && item.cierre_el <= urgentDate && <Badge tone="amber">{item.cierre_el === today ? 'Cierra hoy' : 'Cierra en los próximos 7 días'}</Badge>}
            </div>
            <p className="whitespace-pre-wrap break-words">{item.descripcion}</p>
            <p className="text-sm text-slate-600">Cierre {dateLabel(item.cierre_el)} · {item.compatibilidad}/100 de compatibilidad</p>
            <p className="text-sm text-slate-600">{item.presupuesto == null ? 'Presupuesto sin informar' : clpLabel(item.presupuesto)}{item.ubicacion ? ` · ${item.ubicacion}` : ''}</p>
            {(item.requisitos || item.documentacion || item.riesgos) && <details className="rounded-lg bg-slate-50 p-3">
              <summary className="cursor-pointer font-semibold">Requisitos y antecedentes</summary>
              {item.requisitos && <p className="mt-2 whitespace-pre-wrap break-words"><strong>Requisitos técnicos</strong> · {item.requisitos}</p>}
              {item.documentacion && <p className="mt-2 whitespace-pre-wrap break-words"><strong>Documentación</strong> · {item.documentacion}</p>}
              {item.riesgos && <p className="mt-2 whitespace-pre-wrap break-words"><strong>Riesgos</strong> · {item.riesgos}</p>}
            </details>}
            <SourceLink url={item.enlace}>Ver publicación original</SourceLink>
            <Field label={`Estado de ${item.codigo}`}>
              <select className={inputClass} value={item.estado} disabled={blocked} onChange={(event) => void save('gm_licitaciones', { estado: event.target.value }, item.id)}>
                <option value="en_revision">En revisión</option>
                <option value="priorizada">Priorizada</option>
                <option value="descartada">Descartada</option>
              </select>
            </Field>
          </Card>)}
        </div>
      </>}

      {section === 'borradores' && <>
        <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={showHistory} onChange={(event) => setShowHistory(event.target.checked)} /> Mostrar el historial</label>
        {!(showHistory ? drafts : needsReview).length && <Empty>Para preparar una comunicación, abre la ficha de un prospecto y elige «Preparar borrador».</Empty>}
        <div className="space-y-3">
          {(showHistory ? drafts : needsReview).map((item) => {
            const prospect = prospectMap.get(item.prospecto_id)
            return <Card key={item.id} className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-blue-800">{prospect?.razon_social} · {{ correo: 'Correo', whatsapp: 'WhatsApp', propuesta: 'Propuesta' }[item.canal]}</p>
                  <h3 className="mt-1 break-words text-xl font-bold">{item.asunto}</h3>
                </div>
                <Badge tone={item.estado === 'aprobado' ? 'green' : 'slate'}>{draftStates[item.estado]}</Badge>
              </div>
              <p className="whitespace-pre-wrap break-words rounded-xl bg-slate-50 p-4">{item.cuerpo}</p>
              {item.revisado_at && <p className="text-sm text-slate-600">Revisión: {new Date(item.revisado_at).toLocaleString('es-CL', { timeZone: 'America/Santiago' })}</p>}
              {item.estado === 'borrador' && <div className="flex flex-wrap gap-2">
                {prospect && <button type="button" className={secondary} disabled={blocked} onClick={() => setForm({ kind: 'borrador', prospect, draft: item })}>Editar texto</button>}
                {isAdmin ? <>
                  <button type="button" className={primary} disabled={blocked} onClick={() => reviewDraft(item, 'aprobado')}>Aprobar borrador</button>
                  <button type="button" className={secondary} disabled={blocked} onClick={() => reviewDraft(item, 'rechazado')}>Rechazar</button>
                </> : <p className="self-center text-sm text-slate-600">Revisión a cargo de un administrador.</p>}
              </div>}
            </Card>
          })}
        </div>
      </>}
    </>}
  </div>
}
