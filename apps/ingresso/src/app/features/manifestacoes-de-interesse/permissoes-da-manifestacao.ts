import { PERMISSAO } from '@uniplus/shared-auth/bootstrap';

/** Quem tem uma das duas chega à área: a de definir o prazo ou a de consultar. */
export const PERMISSOES_DA_MANIFESTACAO = [
  PERMISSAO.selecao.manifestacoesDeInteresseDefinirPrazo,
  PERMISSAO.selecao.manifestacoesDeInteresseConsultar,
] as const;
