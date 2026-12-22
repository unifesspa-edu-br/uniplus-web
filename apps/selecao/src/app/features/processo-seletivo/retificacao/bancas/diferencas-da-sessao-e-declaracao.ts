import type { DocumentoDaConfiguracaoBanca } from '@uniplus/shared-data/selecao';
import { descricaoDaSessao } from '../../wizard/shared/bancas/descricao-da-sessao';
import type { CampoAlterado } from './diferencas-das-bancas';

type Banca = DocumentoDaConfiguracaoBanca;

export function camposDaSessaoEDeclaracao(antes: Banca, depois: Banca): CampoAlterado[] {
  const anterior = {
    formaDaSessao: descricaoDaSessao(antes.formaDaSessao),
    dataDeLiberacao: antes.declaracaoDeParticipacao?.liberacao?.data,
  };
  const atual = {
    formaDaSessao: descricaoDaSessao(depois.formaDaSessao),
    dataDeLiberacao: depois.declaracaoDeParticipacao?.liberacao?.data,
  };
  return (['formaDaSessao', 'dataDeLiberacao'] as const)
    .filter((campo) => anterior[campo] !== atual[campo])
    .map((campo) => ({ campo, antes: anterior[campo], depois: atual[campo] }));
}
