import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import type { InclusaoEmConflito } from './conflitos-com-edicao';
import { reaplicarInclusoes } from './reaplicacao-das-inclusoes';

type Documento = DocumentoDaConfiguracao;

export function recuperarInclusao(
  atual: Documento,
  pendente: Documento,
  inclusao: InclusaoEmConflito,
): Documento | null {
  if (inclusao.parte !== 'etapa' && inclusao.parte !== 'fase') return null;
  const vazio: Documento = { formato: atual.formato, versaoFormato: atual.versaoFormato };
  const selecionado = selecionarParte(pendente, inclusao);
  if (!podeRecuperar(atual, selecionado, inclusao)) return null;
  const resultado = reaplicarInclusoes(vazio, atual, selecionado);
  return resultado.conflitos.length ? null : resultado.documento;
}

function selecionarParte(pendente: Documento, inclusao: InclusaoEmConflito): Documento {
  return {
    ...pendente,
    cronograma: {
      ...pendente.cronograma,
      fases: (pendente.cronograma?.fases ?? []).filter(
        (fase) => inclusao.parte === 'fase' && fase.chave === inclusao.chave,
      ),
    },
    etapas: (pendente.etapas ?? []).filter(
      (etapa) => inclusao.parte === 'etapa' && etapa.chave === inclusao.chave,
    ),
  };
}

function podeRecuperar(
  atual: Documento,
  selecionado: Documento,
  inclusao: InclusaoEmConflito,
): boolean {
  if (inclusao.parte === 'fase') return !!selecionado.cronograma?.fases?.length;
  const etapa = selecionado.etapas?.[0];
  if (!etapa) return false;
  return (
    !etapa.faseChave || !!atual.cronograma?.fases?.some((fase) => fase.chave === etapa.faseChave)
  );
}
