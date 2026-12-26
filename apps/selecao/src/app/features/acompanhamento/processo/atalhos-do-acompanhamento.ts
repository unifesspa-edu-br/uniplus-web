import { SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';
import type {
  BancaComSessoesDto,
  BancaDeAvaliacaoDto,
  BancaDeRecursoDto,
  BancaParaEmitirParecerDto,
} from '@uniplus/shared-data/selecao';

import {
  podeAgirNasNotasDoEnem,
  podeDecidirAHomologacao,
  podeEmitirParecerDaClassificacao,
  podeResolverConflitoDoInep,
  rotaDosRecursos,
  type CapacidadesNaBanca,
} from '../../../acesso/capacidades-na-banca';
import { rotaDasSessoes } from '../../analise-documental/rota-da-analise-documental';
import {
  ANALISE_DOCUMENTAL,
  PRE_ANALISE,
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
  /** Os nomes das etapas distinguem bancas de mesmo nome. */
  readonly etapas?: readonly EtapaDoAtalho[];
}

interface EtapaDoAtalho {
  readonly id: string;
  readonly identificacao: { readonly nome: string };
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
  readonly pareceresDaClassificacao: readonly BancaParaEmitirParecerDto[];
  readonly agendas: readonly BancaComSessoesDto[];
  readonly recursos?: readonly BancaDeRecursoDto[];
}

function bancasDaDecisao(capacidades: CapacidadesNaBanca): readonly BancaParaEmitirParecerDto[] {
  return podeDecidirAHomologacao(capacidades) ? capacidades.bancasDeHomologacao : [];
}

function bancasDoParecer(capacidades: CapacidadesNaBanca): readonly BancaParaEmitirParecerDto[] {
  return podeEmitirParecerDaClassificacao(capacidades) ? capacidades.bancasDaClassificacao : [];
}

type PermissoesDasBancas = Omit<
  PermissoesDosAtalhos,
  | 'configurar'
  | 'publicacoes'
  | 'classificacao'
  | 'resultadoPreliminar'
  | 'convocadosDaBiopsicossocial'
>;

/** O que as designações da pessoa em bancas do processo oferecem. */
export function atalhosDasBancasDaPessoa(capacidades: CapacidadesNaBanca): PermissoesDasBancas {
  return {
    notasDoEnem: podeAgirNasNotasDoEnem(capacidades),
    conflitosDoInep: podeResolverConflitoDoInep(capacidades),
    decisoesDaHomologacao: bancasDaDecisao(capacidades),
    pareceresDaClassificacao: bancasDoParecer(capacidades),
    analisesDocumentais: capacidades.bancasDeAvaliacao,
    agendas: capacidades.bancasComSessoes,
    recursos: capacidades.bancasDeRecurso ?? [],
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

function atalhosDosPareceres(base: string[], bancas: readonly BancaParaEmitirParecerDto[]) {
  return bancas.map((banca) => ({
    rotulo: `Parecer da classificação${bancas.length > 1 ? ` — ${banca.nome}` : ''}`,
    destino: [...base, 'fases', banca.faseId, 'bancas', banca.bancaId, 'parecer-da-classificacao'],
  }));
}

function atalhosDosRecursos(processoId: string, bancas: readonly BancaDeRecursoDto[]) {
  return bancas.map((banca) => ({
    rotulo: `Recursos — ${banca.nome}`,
    destino: rotaDosRecursos(processoId, banca),
  }));
}

/** Sem título próprio, o trabalho é chamado pelo nome da banca. */
function rotuloDoAtalho(trabalho: TrabalhoDaBanca, banca: BancaDeAvaliacaoDto, quantas: number) {
  if (trabalho.titulo === null) return banca.nome;
  return quantas > 1 ? `${trabalho.titulo} — ${banca.nome}` : trabalho.titulo;
}

function atalhosDoTrabalho(
  base: string[],
  bancas: readonly BancaDeAvaliacaoDto[],
  trabalho: TrabalhoDaBanca,
) {
  const doTrabalho = bancas.filter(trabalho.atende);
  return doTrabalho.map((banca) => ({
    rotulo: rotuloDoAtalho(trabalho, banca, doTrabalho.length),
    destino: [...base, ...caminhoDaBanca(banca), trabalho.segmento],
  }));
}

function caminhoDaBanca({ faseId, etapaId, bancaId }: BancaDeAvaliacaoDto): string[] {
  return ['fases', faseId, 'etapas', etapaId, 'bancas', bancaId];
}

function atalhosDasAnalises(base: string[], bancas: readonly BancaDeAvaliacaoDto[]) {
  return [PRE_ANALISE, ANALISE_DOCUMENTAL, VOTACAO_DA_BANCA].flatMap((trabalho) =>
    atalhosDoTrabalho(base, bancas, trabalho),
  );
}

function atalhoDosConvocados(processoId: string) {
  const rotulo = 'Convocados PcD: avaliação biopsicossocial';
  return { rotulo, destino: rotaDosConvocados(processoId) };
}

function vezes(textos: readonly string[], texto: string): number {
  return textos.filter((outro) => outro === texto).length;
}

/** Cada link tem nome próprio: o nome repetido ganha a etapa e, se ainda repetir, a ordem. */
function nomesDistintos(
  bancas: readonly BancaComSessoesDto[],
  etapas: readonly EtapaDoAtalho[],
): string[] {
  const nomes = bancas.map((banca) => banca.nome);
  const comEtapa = bancas.map(({ nome, etapaId }) => {
    const etapa = etapas.find(({ id }) => id === etapaId);
    return vezes(nomes, nome) > 1 && etapa ? `${nome} (${etapa.identificacao.nome})` : nome;
  });
  return comEtapa.map((nome, indice) =>
    vezes(comEtapa, nome) > 1 ? `${nome} ${vezes(comEtapa.slice(0, indice + 1), nome)}` : nome,
  );
}

function atalhosDasAgendas(
  processo: ProcessoDoAcompanhamento,
  bancas: readonly BancaComSessoesDto[],
) {
  const nomes = nomesDistintos(bancas, processo.etapas ?? []);
  return bancas.map((banca, indice) => ({
    rotulo: `Sessões — ${nomes[indice]}`,
    destino: rotaDasSessoes({ ...banca, processoId: processo.id }),
  }));
}

/** A tela das notas do ENEM tem um endereço só; o rótulo diz o que a pessoa vai fazer nela. */
function atalhosDasNotasDoEnem(base: string[], pode: PermissoesDosAtalhos) {
  const destino = [...base, 'notas-do-enem'];
  if (pode.notasDoEnem) return [{ rotulo: 'Notas do ENEM', destino }];
  return pode.conflitosDoInep ? [{ rotulo: 'Conflitos do retorno do INEP', destino }] : [];
}

function atalhosPublicados(
  processo: ProcessoDoAcompanhamento,
  base: string[],
  pode: PermissoesDosAtalhos,
) {
  return [
    ...(pode.publicacoes ? [{ rotulo: 'Publicações', destino: [...base, 'publicacoes'] }] : []),
    ...atalhosDasNotasDoEnem(base, pode),
    ...(pode.classificacao
      ? [{ rotulo: 'Classificação', destino: [...base, 'classificacao'] }]
      : []),
    ...atalhosDaPublicacaoEDaBanca(processo, base, pode),
  ];
}

function atalhosDaPublicacaoEDaBanca(
  processo: ProcessoDoAcompanhamento,
  base: string[],
  pode: PermissoesDosAtalhos,
) {
  return [
    ...atalhosDoResultadoPreliminar(base, pode),
    ...(pode.convocadosDaBiopsicossocial ? [atalhoDosConvocados(processo.id)] : []),
    ...atalhosDasDecisoes(base, pode.decisoesDaHomologacao),
    ...atalhosDosPareceres(base, pode.pareceresDaClassificacao),
    ...atalhosDosRecursos(processo.id, pode.recursos ?? []),
    ...atalhosDasAnalises(base, pode.analisesDocumentais),
    ...atalhosDasAgendas(processo, pode.agendas),
  ];
}

function atalhosDoResultadoPreliminar(base: string[], pode: PermissoesDosAtalhos) {
  return pode.resultadoPreliminar
    ? [{ rotulo: 'Resultado preliminar', destino: [...base, 'resultados-preliminares'] }]
    : [];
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
    ...(publicado ? atalhosPublicados(processo, base, pode) : []),
  ];
}
