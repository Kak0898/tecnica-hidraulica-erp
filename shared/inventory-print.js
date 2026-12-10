import qrcode from 'qrcode-generator'
import { inventoryLabelCode } from './inventory-labels.js'

export const suggestedLabelSize = { width: 50, height: 30 }

export function readPrinterChoice(raw) {
  try {
    const value = JSON.parse(raw || 'null')
    if (typeof value?.deviceId !== 'string' || !/^(?:[\dA-F]{2}:){5}[\dA-F]{2}$/i.test(value.deviceId)) return null
    const name = typeof value.name === 'string' ? value.name.trim().slice(0, 80) : ''
    return { deviceId: value.deviceId.toUpperCase(), name: name || 'NIIMBOT B1' }
  } catch {
    return null
  }
}

export function validLabelSize(width, height) {
  return Number.isInteger(width) && width >= 20 && width <= 50
    && Number.isInteger(height) && height >= 20 && height <= 200
}

export function detectedLabelSize(paper) {
  if (!paper?.valid) return null
  const width = paper.paperWidth ?? paper.paperWidthPixel / 8
  const height = paper.paperHeight ?? paper.paperHeightPixel / 8
  const rounded = { width: Math.round(width), height: Math.round(height) }
  if (!validLabelSize(rounded.width, rounded.height)) return null
  if (Math.abs(rounded.width - width) > 0.25 || Math.abs(rounded.height - height) > 0.25) return null
  return rounded
}

function fitLine(ctx, value, width, size, bold = false) {
  const text = String(value || '').trim()
  ctx.font = `${bold ? 'bold ' : ''}${size}px sans-serif`
  if (ctx.measureText(text).width <= width) return text
  const chars = [...text]
  while (chars.length && ctx.measureText(`${chars.join('')}…`).width > width) chars.pop()
  return `${chars.join('')}…`
}

export function drawInventoryLabel(canvas, item, size) {
  if (!validLabelSize(size.width, size.height)) throw new Error('Medida de etiqueta fuera de rango.')
  const payload = inventoryLabelCode(item)
  if (!payload) throw new Error('Esta ficha no tiene un código QR válido.')
  const qr = qrcode(0, 'M')
  qr.addData(payload, 'Alphanumeric')
  qr.make()

  const width = Math.min(size.width * 8, 384)
  const height = size.height * 8
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('No se pudo preparar la etiqueta.')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, width, height)
  ctx.fillStyle = '#000'
  const modules = qr.getModuleCount()
  const inset = 8
  const side = width >= 240
  const scale = Math.min(6, Math.floor(Math.min(side ? width * 0.55 : width - inset * 2, height - (side ? 16 : 41)) / (modules + 8)))
  const qrSize = (modules + 8) * scale
  const left = side ? inset : Math.floor((width - qrSize) / 2)
  const top = side ? Math.floor((height - qrSize) / 2) : Math.max(0, Math.floor((height - 40 - qrSize) / 2))
  for (let row = 0; row < modules; row += 1) {
    for (let col = 0; col < modules; col += 1) {
      if (qr.isDark(row, col)) ctx.fillRect(left + (col + 4) * scale, top + (row + 4) * scale, scale, scale)
    }
  }

  const x = side ? left + qrSize + 4 : inset
  const y = side ? Math.floor(height / 2) - 7 : height - 24
  const textWidth = width - x - inset
  ctx.textBaseline = 'middle'
  ctx.fillText(fitLine(ctx, item.code || item.name, textWidth, side ? 21 : 15, true), x, y)
  if (item.code) ctx.fillText(fitLine(ctx, item.name, textWidth, side ? 16 : 13), x, y + (side ? 24 : 16))
}
