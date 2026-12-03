import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';

export function comPedidoDaListaExplicito(
  documento: DocumentoDaConfiguracao,
): DocumentoDaConfiguracao {
  return {
    ...documento,
    opcoesDeCurso: {
      ...documento.opcoesDeCurso,
      indicaCursoDaListaDeEspera: documento.opcoesDeCurso?.indicaCursoDaListaDeEspera ?? false,
    },
  };
}
