import type { RecusaDoProblema } from '@uniplus/shared-core/http';

export function recusaSegura(recusa: RecusaDoProblema, titulo: string): RecusaDoProblema {
  return { ...recusa, mensagem: recusa.mensagem || titulo, pagina: paginaSegura(recusa.pagina) };
}

function paginaSegura(pagina: string | null): string | null {
  try {
    return pagina && new URL(pagina).protocol === 'https:' ? pagina : null;
  } catch {
    return null;
  }
}
