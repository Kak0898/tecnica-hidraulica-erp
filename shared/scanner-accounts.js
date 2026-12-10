const maxAccounts = 8
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function normalizeAccount(value) {
  if (typeof value?.email !== 'string') return null
  const email = value.email.trim().toLowerCase()
  if (email.length > 254 || !emailPattern.test(email)) return null
  const name = typeof value.name === 'string' ? value.name.trim() : ''
  return { email, name: (name || email.split('@')[0]).slice(0, 100) }
}

export function readScannerAccounts(raw) {
  try {
    const parsed = JSON.parse(raw || '[]')
    if (!Array.isArray(parsed)) return []
    const accounts = []
    const seen = new Set()
    for (const entry of parsed) {
      const account = normalizeAccount(entry)
      if (!account || seen.has(account.email)) continue
      seen.add(account.email)
      accounts.push(account)
      if (accounts.length === maxAccounts) break
    }
    return accounts
  } catch {
    return []
  }
}

export function rememberScannerAccount(accounts, account) {
  const next = normalizeAccount(account)
  if (!next) return accounts
  return [next, ...accounts.filter(({ email }) => email !== next.email)].slice(0, maxAccounts)
}
