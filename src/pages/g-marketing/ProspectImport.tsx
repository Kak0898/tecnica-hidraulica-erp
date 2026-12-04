import { useEffect, useMemo, useRef, useState } from 'react'
import { ClipboardCheck, Upload } from 'lucide-react'
import { Card } from '../../components/Card'
import { MAX_PROSPECT_JSON, prepareProspectImport, type ProspectImportValues } from '../../../shared/g-marketing-import.js'
import { Field, inputClass, primary, secondary } from './forms'
import { type Prospect } from './model'

export function ProspectImport({ prospects, today, saving, blocked, onClose, onImport }: {
  prospects: Prospect[]
  today: string
  saving: boolean
  blocked: boolean
  onClose: () => void
  onImport: (values: ProspectImportValues[]) => Promise<void>
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  const [json, setJson] = useState('')
  const [reviewed, setReviewed] = useState<string | null>(null)
  const [fileError, setFileError] = useState('')
  const [readingFile, setReadingFile] = useState(false)
  const [excluded, setExcluded] = useState<Set<number>>(new Set())
  const preview = useMemo(() => {
    if (reviewed === null) return null
    try {
      return { rows: prepareProspectImport(reviewed, prospects, today), error: '' }
    } catch (error) {
      return { rows: [], error: error instanceof Error ? error.message : 'No se pudo revisar el JSON.' }
    }
  }, [reviewed, prospects, today])
  const selected = preview?.rows.flatMap(({ row, values }) => values && !excluded.has(row) ? [values] : []) ?? []
  const invalid = preview?.rows.filter(({ values }) => !values).length ?? 0

  useEffect(() => { heading.current?.focus() }, [])

  function replaceInput(value: string) {
    setJson(value)
    setReviewed(null)
    setExcluded(new Set())
    setFileError('')
  }

  async function readFile(file?: File) {
    if (!file) return
    if (file.size > MAX_PROSPECT_JSON) {
      replaceInput('')
      setFileError('El archivo supera el tamaño permitido.')
      return
    }
    setReadingFile(true)
    try {
      replaceInput(await file.text())
    } catch {
      replaceInput('')
      setFileError('No se pudo leer el archivo.')
    } finally {
      setReadingFile(false)
    }
  }

  return <Card className="space-y-4">
    <h3 tabIndex={-1} ref={heading} className="text-lg font-bold text-slate-950">Importar prospectos</h3>
    <fieldset disabled={saving || readingFile} className="grid gap-3">
      <Field label="Archivo JSON">
        <input className={inputClass} type="file" accept=".json,application/json" onChange={(event) => {
          void readFile(event.target.files?.[0])
          event.target.value = ''
        }} />
      </Field>
      <Field label="Contenido JSON">
        <textarea className={inputClass} rows={5} spellCheck={false} value={json}
          onChange={(event) => replaceInput(event.target.value)} placeholder='[{"razon_social":"…","fuente":"https://…"}]' />
      </Field>
    </fieldset>
    {(fileError || preview?.error) && <p role="alert" className="text-sm font-semibold text-red-700">{fileError || preview?.error}</p>}
    {!!preview?.rows.length && <>
      <p role="status" className="text-sm font-semibold text-slate-700">{selected.length} seleccionados · {invalid} con errores</p>
      <ul className="max-h-96 divide-y divide-slate-200 overflow-y-auto rounded-lg border border-slate-200">
        {preview.rows.map(({ row, name, issues, values }) => <li key={row} className="space-y-1.5 break-words p-3">
          {values ? <>
            <label className="flex items-start gap-2 text-sm font-semibold">
              <input className="mt-0.5 shrink-0" type="checkbox" checked={!excluded.has(row)} disabled={saving || readingFile}
                onChange={(event) => {
                  const checked = event.target.checked
                  setExcluded((current) => {
                    const next = new Set(current)
                    if (checked) next.delete(row)
                    else next.add(row)
                    return next
                  })
                }} />
              <span className="min-w-0">{row}. {name}</span>
            </label>
            <p className="text-sm text-slate-600">{values.rubro} · {values.comuna}, {values.region}</p>
            <p className="whitespace-pre-wrap text-sm text-slate-700">{values.evidencia}</p>
            <a className="text-sm font-semibold text-blue-800 underline" href={String(values.fuente)} target="_blank"
              rel="noopener noreferrer">{new URL(String(values.fuente)).hostname}</a>
            <details className="text-sm text-slate-700">
              <summary className="cursor-pointer font-semibold">Datos de la ficha</summary>
              <dl className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-2">
                {([
                  ['Nombre comercial', 'nombre_comercial'], ['RUT', 'rut'], ['Sitio web', 'sitio_web'],
                  ['Correo', 'correo'], ['Teléfono', 'telefono'], ['Dirección', 'direccion'],
                  ['Investigado el', 'investigado_el'], ['Confianza', 'confianza'],
                  ['Servicio potencial', 'servicio'], ['Hipótesis', 'inferencias'],
                ] as const).map(([label, key]) => values[key] && <div key={key} className="min-w-0">
                  <dt className="inline font-semibold">{label}: </dt><dd className="inline break-all">{values[key]}</dd>
                </div>)}
              </dl>
            </details>
          </> : <>
            <p className="text-sm font-semibold">{row}. {name || 'Sin nombre'}</p>
            <ul className="list-disc pl-5 text-sm text-red-700">{issues.map((issue) => <li key={issue}>{issue}</li>)}</ul>
          </>}
        </li>)}
      </ul>
    </>}
    <div className="flex flex-wrap gap-2">
      <button type="button" className={secondary} disabled={saving || readingFile || !json.trim() || json === reviewed} onClick={() => setReviewed(json)}>
        <ClipboardCheck size={17} aria-hidden="true" /> Revisar lote
      </button>
      <button type="button" className={primary} disabled={blocked || readingFile || !selected.length} onClick={() => void onImport(selected)}>
        <Upload size={17} aria-hidden="true" /> {saving ? 'Importando…' : 'Importar seleccionados'}
      </button>
      <button type="button" className={secondary} disabled={saving} onClick={onClose}>Cancelar</button>
    </div>
  </Card>
}
