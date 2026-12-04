export const MAX_PROSPECTS: number
export const MAX_PROSPECT_JSON: number
export const prospectScoreLimits: Readonly<Record<'compatibilidad' | 'necesidad' | 'cercania' | 'contacto' | 'recurrencia', number>>

export type ProspectImportValues = Record<string, string | number | null>
export type ProspectImportRow = { row: number; name: string; issues: string[]; values: ProspectImportValues | null }
export function prepareProspectImport(
  json: string,
  existing: readonly { razon_social: string; rut?: string | null; sitio_web?: string | null }[],
  today: string,
): ProspectImportRow[]
