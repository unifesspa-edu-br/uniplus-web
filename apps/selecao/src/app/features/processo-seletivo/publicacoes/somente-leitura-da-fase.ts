import type { FaseComProdutosPrevistosDto } from '@uniplus/shared-data/selecao';

export const MOTIVO_DAS_ETAPAS_SEM_FASE =
  'Estas etapas não estão ligadas a uma fase, e por isso os documentos delas não podem ser publicados aqui.';

const SEM_UNIDADE_RESPONSAVEL =
  'A configuração publicada do processo não informa a unidade responsável por esta fase, e por isso os documentos dela não podem ser publicados.';

const SEM_PERMISSAO_NA_FASE =
  'Você não tem permissão para publicar os documentos desta fase. Quem publica é a unidade responsável por ela.';

const SO_CONSULTA =
  'Você pode ver a lista dos documentos desta fase. A publicação não está disponível para você nesta tela.';

type PermissaoDaFase = Pick<
  FaseComProdutosPrevistosDto,
  'temPermissaoParaPublicar' | 'unidadeResponsavel'
>;

/** Por que a pessoa só lê os documentos da fase; `null` quando pode agir neles. */
export function motivoDaSomenteLeitura(
  fase: PermissaoDaFase,
  temPermissaoDePublicar: boolean,
): string | null {
  if (!fase.temPermissaoParaPublicar) {
    return fase.unidadeResponsavel === null ? SEM_UNIDADE_RESPONSAVEL : SEM_PERMISSAO_NA_FASE;
  }
  return temPermissaoDePublicar ? null : SO_CONSULTA;
}
