import type { RegistroRelatorioCaso } from '../config/tipos';

export const ANOTACAO_RESUMO = 'regressao-resumo';

export type ResumoCenario = Partial<
  Pick<
    RegistroRelatorioCaso,
    'modalidadesGravadas' | 'fadaGravado' | 'listaDeEsperaGravada' | 'termosAceitos'
  >
> & { readonly envio?: string };
