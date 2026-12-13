import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { chavesRepetidas } from './chaves-repetidas';
import { referenciasNaoResolvidas } from './referencias-nao-resolvidas';
import { formatoCompativel } from './formato-compativel';
import { formaLegivel, partesLegiveis } from './forma-legivel';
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
      return recusarEstruturaInvalida(base, edicao, preparada, formatoInvalido);
    }
    return incorporarDocumentoLegivel(base, edicao, preparada);
  } catch {
    return { recusas: ['Formato ou versão incompatível.'] };
  }
}

function recusarEstruturaInvalida(
  base: DocumentoDaConfiguracao,
  edicao: DocumentoDaConfiguracao,
  preparada: DocumentoDaConfiguracao,
  formatoInvalido: boolean,
): ResultadoDaIncorporacao {
  const partes = obterPartesLegiveis(preparada);
  const recusas = formatoInvalido ? ['Formato ou versão incompatível.'] : [];
  const identidadeInvalida = identidadeDiferente(base, preparada);
  if (identidadeInvalida) recusas.push('O documento pertence a outro processo.');
  recusas.push('O documento possui estrutura inválida.');
  recusas.push(...chavesRepetidas(partes).map(() => 'O documento contém chave repetida.'));
  recusas.push(...recusasDasPartesLegiveis(base, edicao, preparada, partes));
  return { recusas };
}

function obterPartesLegiveis(preparada: DocumentoDaConfiguracao): DocumentoDaConfiguracao {
  return preparada && typeof preparada === 'object'
    ? partesLegiveis(preparada)
    : { formato: 'uniplus.selecao.configuracao', versaoFormato: 1 };
}

const partesComVinculos = [
  'cronograma',
  'etapas',
  'formularios',
  'documentosExigidos',
  'motivosDeDecisao',
];

function recusasDasPartesLegiveis(
  base: DocumentoDaConfiguracao,
  edicao: DocumentoDaConfiguracao,
  preparada: DocumentoDaConfiguracao,
  partes: DocumentoDaConfiguracao,
): string[] {
  if (!formaLegivel(base) || !formaLegivel(edicao) || typeof preparada !== 'object') return [];
  if (!preparada) return [];
  return [
    ...recusasDosVinculos(preparada, partes, edicao),
    ...conflitosComEdicao(base, edicao, incorporarPartes(base, partes).inclusoes).map(
      textoDoConflito,
    ),
  ];
}

function recusasDosVinculos(
  preparada: DocumentoDaConfiguracao,
  partes: DocumentoDaConfiguracao,
  edicao: DocumentoDaConfiguracao,
): string[] {
  if (partesComVinculos.some((nome) => nome in preparada && !(nome in partes))) return [];
  const incorporacao = incorporarPartes(edicao, partes);
  return recusasDeReferencia(incorporacao.inclusoes, incorporacao.documento);
}

function incorporarDocumentoLegivel(
  base: DocumentoDaConfiguracao,
  edicao: DocumentoDaConfiguracao,
  preparada: DocumentoDaConfiguracao,
): ResultadoDaIncorporacao {
  const incorporacao = incorporarPartes(edicao, preparada);
  const recusas = reunirRecusas(base, preparada, incorporacao.documento, incorporacao.inclusoes);
  recusas.push(
    ...conflitosComEdicao(base, edicao, incorporarPartes(base, preparada).inclusoes).map(
      textoDoConflito,
    ),
  );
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
  const anterior = base?.identificacao?.identificadorLegivel;
  const recebida = preparada?.identificacao?.identificadorLegivel;
  return typeof anterior === 'string' && typeof recebida === 'string' && anterior !== recebida;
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

function textoDoConflito(): string {
  return 'O documento contém chave em conflito com a edição.';
}
