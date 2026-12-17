import { SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';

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
  const editar = { rotulo: 'Editar processo', destino: base };
  const publicacoes = { rotulo: 'Publicações', destino: [...base, 'publicacoes'] };
  const notas = { rotulo: 'Notas do ENEM', destino: [...base, 'notas-do-enem'] };
  return [
    ...(pode.configurar ? [editar] : []),
    ...(pode.configurar && publicado ? [publicacoes] : []),
    ...(pode.notasDoEnem && publicado ? [notas] : []),
  ];
}
