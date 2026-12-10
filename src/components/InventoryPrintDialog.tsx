import { useEffect, useRef, useState } from 'react'
import { Bluetooth, Printer, RefreshCw, X } from 'lucide-react'
import { drawInventoryLabel, suggestedLabelSize, validLabelSize, type LabelSize, type PrintableInventoryItem } from '../../shared/inventory-print.js'
import type { InventoryPrinter } from '../lib/niimbot'

const presets = [suggestedLabelSize, { width: 40, height: 30 }, { width: 40, height: 20 }, { width: 30, height: 20 }]

export function InventoryPrintDialog({ item, onClose }: { item: PrintableInventoryItem; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const preview = useRef<HTMLCanvasElement>(null)
  const client = useRef<InventoryPrinter | null>(null)
  const mounted = useRef(false)
  const [printer, setPrinter] = useState('')
  const [size, setSize] = useState<LabelSize>(suggestedLabelSize)
  const [custom, setCustom] = useState(false)
  const [detected, setDetected] = useState<LabelSize | null>(null)
  const [copies, setCopies] = useState(1)
  const [testPrinted, setTestPrinted] = useState(false)
  const [busy, setBusy] = useState<'connect' | 'print' | ''>('')
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [previewError, setPreviewError] = useState('')
  const validSize = validLabelSize(size.width, size.height)
  const measured = detected?.width === size.width && detected.height === size.height
  const sizeKey = `${size.width}x${size.height}`
  const customSizes = detected && !presets.some(({ width, height }) => detected.width === width && detected.height === height)
    ? [detected, ...presets] : presets

  useEffect(() => {
    mounted.current = true
    const node = dialog.current
    node?.showModal()
    return () => {
      mounted.current = false
      node?.close()
      const printer = client.current
      client.current = null
      printer?.removeAllListeners()
      void printer?.disconnect()
    }
  }, [])

  useEffect(() => {
    if (!preview.current || !validSize) return
    try {
      drawInventoryLabel(preview.current, item, size)
      setPreviewError('')
    } catch (error) {
      setPreviewError(error instanceof Error ? error.message : 'No se pudo preparar la etiqueta.')
    }
  }, [item, size, validSize])

  function selectSize(next: LabelSize) {
    setSize(next)
    setCopies(1)
    setTestPrinted(false)
    setStatus('')
  }

  async function connect() {
    if (busy) return
    setBusy('connect')
    setError('')
    setStatus('')
    try {
      const { InventoryPrinter } = await import('../lib/niimbot')
      if (!mounted.current) return
      const instance = new InventoryPrinter()
      client.current = instance
      instance.on('disconnect', () => {
        setPrinter('')
        setDetected(null)
        setCopies(1)
        setTestPrinted(false)
      })
      const { deviceName } = await instance.connect()
      if (mounted.current && client.current === instance) {
        const paper = instance.readLabelSize()
        if (!mounted.current || client.current !== instance || !instance.isConnected()) return
        setPrinter(deviceName || 'NIIMBOT B1')
        setDetected(paper)
        if (paper) {
          selectSize(paper)
          setCustom(false)
        }
      } else {
        await instance.disconnect()
      }
    } catch (error) {
      if (mounted.current) setError(error instanceof Error ? error.message : 'No se pudo conectar con la B1.')
    } finally {
      if (mounted.current) setBusy('')
    }
  }

  async function print() {
    if (busy || !client.current?.isConnected() || !preview.current || !validSize || previewError) return
    setBusy('print')
    setStatus('')
    setError('')
    try {
      await client.current.printLabel(preview.current, copies)
      if (mounted.current) {
        setTestPrinted(true)
        setStatus(copies === 1 ? 'La B1 confirmó una etiqueta.' : `La B1 confirmó ${copies} etiquetas.`)
      }
    } catch {
      if (mounted.current) setError('La B1 no confirmó la impresión. Revisa el papel y la salida antes de volver a imprimir.')
    } finally {
      if (mounted.current) setBusy('')
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="inventory-print-title" style={{ width: 'min(25rem, calc(100% - 24px))' }}
      onCancel={(event) => { event.preventDefault(); if (!busy) onClose() }}
      className="m-auto max-h-[90dvh] overflow-y-auto rounded-lg border border-slate-200 bg-white p-4 text-slate-950 shadow-xl backdrop:bg-slate-950/60">
      <header className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h2 id="inventory-print-title" className="text-lg font-bold">Imprimir etiqueta</h2>
          <p className="break-words text-sm text-slate-600">{item.code ? `${item.code} · ` : ''}{item.name}</p>
        </div>
        <button type="button" onClick={onClose} disabled={!!busy} aria-label="Cerrar impresión" title="Cerrar impresión" className="grid size-10 shrink-0 place-items-center rounded-lg border border-slate-200 disabled:opacity-40"><X size={17} /></button>
      </header>

      <div className="my-3 flex min-h-28 items-center justify-center rounded-lg bg-slate-100 p-2">
        <canvas ref={preview} hidden={!validSize || !!previewError} aria-label="Vista previa de la etiqueta" className="h-auto max-h-40 max-w-full border border-slate-300" />
      </div>

      <label className="block text-sm font-semibold">Medida del rollo
        <select value={custom ? 'custom' : sizeKey} disabled={!!busy} onChange={(event) => {
          if (event.target.value === 'custom') { setCustom(true); return }
          const match = customSizes.find(({ width, height }) => `${width}x${height}` === event.target.value)
          if (match) { selectSize(match); setCustom(false) }
        }} className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-2">
          {customSizes.map(({ width, height }) => <option key={`${width}x${height}`} value={`${width}x${height}`}>{width} × {height} mm</option>)}
          <option value="custom">Otra medida</option>
        </select>
      </label>
      {custom && <div className="mt-2 grid grid-cols-2 gap-2">
        <label className="text-sm">Ancho (mm)<input type="number" min={20} max={50} value={size.width || ''} disabled={!!busy} onChange={(event) => selectSize({ ...size, width: Number(event.target.value) })} className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-2" /></label>
        <label className="text-sm">Alto (mm)<input type="number" min={20} max={200} value={size.height || ''} disabled={!!busy} onChange={(event) => selectSize({ ...size, height: Number(event.target.value) })} className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-2" /></label>
      </div>}
      <p className="mt-1 text-xs text-slate-600">{measured ? 'Medida informada por la impresora' : 'Medida sin confirmar · prueba de una etiqueta'}</p>
      {validSize && (measured || testPrinted) && <label className="mt-2 flex items-center justify-between gap-2 text-sm font-semibold">Copias
        <input type="number" min={1} max={10} value={copies || ''} disabled={!!busy} onChange={(event) => setCopies(Number(event.target.value))} className="h-10 w-20 rounded-lg border border-slate-300 px-2" />
      </label>}

      <div className="mt-3 flex items-center justify-between gap-2 text-sm">
        <p className="min-w-0 break-words font-semibold" role="status">{printer || 'Impresora desconectada'}</p>
        <button type="button" disabled={!!busy} onClick={() => printer ? void client.current?.disconnect() : void connect()}
          className="flex min-h-10 shrink-0 items-center gap-2 rounded-lg border border-slate-300 px-2 font-semibold disabled:opacity-40">
          <Bluetooth size={16} />{busy === 'connect' ? 'Buscando…' : printer ? 'Desconectar' : 'Conectar B1'}
        </button>
      </div>
      {(error || previewError || !validSize) && <p className="mt-2 break-words text-sm text-red-700" role="alert">{error || previewError || 'Usa 20 a 50 mm de ancho y 20 a 200 mm de alto.'}</p>}
      {status && <p className="mt-2 text-sm text-emerald-700" role="status">{status}</p>}
      <button type="button" disabled={!!busy || !printer || !validSize || !!previewError || !Number.isInteger(copies) || copies < 1 || copies > 10} onClick={print}
        className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-2 text-sm font-bold text-white disabled:opacity-45">
        {busy === 'print' ? <RefreshCw className="animate-spin" size={18} /> : <Printer size={18} />}
        {busy === 'print' ? 'Imprimiendo…' : !measured && !testPrinted ? 'Imprimir etiqueta de prueba' : 'Imprimir'}
      </button>
    </dialog>
  )
}
