const labelPrefix = 'THINV1'
const kindCodes = new Map([['maquina', 'M'], ['repuesto', 'R'], ['epp', 'E']])
const uuidPattern = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i
const labelPattern = /^THINV1[MRE][0-9A-F]{32}$/

export function inventoryLabelCode(item) {
  const kindCode = kindCodes.get(item.kind)
  if (!kindCode || !uuidPattern.test(item.id)) return ''
  return `${labelPrefix}${kindCode}${item.id.replace(/-/g, '').toUpperCase()}`
}

function scanValue(value) {
  return String(value ?? '').trim().toUpperCase()
}

export function findInventoryScan(items, value) {
  const scanned = scanValue(value)
  if (!scanned) return { status: 'empty' }
  const matches = labelPattern.test(scanned)
    ? items.filter((item) => inventoryLabelCode(item) === scanned)
    : items.filter((item) => scanValue(item.code) === scanned || scanValue(item.serial) === scanned)
  if (matches.length > 1) return { status: 'ambiguous' }
  if (matches.length === 1) return { status: 'found', item: matches[0] }
  return { status: 'unknown' }
}
