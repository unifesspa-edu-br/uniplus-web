import { SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';
import type { BancaDeAvaliacaoDto, BancaParaEmitirParecerDto } from '@uniplus/shared-data/selecao';

import {
  podeAgirNasNotasDoEnem,
  podeDecidirAHomologacao,
  podeResolverConflitoDoInep,
  type CapacidadesNaBanca,
} from '../../../acesso/capacidades-na-banca';
import {
  ANALISE_DOCUMENTAL,
  VOTACAO_DA_BANCA,
  type TrabalhoDaBanca,
} from '../../analise-documental/trabalho-da-banca';
import { rotaDosConvocados } from '../../convocados-da-avaliacao-biopsicossocial/rota-dos-convocados';

export interface AtalhoDoAcompanhamento {
  readonly rotulo: string;
  readonly destino: readonly string[];
}

/** Estados cadastrais em que a página administrativa de publicações existe; rascunho e desconhecido ficam fora. */
const COM_PUBLICACOES: ReadonlySet<string> = new Set([
  SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
  SituacaoDoProcessoSeletivoCodigo.ENCERRADO,
  SituacaoDoProcessoSeletivoCodigo.CANCELADO,
]);

export function temPublicacoes(situacao: SituacaoDoProcessoSeletivoCodigo): boolean {
  return COM_PUBLICACOES.has(situacao);
}

interface ProcessoDoAcompanhamento {
  readonly id: string;
  readonly situacao: { readonly codigo: SituacaoDoProcessoSeletivoCodigo; readonly rotulo: string };
}

/** O que a pessoa pode fazer no processo: cada atalho é oferecido só a quem pode usar o destino. */
export interface PermissoesDosAtalhos {
  /** Pode configurar o processo (editar). */
  readonly configurar: boolean;
  /** Abre as publicações: configura o processo ou publica os documentos de uma fase. */
  readonly publicacoes: boolean;
  /** Pode consultar a classificação; a API decide pela unidade da fase de cada item. */
  readonly classificacao: boolean;
  /** Pode publicar documentos em alguma fase; a API decide de qual. */
  readonly resultadoPreliminar: boolean;
  /** A API devolveu as chamadas dos convocados para a avaliação biopsicossocial. */
  readonly convocadosDaBiopsicossocial: boolean;
  /** Gera o envio ou importa o retorno do INEP pela banca em que está designada. */
  readonly notasDoEnem: boolean;
  readonly conflitosDoInep: boolean;
  readonly decisoesDaHomologacao: readonly BancaParaEmitirParecerDto[];
  readonly analisesDocumentais: readonly BancaDeAvaliacaoDto[];
}

/** O que as designações da pessoa em bancas do processo oferecem. */
export function atalhosDasBancasDaPessoa(
  capacidades: CapacidadesNaBanca,
): Omit<
  PermissoesDosAtalhos,
  | 'configurar'
  | 'publicacoes'
  | 'classificacao'
  | 'resultadoPreliminar'
  | 'convocadosDaBiopsicossocial'
> {
  return {
    notasDoEnem: podeAgirNasNotasDoEnem(capacidades),
    conflitosDoInep: podeResolverConflitoDoInep(capacidades),
    decisoesDaHomologacao: podeDecidirAHomologacao(capacidades)
      ? capacidades.bancasDeHomologacao
      : [],
    analisesDocumentais: capacidades.bancasDeAvaliacao,
  };
}

function atalhoDaDecisao(base: string[], banca: BancaParaEmitirParecerDto, multiplas: boolean) {
  return {
    rotulo: `Decisão das inscrições${multiplas ? ` — ${banca.nome}` : ''}`,
    destino: [...base, 'fases', banca.faseId, 'bancas', banca.bancaId, 'decisao-da-homologacao'],
  };
}

function atalhosDasDecisoes(base: string[], bancas: readonly BancaParaEmitirParecerDto[]) {
  return bancas.map((banca) => atalhoDaDecisao(base, banca, bancas.length > 1));
}

function atalhosDoTrabalho(
  base: string[],
  bancas: readonly BancaDeAvaliacaoDto[],
  { atende, segmento }: TrabalhoDaBanca,
) {
  return bancas.filter(atende).map((banca) => ({
    rotulo: banca.nome,
    destino: [...base, ...caminhoDaBanca(banca), segmento],
  }));
}

function caminhoDaBanca({ faseId, etapaId, bancaId }: BancaDeAvaliacaoDto): string[] {
  return ['fases', faseId, 'etapas', etapaId, 'bancas', bancaId];
}

/** O nome da banca diz o que ela faz. */
function atalhosDasAnalises(base: string[], bancas: readonly BancaDeAvaliacaoDto[]) {
  return [ANALISE_DOCUMENTAL, VOTACAO_DA_BANCA].flatMap((trabalho) =>
    atalhosDoTrabalho(base, bancas, trabalho),
  );
}

function atalhoDosConvocados(processoId: string) {
  const rotulo = 'Convocados PcD: avaliação biopsicossocial';
  return { rotulo, destino: rotaDosConvocados(processoId) };
}

/** A tela das notas do ENEM tem um endereço só; o rótulo diz o que a pessoa vai fazer nela. */
function atalhosDasNotasDoEnem(base: string[], pode: PermissoesDosAtalhos) {
  const destino = [...base, 'notas-do-enem'];
  if (pode.notasDoEnem) return [{ rotulo: 'Notas do ENEM', destino }];
  return pode.conflitosDoInep ? [{ rotulo: 'Conflitos do retorno do INEP', destino }] : [];
}

function atalhosPublicados(processoId: string, base: string[], pode: PermissoesDosAtalhos) {
  return [
    ...(pode.publicacoes ? [{ rotulo: 'Publicações', destino: [...base, 'publicacoes'] }] : []),
    ...atalhosDasNotasDoEnem(base, pode),
    ...(pode.classificacao
      ? [{ rotulo: 'Classificação', destino: [...base, 'classificacao'] }]
      : []),
    ...(pode.resultadoPreliminar
      ? [{ rotulo: 'Resultado preliminar', destino: [...base, 'resultados-preliminares'] }]
      : []),
    ...(pode.convocadosDaBiopsicossocial ? [atalhoDosConvocados(processoId)] : []),
    ...atalhosDasDecisoes(base, pode.decisoesDaHomologacao),
    ...atalhosDasAnalises(base, pode.analisesDocumentais),
  ];
}

/**
 * Atalhos disponíveis. Sem permissão (carregando, ausente ou com falha) nem capacidade nas notas
 * do ENEM, nenhum é oferecido. O status cadastral decide Publicações e Notas
 * do ENEM; não é situação operacional.
 */
export function atalhosDoAcompanhamento(
  processo: ProcessoDoAcompanhamento,
  pode: PermissoesDosAtalhos,
): readonly AtalhoDoAcompanhamento[] {
  const base = ['/processo-seletivo', processo.id];
  const publicado = temPublicacoes(processo.situacao.codigo);
  return [
    ...(pode.configurar ? [{ rotulo: 'Editar processo', destino: base }] : []),
    ...(publicado ? atalhosPublicados(processo.id, base, pode) : []),
  ];
}
