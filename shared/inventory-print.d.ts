import type { InventoryLabelIdentity } from './inventory-labels.js'

export type LabelSize = { width: number; height: number }
export type PrintableInventoryItem = InventoryLabelIdentity & { code: string; name: string }
export type PrinterChoice = { deviceId: string; name: string }
type PaperDimensions = {
  valid: boolean
  paperWidth?: number
  paperHeight?: number
  paperWidthPixel?: number
  paperHeightPixel?: number
}

export const suggestedLabelSize: Readonly<LabelSize>
export function readPrinterChoice(raw: string | null): PrinterChoice | null
export function validLabelSize(width: number, height: number): boolean
export function detectedLabelSize(paper?: PaperDimensions): LabelSize | null
export function drawInventoryLabel(canvas: HTMLCanvasElement, item: PrintableInventoryItem, size: LabelSize): void
