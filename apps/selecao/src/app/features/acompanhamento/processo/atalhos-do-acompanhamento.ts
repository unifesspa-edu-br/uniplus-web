import { SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';
import type { BancaDeAvaliacaoDto, BancaDeHomologacaoDto } from '@uniplus/shared-data/selecao';

import {
  podeAgirNasNotasDoEnem,
  podeDecidirAHomologacao,
  podeResolverConflitoDoInep,
  type CapacidadesNaBanca,
} from '../../../acesso/capacidades-na-banca';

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

interface ProcessoDoAcompanhamento {
  readonly id: string;
  readonly situacao: { readonly codigo: SituacaoDoProcessoSeletivoCodigo; readonly rotulo: string };
}

/** O que a pessoa pode fazer no processo: cada atalho é oferecido só a quem pode usar o destino. */
export interface PermissoesDosAtalhos {
  /** Pode configurar o processo (editar e publicações). */
  readonly configurar: boolean;
  /** Gera o envio ou importa o retorno do INEP pela banca em que está designada. */
  readonly notasDoEnem: boolean;
  readonly conflitosDoInep: boolean;
  readonly decisoesDaHomologacao: readonly BancaDeHomologacaoDto[];
  readonly analisesDocumentais: readonly BancaDeAvaliacaoDto[];
}

/** O que as designações da pessoa em bancas do processo oferecem. */
export function atalhosDasBancasDaPessoa(
  capacidades: CapacidadesNaBanca,
): Omit<PermissoesDosAtalhos, 'configurar'> {
  return {
    notasDoEnem: podeAgirNasNotasDoEnem(capacidades),
    conflitosDoInep: podeResolverConflitoDoInep(capacidades),
    decisoesDaHomologacao: podeDecidirAHomologacao(capacidades)
      ? capacidades.bancasDeHomologacao
      : [],
    analisesDocumentais: capacidades.bancasDeAvaliacao,
  };
}

function atalhoDaDecisao(base: string[], banca: BancaDeHomologacaoDto, multiplas: boolean) {
  return {
    rotulo: `Decisão das inscrições${multiplas ? ` — ${banca.nome}` : ''}`,
    destino: [...base, 'fases', banca.faseId, 'bancas', banca.bancaId, 'decisao-da-homologacao'],
  };
}

function atalhosDasDecisoes(base: string[], bancas: readonly BancaDeHomologacaoDto[]) {
  return bancas.map((banca) => atalhoDaDecisao(base, banca, bancas.length > 1));
}

function atalhoDaAnalise(base: string[], banca: BancaDeAvaliacaoDto, multiplas: boolean) {
  const etapa = ['fases', banca.faseId, 'etapas', banca.etapaId];
  return {
    rotulo: `Análise documental${multiplas ? ` — ${banca.nome}` : ''}`,
    destino: [...base, ...etapa, 'bancas', banca.bancaId, 'analise-documental'],
  };
}

function atalhosDasAnalises(base: string[], bancas: readonly BancaDeAvaliacaoDto[]) {
  return bancas.map((banca) => atalhoDaAnalise(base, banca, bancas.length > 1));
}

function atalhosPublicados(base: string[], pode: PermissoesDosAtalhos) {
  return [
    ...(pode.configurar ? [{ rotulo: 'Publicações', destino: [...base, 'publicacoes'] }] : []),
    ...(pode.notasDoEnem ? [{ rotulo: 'Notas do ENEM', destino: [...base, 'notas-do-enem'] }] : []),
    ...(!pode.notasDoEnem && pode.conflitosDoInep
      ? [{ rotulo: 'Conflitos do retorno do INEP', destino: [...base, 'notas-do-enem'] }]
      : []),
    ...atalhosDasDecisoes(base, pode.decisoesDaHomologacao),
    ...atalhosDasAnalises(base, pode.analisesDocumentais),
  ];
}

/**
 * Atalhos disponíveis. Sem a permissão de configurar (carregando, ausente ou com falha) nem a
 * capacidade nas notas do ENEM, nenhum é oferecido. O status cadastral decide Publicações e Notas
 * do ENEM; não é situação operacional.
 */
export function atalhosDoAcompanhamento(
  processo: ProcessoDoAcompanhamento,
  pode: PermissoesDosAtalhos,
): readonly AtalhoDoAcompanhamento[] {
  const base = ['/processo-seletivo', processo.id];
  const publicado = COM_PUBLICACOES.has(processo.situacao.codigo);
  return [
    ...(pode.configurar ? [{ rotulo: 'Editar processo', destino: base }] : []),
    ...(publicado ? atalhosPublicados(base, pode) : []),
  ];
}
