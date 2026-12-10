import { ReactNode } from 'react'
import { LogOut, ScanLine } from 'lucide-react'
import { useEmpresa } from '../lib/empresa'
import { supabase } from '../lib/supabase'

export function ScannerLayout({ children }: { children: ReactNode }) {
  const { empresas, activeEmpresa, activeEmpresaId, setEmpresaActiva, userName, userEmail } = useEmpresa()

  return (
    <div className="min-h-screen bg-[#f4f7fb]">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 px-3 py-2.5 shadow-sm backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
            <ScanLine size={22} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-black text-slate-950" title={userEmail}>{userName || userEmail || 'TH Inventario'}</p>
            {empresas.length > 1 ? (
              <select
                aria-label="Empresa activa"
                className="mt-0.5 max-w-full bg-transparent text-xs font-semibold text-slate-600 outline-none"
                value={activeEmpresaId}
                onChange={(event) => void setEmpresaActiva(event.target.value)}
              >
                {empresas.map((item) => item.empresas && (
                  <option key={item.empresas.id} value={item.empresas.id}>{item.empresas.nombre}</option>
                ))}
              </select>
            ) : (
              <p className="truncate text-xs font-semibold text-slate-500">{activeEmpresa?.nombre || 'Sin empresa activa'}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => void supabase.auth.signOut()}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600"
            aria-label="Cambiar operador"
            title="Cambiar operador"
          >
            <LogOut size={19} />
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-3xl p-3 sm:p-4">{children}</main>
    </div>
  )
}
