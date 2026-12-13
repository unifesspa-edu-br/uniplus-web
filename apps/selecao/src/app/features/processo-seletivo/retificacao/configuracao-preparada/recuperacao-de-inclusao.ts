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
  if (motivoDaInclusao(atual, pendente, inclusao)) return null;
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

export function motivoDaInclusao(
  atual: Documento,
  pendente: Documento,
  inclusao: InclusaoEmConflito,
): string | null {
  const ocupada =
    inclusao.parte === 'fase'
      ? atual.cronograma?.fases?.find((fase) => fase.chave === inclusao.chave)
      : atual.etapas?.find((etapa) => etapa.chave === inclusao.chave);
  if (ocupada)
    return `Já existe uma parte com esse lugar na versão atual: ${nomeDaParte(ocupada)}.`;
  return motivoDaFase(atual, pendente, inclusao);
}

function motivoDaFase(
  atual: Documento,
  pendente: Documento,
  inclusao: InclusaoEmConflito,
): string | null {
  const etapa = pendente.etapas?.find((item) => item.chave === inclusao.chave);
  if (inclusao.parte !== 'etapa') return null;
  if (!etapa?.faseChave) return null;
  const anterior = faseDoDocumento(pendente, etapa.faseChave);
  const destino = faseDoDocumento(atual, etapa.faseChave);
  if (!destino) return 'A fase desta etapa não está na versão atual.';
  if (JSON.stringify(anterior) !== JSON.stringify(destino))
    return `A fase de destino mudou: ${nomeDaParte(destino)}.`;
  return null;
}

function nomeDaParte(parte: {
  nome?: string | null;
  tipoEtapaNome?: string | null;
  tipoFaseNome?: string | null;
}): string {
  return parte.nome || parte.tipoEtapaNome || parte.tipoFaseNome || 'Parte sem nome';
}

function faseDoDocumento(documento: Documento, chave: string) {
  return documento.cronograma?.fases?.find((fase) => fase.chave === chave);
}
