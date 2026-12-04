import { prospectScoreLimits } from '../../../shared/g-marketing-import.js'

export const stages = {
  prospecto: 'Prospecto',
  investigado: 'Investigado',
  calificado: 'Calificado',
  contactado: 'Contactado',
  interesado: 'Interesado',
  visita_tecnica: 'Visita técnica',
  presupuesto_enviado: 'Presupuesto enviado',
  negociacion: 'Negociación',
  adjudicado: 'Adjudicado',
  rechazado: 'Rechazado',
  cliente_recurrente: 'Cliente recurrente',
} as const

export type Stage = keyof typeof stages

export const criteria = [
  ['compatibilidad', 'Compatibilidad industrial', prospectScoreLimits.compatibilidad],
  ['necesidad', 'Necesidad del servicio', prospectScoreLimits.necesidad],
  ['cercania', 'Cercanía geográfica', prospectScoreLimits.cercania],
  ['contacto', 'Calidad del contacto', prospectScoreLimits.contacto],
  ['recurrencia', 'Potencial de recurrencia', prospectScoreLimits.recurrencia],
] as const

type Criterion = (typeof criteria)[number][0]

export type Prospect = Record<Criterion, number> & {
  id: string
  razon_social: string
  nombre_comercial: string | null
  rut: string | null
  sitio_web: string | null
  rubro: string
  comuna: string
  region: string
  correo: string | null
  telefono: string | null
  direccion: string | null
  fuente: string
  investigado_el: string
  confianza: string
  evidencia: string
  inferencias: string | null
  servicio: string | null
  etapa: Stage
  puntaje: number
  no_contactar: boolean
  respondio: boolean
}

export type FollowUp = {
  id: string
  prospecto_id: string
  dia: number
  vence_el: string
  estado: 'pendiente' | 'completado' | 'cancelado'
}

export const draftStates = {
  borrador: 'Pendiente de revisión',
  aprobado: 'Aprobado',
  rechazado: 'Rechazado',
  cancelado: 'Cancelado',
} as const

export type Draft = {
  id: string
  prospecto_id: string
  canal: 'correo' | 'whatsapp' | 'propuesta'
  asunto: string
  cuerpo: string
  estado: keyof typeof draftStates
  revisado_at: string | null
}

export type Tender = {
  id: string
  portal: string
  codigo: string
  comprador: string
  descripcion: string
  ubicacion: string | null
  publicada_el: string | null
  cierre_el: string
  presupuesto: string | null
  enlace: string
  requisitos: string | null
  documentacion: string | null
  riesgos: string | null
  compatibilidad: number
  estado: 'en_revision' | 'priorizada' | 'descartada'
}

export type TenderLookup = Pick<Tender, 'portal' | 'codigo' | 'comprador' | 'descripcion' | 'ubicacion' | 'publicada_el' | 'presupuesto'> & { cierre_el: string | null }

export const portals = ['Mercado Público', 'Wherex', 'RedNegocios', 'SICEP', 'Otro portal autorizado']
const clp = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' })
const santiago = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit',
})

export function todayInSantiago() {
  const parts = santiago.formatToParts(new Date())
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value
  return [value('year'), value('month'), value('day')].join('-')
}

export function dateLabel(date: string) {
  return date.slice(0, 10).split('-').reverse().join('/')
}

export function clpLabel(amount: string) {
  return clp.format(BigInt(amount))
}

export function priority(score: number) {
  if (score >= 80) return 'Alta'
  if (score >= 60) return 'Media'
  if (score >= 40) return 'Baja'
  return 'En observación'
}

export function isClosed(stage: Stage) {
  return stage === 'adjudicado' || stage === 'rechazado' || stage === 'cliente_recurrente'
}

export function normalizeSearch(value: string) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
}

export function safeUrl(value: string) {
  try {
    const url = new URL(value)
    if (url.protocol === 'https:' || url.protocol === 'http:') return url.href
  } catch {}
  return undefined
}
