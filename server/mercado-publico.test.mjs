import assert from 'node:assert/strict'
import test from 'node:test'
import { lookupTender } from './mercado-publico.mjs'

const code = '1234-56-LE26'
const item = {
  CodigoExterno: code,
  Nombre: 'Servicio de mantenimiento',
  CodigoTipo: 1,
  Comprador: { NombreOrganismo: 'Organismo de prueba', ComunaUnidad: 'Renca', RegionUnidad: 'Metropolitana' },
  Moneda: 'CLP',
  VisibilidadMonto: 1,
  MontoEstimado: 1250000,
  Fechas: { FechaPublicacion: '2026-12-03T13:00:00', FechaCierre: '2026-12-15T15:00:00' },
}
const responseFor = (entry) => ({ ok: true, json: async () => ({ Listado: entry ? [entry] : [] }) })

test('consulta por código al dominio autorizado y normaliza solo campos comerciales públicos', async () => {
  const found = await lookupTender({
    code: code.toLowerCase(),
    ticket: 'ticket-de-prueba',
    fetchImpl: async (url, options) => {
      assert.equal(url.origin, 'https://api.mercadopublico.cl')
      assert.equal(url.searchParams.get('codigo'), code)
      assert.equal(options.redirect, 'error')
      return responseFor({ ...item, NombreResponsablePago: 'Omitido', EmailResponsablePago: 'omitido@example.org' })
    },
  })
  assert.deepEqual(found, {
    codigo: code,
    portal: 'Mercado Público',
    comprador: 'Organismo de prueba',
    descripcion: 'Servicio de mantenimiento',
    ubicacion: 'Renca, Metropolitana',
    publicada_el: '2026-12-03',
    cierre_el: '2026-12-15',
    presupuesto: '1250000',
  })
})

test('omite montos privados o en otras monedas y maneja configuraciones y respuestas incompletas', async () => {
  const fetchFor = (entry) => async () => responseFor(entry)
  for (const variant of [{ VisibilidadMonto: 0 }, { Moneda: 'USD' }]) {
    assert.equal((await lookupTender({ code, ticket: 'prueba', fetchImpl: fetchFor({ ...item, ...variant }) })).presupuesto, null)
  }
  await assert.rejects(lookupTender({ code, ticket: '' }), { status: 409 })
  await assert.rejects(lookupTender({ code, ticket: 'prueba', fetchImpl: fetchFor(null) }), { status: 404 })
  await assert.rejects(lookupTender({ code, ticket: 'prueba', fetchImpl: fetchFor({ ...item, CodigoTipo: 2 }) }), { status: 422 })
})
