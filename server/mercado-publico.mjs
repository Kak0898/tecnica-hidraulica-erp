const endpoint = 'https://api.mercadopublico.cl/servicios/v1/publico/licitaciones.json'

function problem(message, status) {
  return Object.assign(new Error(message), { status })
}

function clean(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function dateOnly(value) {
  const date = clean(value).match(/^\d{4}-\d{2}-\d{2}(?=T| |$)/)?.[0]
  if (!date) return null
  const parsed = new Date(`${date}T00:00:00Z`)
  return Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === date ? date : null
}

export async function lookupTender({ code, ticket = process.env.MERCADO_PUBLICO_TICKET, fetchImpl = fetch }) {
  const codigo = clean(code).toUpperCase()
  if (!/^[A-Z0-9]+(?:-[A-Z0-9]+){2,5}$/.test(codigo) || codigo.length > 100) {
    throw problem('Ingresa un identificador de licitación válido.', 400)
  }
  if (!clean(ticket)) throw problem('Configura el ticket de Mercado Público en el servidor para consultar por código.', 409)

  const url = new URL(endpoint)
  url.search = new URLSearchParams({ codigo, ticket: clean(ticket) })
  let payload
  try {
    const response = await fetchImpl(url, {
      headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(10000), redirect: 'error',
    })
    if (!response.ok) throw new Error('Respuesta HTTP no exitosa.')
    payload = await response.json()
  } catch {
    throw problem('Mercado Público no respondió correctamente. Reintenta o registra la licitación manualmente.', 502)
  }
  if (!Array.isArray(payload?.Listado)) {
    throw problem('Mercado Público no devolvió un listado válido. Revisa el ticket configurado.', 502)
  }
  const item = payload.Listado.find((entry) => clean(entry?.CodigoExterno).toUpperCase() === codigo)
  if (!item) throw problem('Mercado Público no devolvió una licitación para ese código.', 404)
  if (Number(item.CodigoTipo) === 2) throw problem('Este conector solo incorpora licitaciones públicas.', 422)

  const published = dateOnly(item.Fechas?.FechaPublicacion)
  const close = dateOnly(item.Fechas?.FechaCierre) ?? dateOnly(item.FechaCierre)
  const amount = Number(item.MontoEstimado)
  const publicAmount = item.VisibilidadMonto === true || Number(item.VisibilidadMonto) === 1
  return {
    codigo,
    portal: 'Mercado Público',
    comprador: clean(item.Comprador?.NombreOrganismo),
    descripcion: clean(item.Descripcion) || clean(item.Nombre),
    ubicacion: [clean(item.Comprador?.ComunaUnidad), clean(item.Comprador?.RegionUnidad)].filter(Boolean).join(', '),
    publicada_el: close && published && published > close ? null : published,
    cierre_el: close,
    presupuesto: publicAmount && clean(item.Moneda).toUpperCase() === 'CLP' && amount > 0 && Number.isSafeInteger(Math.round(amount))
      ? String(Math.round(amount)) : null,
  }
}
