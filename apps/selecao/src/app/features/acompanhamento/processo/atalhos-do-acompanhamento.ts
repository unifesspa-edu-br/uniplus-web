import { SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';
import type { BancaDeHomologacaoDto } from '@uniplus/shared-data/selecao';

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
  /** Pode configurar o processo (editar). */
  readonly configurar: boolean;
  /** Abre as publicações: configura o processo ou publica os documentos de uma fase. */
  readonly publicacoes: boolean;
  /** Pode consultar a classificação; a API decide pela unidade da fase de cada item. */
  readonly classificacao: boolean;
  /** Gera o envio ou importa o retorno do INEP pela banca em que está designada. */
  readonly notasDoEnem: boolean;
  readonly conflitosDoInep: boolean;
  readonly decisoesDaHomologacao: readonly BancaDeHomologacaoDto[];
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

function atalhosPublicados(base: string[], pode: PermissoesDosAtalhos) {
  return [
    ...(pode.publicacoes ? [{ rotulo: 'Publicações', destino: [...base, 'publicacoes'] }] : []),
    ...(pode.notasDoEnem ? [{ rotulo: 'Notas do ENEM', destino: [...base, 'notas-do-enem'] }] : []),
    ...(!pode.notasDoEnem && pode.conflitosDoInep
      ? [{ rotulo: 'Conflitos do retorno do INEP', destino: [...base, 'notas-do-enem'] }]
      : []),
    ...(pode.classificacao
      ? [{ rotulo: 'Classificação', destino: [...base, 'classificacao'] }]
      : []),
    ...atalhosDasDecisoes(base, pode.decisoesDaHomologacao),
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
  const publicado = COM_PUBLICACOES.has(processo.situacao.codigo);
  return [
    ...(pode.configurar ? [{ rotulo: 'Editar processo', destino: base }] : []),
    ...(publicado ? atalhosPublicados(base, pode) : []),
  ];
}
