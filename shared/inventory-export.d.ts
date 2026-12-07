import type { WorkBook } from 'xlsx'
import type { InventoryLabelIdentity } from './inventory-labels.js'

type InventoryRows = Record<string, Record<string, unknown>[]>
type InventoryLabelRow = InventoryLabelIdentity & {
  code: string
  name: string
  location?: string
  talla?: string
  color?: string
}

export const inventoryExportTables: ReadonlyArray<{ name: string; table: string }>
export function buildInventoryWorkbook(rowsByTable: InventoryRows, company: string): WorkBook
export function downloadInventoryWorkbook(rowsByTable: InventoryRows, company: string, slug: string): void
export function buildInventoryLabelWorkbook(items: readonly InventoryLabelRow[]): WorkBook
export function downloadInventoryLabels(items: readonly InventoryLabelRow[], slug: string): void
