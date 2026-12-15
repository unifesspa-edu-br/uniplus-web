import type { DocumentoDaConfiguracaoBanca } from '@uniplus/shared-data/selecao';
import type { CampoAlterado } from './diferencas-das-bancas';

type Banca = DocumentoDaConfiguracaoBanca;

export function camposDaSessaoEDeclaracao(antes: Banca, depois: Banca): CampoAlterado[] {
  const anterior = {
    formaDaSessao: descricaoDaSessao(antes),
    dataDeLiberacao: antes.declaracaoDeParticipacao?.liberacao?.data,
  };
  const atual = {
    formaDaSessao: descricaoDaSessao(depois),
    dataDeLiberacao: depois.declaracaoDeParticipacao?.liberacao?.data,
  };
  return (['formaDaSessao', 'dataDeLiberacao'] as const)
    .filter((campo) => anterior[campo] !== atual[campo])
    .map((campo) => ({ campo, antes: anterior[campo], depois: atual[campo] }));
}

function descricaoDaSessao(banca: Banca): string | undefined {
  const sessao = banca.formaDaSessao;
  if (!sessao) return undefined;
  if (sessao.forma === 'PRESENCIAL')
    return `sessão presencial, local: ${sessao.local || 'não informado'}`;
  return `videoconferência, endereço institucional: ${sessao.enderecoInstitucional || 'não informado'}`;
}
