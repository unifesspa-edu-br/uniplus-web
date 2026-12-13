import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { etapasDeConferenciaCandidatas } from '../wizard/documento/edicoes/conferencia.edicao';

export function etapasCandidatasAPreAnalise(documento: DocumentoDaConfiguracao | null) {
  return documento ? etapasDeConferenciaCandidatas(documento) : [];
}
