import { dateValue } from './dates.js'
import { cleanRut, formatRut, isValidRut } from './rut.js'

export const MAX_PROSPECTS = 100
export const MAX_PROSPECT_JSON = 512_000
export const prospectScoreLimits = Object.freeze({
  compatibilidad: 30, necesidad: 25, cercania: 15, contacto: 15, recurrencia: 15,
})

const textFields = [
  ['razon_social', 'razón social', 250, true],
  ['rubro', 'rubro', 250, true],
  ['comuna', 'comuna', 150, true],
  ['region', 'región', 150, true],
  ['fuente', 'fuente', 2048, true],
  ['evidencia', 'evidencia', 20000, true],
  ['investigado_el', 'fecha de investigación', 10, true],
  ['nombre_comercial', 'nombre comercial', 250],
  ['rut', 'RUT', 20],
  ['sitio_web', 'sitio web', 2048],
  ['correo', 'correo', 254],
  ['telefono', 'teléfono', 80],
  ['direccion', 'dirección', 500],
  ['servicio', 'servicio', 500],
  ['inferencias', 'inferencias', 20000],
  ['confianza', 'confianza', 30],
]

function webUrl(value) {
  if (typeof value !== 'string' || !/^https?:\/\/[^\s]+$/i.test(value)) return null
  try {
    const url = new URL(value)
    return url.username || url.password ? null : url
  } catch {
    return null
  }
}

function identityFields(prospect) {
  const name = prospect.razon_social?.trim().toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, '')
  const rut = cleanRut(prospect.rut)
  const domain = webUrl(prospect.sitio_web)?.hostname.toLowerCase().replace(/^www\./, '')
  return [['nombre', name], ['RUT', rut], ['dominio', domain]].filter(([, value]) => value)
}

export function prepareProspectImport(json, existing, today) {
  if (json.length > MAX_PROSPECT_JSON) throw new Error('El JSON supera el tamaño permitido.')
  let records
  try {
    records = JSON.parse(json.replace(/^\uFEFF/, ''))
  } catch {
    throw new Error('El contenido no es JSON válido.')
  }
  if (!Array.isArray(records) || !records.length) throw new Error('Se requiere una lista JSON de prospectos.')
  if (records.length > MAX_PROSPECTS) throw new Error(`Máximo ${MAX_PROSPECTS} prospectos por lote.`)

  const existingKeys = new Set(existing.flatMap(prospect => identityFields(prospect).map(parts => parts.join(':'))))
  const batchKeys = new Set()
  return records.map((record, index) => {
    const row = index + 1
    if (!record || typeof record !== 'object' || Array.isArray(record)) {
      return { row, name: '', issues: ['Se requiere un objeto por prospecto.'], values: null }
    }

    const issues = []
    const values = {}
    for (const [key, label, max, required] of textFields) {
      const raw = record[key]
      const value = typeof raw === 'string' ? raw.trim() : ''
      if (raw != null && typeof raw !== 'string') issues.push(`${label}: debe ser texto.`)
      else if (!value && required) issues.push(`${label}: obligatorio.`)
      else if (value.length > max) issues.push(`${label}: máximo ${max} caracteres.`)
      else if (value.includes('\0')) issues.push(`${label}: contiene caracteres no válidos.`)
      values[key] = value || null
    }
    if (values.rut) {
      if (!/^[0-9.\s-]+[0-9kK]$/.test(values.rut) || cleanRut(values.rut).length > 9 || !isValidRut(values.rut)) issues.push('RUT no válido.')
      else values.rut = formatRut(values.rut)
    }
    if (values.correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.correo)) issues.push('Correo no válido.')
    for (const key of ['fuente', 'sitio_web']) {
      if (!values[key]) continue
      const url = webUrl(values[key])
      if (!url) issues.push(`${key}: enlace HTTP o HTTPS no válido.`)
      else values[key] = url.href
    }
    if (values.investigado_el && (dateValue(values.investigado_el) !== values.investigado_el || values.investigado_el > today)) {
      issues.push('Fecha de investigación no válida o posterior a hoy.')
    }
    values.confianza ??= 'media'
    if (!['baja', 'media', 'alta'].includes(values.confianza)) issues.push('Confianza: usa baja, media o alta.')
    for (const [key, max] of Object.entries(prospectScoreLimits)) {
      const value = record[key] ?? 0
      if (!Number.isInteger(value) || value < 0 || value > max) issues.push(`${key}: usa un entero de 0 a ${max}.`)
      values[key] = value
    }
    const keys = identityFields(values)
    for (const [label, value] of keys) {
      const key = `${label}:${value}`
      if (existingKeys.has(key)) issues.push(`Duplicado por ${label} en esta empresa.`)
      else if (batchKeys.has(key)) issues.push(`Duplicado por ${label} en el lote.`)
    }
    if (!issues.length) for (const key of keys) batchKeys.add(key.join(':'))
    return { row, name: values.razon_social || '', issues, values: issues.length ? null : values }
  })
}
