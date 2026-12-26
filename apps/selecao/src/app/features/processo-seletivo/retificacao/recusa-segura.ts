import { enderecoHttps, type RecusaDoProblema } from '@uniplus/shared-core/http';

export function recusaSegura(recusa: RecusaDoProblema, titulo: string): RecusaDoProblema {
  return { ...recusa, mensagem: recusa.mensagem || titulo, pagina: enderecoHttps(recusa.pagina) };
}
