import assert from 'node:assert/strict'
import test from 'node:test'
import { read, write } from 'xlsx'
import { findInventoryScan, inventoryLabelCode } from '../shared/inventory-labels.js'
import { buildInventoryLabelWorkbook } from '../shared/inventory-export.js'

const machine = { id: '9e3f6abc-8578-4578-a4ce-e2b3ae0e605b', kind: 'maquina', code: '0007', name: 'Grúa', serial: 'SR-003', location: 'Taller' }
const wheel = { id: '19e686a6-a883-4bcb-8b2e-551ff218f274', kind: 'repuesto', code: '0007', name: 'Rueda', stock: 4 }
const vest = { id: '6d0706b8-70d1-44ed-97e0-6664bcb35966', kind: 'epp', code: 'CH-M', name: 'Chaleco', talla: 'M', color: 'Verde' }

test('inventory QR identifies the reference after a rename or a duplicate business code', () => {
  const code = inventoryLabelCode(machine)
  const renamed = { ...machine, code: 'MAQ-008', name: 'Grúa eléctrica' }
  assert.equal(code, 'THINV1M9E3F6ABC85784578A4CEE2B3AE0E605B')
  assert.deepEqual(findInventoryScan([renamed, wheel, vest], ` ${code.toLowerCase()}\r\n`), { status: 'found', item: renamed })
  assert.deepEqual(findInventoryScan([wheel, vest], code), { status: 'unknown' })
  assert.notEqual(inventoryLabelCode({ ...machine, kind: 'epp' }), code)
})

test('legacy scans match complete codes or serials and never guess an ambiguous reference', () => {
  assert.deepEqual(findInventoryScan([machine, wheel, vest], '0007'), { status: 'ambiguous' })
  assert.deepEqual(findInventoryScan([machine, wheel], 'sr-003'), { status: 'found', item: machine })
  assert.deepEqual(findInventoryScan([machine], '7'), { status: 'unknown' })
  assert.deepEqual(findInventoryScan([vest], 'CH-'), { status: 'unknown' })
  assert.deepEqual(findInventoryScan([machine], '  '), { status: 'empty' })
  assert.equal(wheel.stock, 4)
})

test('NIIMBOT workbook round trips QR values and keeps displayed codes as text', () => {
  const workbook = buildInventoryLabelWorkbook([machine, wheel, vest])
  const sheet = read(write(workbook, { type: 'buffer', bookType: 'xlsx' })).Sheets.Etiquetas
  assert.equal(sheet.A1.v, 'QR')
  assert.equal(sheet.B1.v, 'Codigo')
  assert.equal(sheet.B2.t, 's')
  assert.equal(sheet.B2.v, '0007')
  assert.equal(sheet.B3.v, '0007')
  assert.equal(sheet.F4.v, 'M')
  for (const [index, item] of [machine, wheel, vest].entries()) {
    assert.deepEqual(findInventoryScan([machine, wheel, vest], sheet[`A${index + 2}`].v), { status: 'found', item })
  }
  assert.throws(() => buildInventoryLabelWorkbook([{ ...machine, id: '' }]), /Identificador de etiqueta/)
})
