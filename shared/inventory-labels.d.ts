export type InventoryLabelIdentity = {
  id: string
  kind: 'maquina' | 'repuesto' | 'epp'
}

export function inventoryLabelCode(item: InventoryLabelIdentity): string
export function findInventoryScan<T extends InventoryLabelIdentity & { code: string; serial?: string }>(
  items: readonly T[], value: string,
): { status: 'found'; item: T } | { status: 'empty' | 'ambiguous' | 'unknown' }
