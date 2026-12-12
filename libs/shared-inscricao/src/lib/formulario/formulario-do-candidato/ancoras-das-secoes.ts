import { PREFIXO_DO_PASSO_DA_SECAO } from './passos-do-formulario';

export function ancoraDaSecao(chave: string): string | null {
  return chave.startsWith(PREFIXO_DO_PASSO_DA_SECAO)
    ? `ancora-${chave.toLowerCase().replaceAll('_', '-')}`
    : null;
}
