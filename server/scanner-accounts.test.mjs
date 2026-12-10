import assert from 'node:assert/strict'
import test from 'node:test'
import { readScannerAccounts, rememberScannerAccount } from '../shared/scanner-accounts.js'

test('only a display name and validated email are stored, even with extra credentials', () => {
  const payload = [{ name: ' Franco ', email: ' FRANCO@EXAMPLE.COM ', password: 'secret', access_token: 'secret' },
    { name: 'Duplicado', email: 'franco@example.com' }, { name: 'Inválido', email: 'nombre' }, null]
  assert.deepEqual(readScannerAccounts(JSON.stringify(payload)), [{ name: 'Franco', email: 'franco@example.com' }])
  assert.deepEqual(readScannerAccounts('{malformed'), [])
  assert.deepEqual(readScannerAccounts('{}'), [])
})

test('returning operators are moved to the top and the list stays bounded', () => {
  const initial = Array.from({ length: 8 }, (_, i) => ({ name: `Operador ${i}`, email: `operador${i}@example.com` }))
  const updated = rememberScannerAccount(initial, { email: 'OPERADOR5@example.com', name: 'Nico' })
  assert.equal(updated.length, 8)
  assert.deepEqual(updated[0], { email: 'operador5@example.com', name: 'Nico' })
  assert.equal(updated.filter((entry) => entry.email === updated[0].email).length, 1)
  const added = rememberScannerAccount(updated, { email: 'bodega@example.com' })
  assert.deepEqual(added[0], { email: 'bodega@example.com', name: 'bodega' })
  assert.equal(added.length, 8)
})
