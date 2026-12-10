import assert from 'node:assert/strict'
import test from 'node:test'
import { detectedLabelSize, drawInventoryLabel, readPrinterChoice, suggestedLabelSize, validLabelSize } from '../shared/inventory-print.js'

const item = { id: '9e3f6abc-8578-4578-a4ce-e2b3ae0e605b', kind: 'maquina', code: '0007', name: 'Grúa horquilla eléctrica' }

test('a saved Android BLE choice contains only an address and display name', () => {
  assert.equal(readPrinterChoice(null), null)
  assert.equal(readPrinterChoice('{bad json'), null)
  assert.equal(readPrinterChoice('{"deviceId":"otro dispositivo"}'), null)
  assert.deepEqual(readPrinterChoice('{"deviceId":"01:ab:23:cd:45:ef","name":" B1 TH ","extra":1}'), {
    deviceId: '01:AB:23:CD:45:EF', name: 'B1 TH',
  })
  assert.deepEqual(readPrinterChoice('{"deviceId":"01:AB:23:CD:45:EF"}'), { deviceId: '01:AB:23:CD:45:EF', name: 'NIIMBOT B1' })
})

test('paper dimensions require reliable, plausible values and never fall back silently', () => {
  assert.equal(detectedLabelSize(), null)
  assert.equal(detectedLabelSize({ valid: false, paperWidth: 50, paperHeight: 30 }), null)
  assert.equal(detectedLabelSize({ valid: true, paperWidth: 50 }), null)
  assert.equal(detectedLabelSize({ valid: true, paperWidth: 60, paperHeight: 20 }), null)
  assert.deepEqual(detectedLabelSize({ valid: true, paperWidth: 49.9, paperHeight: 30 }), suggestedLabelSize)
  assert.deepEqual(detectedLabelSize({ valid: true, paperWidthPixel: 320, paperHeightPixel: 160 }), { width: 40, height: 20 })
  assert.equal(validLabelSize(50, 200), true)
  assert.equal(validLabelSize(50, 201), false)
  assert.equal(validLabelSize(45.5, 20), false)
})

test('label bitmap fits the B1 head, preserves the human code and draws a QR on small paper', () => {
  for (const size of [suggestedLabelSize, { width: 20, height: 20 }]) {
    const dots = []
    const lines = []
    const ctx = {
      fillStyle: '',
      fillRect(x, y, w, h) { if (this.fillStyle === '#000') dots.push({ x, y, w, h }) },
      measureText(text) { return { width: text.length * 10 } },
      fillText(...args) { lines.push(args) },
    }
    const canvas = { getContext: () => ctx }
    drawInventoryLabel(canvas, item, size)
    assert.equal(canvas.width, Math.min(384, size.width * 8))
    assert.equal(canvas.height, size.height * 8)
    assert.ok(dots.length > 100)
    assert.ok(dots.every(({ x, y, w, h }) => w >= 3 && x > 0 && y > 0 && x + w < canvas.width && y + h < canvas.height))
    assert.equal(lines[0][0], '0007')
    assert.throws(() => drawInventoryLabel(canvas, { ...item, id: 'bad' }, size), /QR inválido|QR válido/)
  }
})
