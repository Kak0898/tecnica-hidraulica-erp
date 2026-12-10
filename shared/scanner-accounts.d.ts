export type ScannerAccount = { email: string; name: string }
export function readScannerAccounts(raw: string | null): ScannerAccount[]
export function rememberScannerAccount(accounts: ScannerAccount[], account: { email: string; name?: string }): ScannerAccount[]
