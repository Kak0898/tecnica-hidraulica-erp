import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MAX_PROSPECTS, MAX_PROSPECT_JSON, prepareProspectImport } from '../shared/g-marketing-import.js'

const today = '2026-12-04'
const example = {
  razon_social: 'Industrial Ejemplo SpA',
  rubro: 'Mantenimiento',
  comuna: 'Estación Central',
  region: 'Metropolitana',
  fuente: 'https://ficha.example/empresa',
  evidencia: 'La ficha describe servicios de mantenimiento.',
  investigado_el: '2026-12-03',
}
const preview = (rows, existing = []) => prepareProspectImport(JSON.stringify(rows), existing, today)

test('conserva evidencia y puntaje sin aceptar campos administrados por el ERP', () => {
  const [row] = preview([{ ...example, rut: '761714503', sitio_web: 'https://WWW.EMPRESA.example/servicios',
    compatibilidad: 30, empresa_id: 'otra-empresa', etapa: 'contactado', created_by: 'otra-cuenta', puntaje: 100 }])
  assert.deepEqual(row.issues, [])
  assert.equal(row.values.rut, '76.171.450-3')
  assert.equal(row.values.sitio_web, 'https://www.empresa.example/servicios')
  assert.equal(row.values.evidencia, example.evidencia)
  assert.equal(row.values.compatibilidad, 30)
  assert.equal(row.values.necesidad, 0)
  for (const key of ['empresa_id', 'etapa', 'created_by', 'puntaje']) assert.equal(Object.hasOwn(row.values, key), false)
})

test('marca duplicados por razón social, RUT o dominio en el lote y en la empresa', () => {
  const existing = [{ razon_social: 'Existente S.p.A.', rut: '76.171.450-3', sitio_web: 'https://www.existing.example' }]
  const result = preview([
    { ...example, razon_social: 'existente spa' },
    { ...example, rut: '761714503' },
    { ...example, sitio_web: 'https://existing.example/contacto' },
    { ...example, sitio_web: 'https://nuevo.example' },
    { ...example, razon_social: 'Otro Nombre', sitio_web: 'https://www.nuevo.example/contacto' },
  ], existing)
  assert.match(result[0].issues.join(' '), /nombre en esta empresa/)
  assert.match(result[1].issues.join(' '), /RUT en esta empresa/)
  assert.match(result[2].issues.join(' '), /dominio en esta empresa/)
  assert.deepEqual(result[3].issues, [])
  assert.match(result[4].issues.join(' '), /dominio en el lote/)
})

test('un registro inválido no bloquea otros válidos ni reserva sus datos de identificación', () => {
  const [invalid, valid] = preview([{ ...example, fuente: 'javascript:alert(1)', evidencia: ' ', investigado_el: '2026-12-05',
    compatibilidad: 31, confianza: 'desconocida' }, example])
  assert.equal(invalid.values, null)
  assert.equal(invalid.issues.length, 5)
  assert.deepEqual(valid.issues, [])
})

test('rechaza entradas malformadas y lotes fuera de tamaño', () => {
  assert.throws(() => prepareProspectImport('{', [], today), /JSON válido/)
  assert.throws(() => preview({ prospectos: [example] }), /lista JSON/)
  assert.throws(() => preview(Array(MAX_PROSPECTS + 1).fill({})), /Máximo/)
  assert.throws(() => prepareProspectImport(' '.repeat(MAX_PROSPECT_JSON + 1), [], today), /tamaño/)
  assert.equal(preview([null])[0].values, null)
})
