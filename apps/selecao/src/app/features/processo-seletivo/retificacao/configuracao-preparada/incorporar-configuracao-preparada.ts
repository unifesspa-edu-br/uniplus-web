import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { chavesRepetidas } from './chaves-repetidas';
import { referenciasNaoResolvidas } from './referencias-nao-resolvidas';
import { formatoCompativel } from './formato-compativel';
import { formaLegivel, partesLegiveis } from './forma-legivel';
import { conflitosComEdicao } from './conflitos-com-edicao';
import { incorporarPartes } from './partes-incorporadas';
import type { Inclusoes } from './partes-incorporadas';
import { partesDeixadasDeFora } from './partes-deixadas-de-fora';

const FORMATO_INCOMPATIVEL =
  'Não foi possível usar este arquivo. Escolha um arquivo de configuração compatível.';
const ESTRUTURA_INVALIDA =
  'Não foi possível ler todas as informações do arquivo. Confira o arquivo ou escolha outro.';
const ITEM_REPETIDO =
  'Dois itens usam o mesmo identificador interno. Corrija o arquivo e envie novamente.';
const INFORMACAO_AUSENTE =
  'O arquivo menciona uma informação que não foi encontrada. Confira as informações relacionadas ou escolha outro arquivo.';
const CONFLITO_COM_EDICAO =
  'Uma informação do arquivo entra em conflito com a edição atual. Confira o arquivo e a edição antes de continuar.';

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
    if (!formaLegivel(preparada) || !formaLegivel(base) || !formaLegivel(edicao))
      return recusarEstruturaInvalida(base, edicao, preparada, formatoInvalido);
    return incorporarDocumentoLegivel(base, edicao, preparada);
  } catch {
    return { recusas: [FORMATO_INCOMPATIVEL] };
  }
}

function recusarEstruturaInvalida(
  base: DocumentoDaConfiguracao,
  edicao: DocumentoDaConfiguracao,
  preparada: DocumentoDaConfiguracao,
  formatoInvalido: boolean,
): ResultadoDaIncorporacao {
  const partes = obterPartesLegiveis(preparada);
  const recusas = formatoInvalido ? [FORMATO_INCOMPATIVEL] : [];
  const identidadeInvalida = identidadeDiferente(base, preparada);
  if (identidadeInvalida) recusas.push('O documento pertence a outro processo.');
  recusas.push(ESTRUTURA_INVALIDA);
  recusas.push(...chavesRepetidas(partes).map(() => ITEM_REPETIDO));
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
    ...(!formatoCompativel(preparada) ? [FORMATO_INCOMPATIVEL] : []),
    ...(identidadeDiferente(base, preparada) ? ['O documento pertence a outro processo.'] : []),
    ...chavesRepetidas(preparada).map(() => ITEM_REPETIDO),
    ...recusasDeReferencia(inclusoes, aceita),
  ];
}

function recusasDeReferencia(inclusoes: Inclusoes, aceita: DocumentoDaConfiguracao): string[] {
  return Array.from(
    { length: referenciasNaoResolvidas(inclusoes, aceita) },
    () => INFORMACAO_AUSENTE,
  );
}

function textoDoConflito(): string {
  return CONFLITO_COM_EDICAO;
}
