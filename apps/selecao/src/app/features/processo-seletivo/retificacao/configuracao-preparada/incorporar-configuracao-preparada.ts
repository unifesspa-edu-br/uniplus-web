import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { chavesRepetidas } from './chaves-repetidas';
import { referenciasNaoResolvidas } from './referencias-nao-resolvidas';
import { formatoCompativel } from './formato-compativel';
import { formaLegivel } from './forma-legivel';
import { conflitosComEdicao } from './conflitos-com-edicao';
import { incorporarPartes } from './partes-incorporadas';
import type { Inclusoes } from './partes-incorporadas';
import { partesDeixadasDeFora } from './partes-deixadas-de-fora';

export type ResultadoDaIncorporacao =
  | { readonly recusas: readonly string[] }
  | {
      readonly documento: DocumentoDaConfiguracao;
      readonly incorporado: readonly string[];
      readonly deixadoDeFora: readonly string[];
    };

export function incorporarConfiguracaoPreparada(
  base: DocumentoDaConfiguracao,
  edicao: DocumentoDaConfiguracao,
  preparada: DocumentoDaConfiguracao,
): ResultadoDaIncorporacao {
  try {
    const formatoInvalido = !preparada || !formatoCompativel(preparada);
    if (!formaLegivel(preparada) || !formaLegivel(base) || !formaLegivel(edicao)) {
      return recusarEstruturaInvalida(formatoInvalido);
    }
    return incorporarDocumentoLegivel(base, edicao, preparada);
  } catch {
    return { recusas: ['Formato ou versão incompatível.'] };
  }
}

function recusarEstruturaInvalida(formatoInvalido: boolean): ResultadoDaIncorporacao {
  return {
    recusas: [
      ...(formatoInvalido ? ['Formato ou versão incompatível.'] : []),
      'O documento possui estrutura inválida.',
    ],
  };
}

function incorporarDocumentoLegivel(
  base: DocumentoDaConfiguracao,
  edicao: DocumentoDaConfiguracao,
  preparada: DocumentoDaConfiguracao,
): ResultadoDaIncorporacao {
  const incorporacao = incorporarPartes(edicao, preparada);
  const recusas = reunirRecusas(base, preparada, incorporacao.documento, incorporacao.inclusoes);
  recusas.push(...conflitosComEdicao(base, edicao, preparada));
  if (recusas.length) return { recusas };
  return resultadoAceito(base, preparada, incorporacao);
}

function resultadoAceito(
  base: DocumentoDaConfiguracao,
  preparada: DocumentoDaConfiguracao,
  incorporacao: ReturnType<typeof incorporarPartes>,
): ResultadoDaIncorporacao {
  return {
    incorporado: incorporacao.incorporado,
    documento: structuredClone(incorporacao.documento),
    deixadoDeFora: partesDeixadasDeFora(base, preparada, incorporacao.inclusoes),
  };
}

function identidadeDiferente(
  base: DocumentoDaConfiguracao,
  preparada: DocumentoDaConfiguracao,
): boolean {
  const anterior = base.identificacao?.identificadorLegivel;
  const recebida = preparada.identificacao?.identificadorLegivel;
  return anterior !== undefined && recebida !== undefined && anterior !== recebida;
}

function reunirRecusas(
  base: DocumentoDaConfiguracao,
  preparada: DocumentoDaConfiguracao,
  aceita: DocumentoDaConfiguracao,
  inclusoes: Inclusoes,
): string[] {
  return [
    ...(!formatoCompativel(preparada) ? ['Formato ou versão incompatível.'] : []),
    ...(identidadeDiferente(base, preparada) ? ['O documento pertence a outro processo.'] : []),
    ...chavesRepetidas(preparada).map(() => 'O documento contém chave repetida.'),
    ...recusasDeReferencia(inclusoes, aceita),
  ];
}

function recusasDeReferencia(inclusoes: Inclusoes, aceita: DocumentoDaConfiguracao): string[] {
  return Array.from(
    { length: referenciasNaoResolvidas(inclusoes, aceita) },
    () => 'O documento contém referência não encontrada.',
  );
}
