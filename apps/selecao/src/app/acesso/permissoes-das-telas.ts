import { PERMISSAO } from '@uniplus/shared-auth/bootstrap';
import type { CodigoDePermissao } from '@uniplus/shared-auth/bootstrap';

const { selecao } = PERMISSAO;

/**
 * Permissões que abrem as publicações do processo: quem o configura, na unidade dona, e quem
 * publica os documentos de uma fase, na unidade dela. A página consulta, item a item, a capacidade
 * que a API devolve.
 */
export const PERMISSOES_DAS_PUBLICACOES_DO_PROCESSO = [
  selecao.processosConfigurar,
  selecao.documentosDaFasePublicar,
] as const satisfies readonly CodigoDePermissao[];

/**
 * Permissões que abrem cada tela protegida do app, por caminho de rota (basta uma). As rotas e o
 * menu leem daqui, para que o menu só ofereça o que a guarda da rota aceita. O painel
 * (`/dashboard`) não está aqui: basta a sessão, e ela não concede acesso a dados.
 *
 * `processo-seletivo` abre a lista de processos também a quem só consulta inscrições e a quem só
 * publica documentos de uma fase: ler o processo publicado é aberto. As telas que configuram
 * exigem `processosConfigurar`, e cada outra rota tem a própria guarda.
 *
 * `homologacao` usa `acompanhar` porque o catálogo não tem permissão própria para ela.
 */
export const PERMISSOES_DAS_TELAS = {
  'processo-seletivo': [
    selecao.processosConfigurar,
    selecao.inscricoesConsultar,
    selecao.documentosDaFasePublicar,
  ],
  homologacao: [selecao.processosAcompanhar],
  notas: [selecao.notasEnemImportar],
} as const satisfies Record<string, readonly CodigoDePermissao[]>;

/**
 * Permissões que abrem as inscrições de um processo: a lista, na aba Inscrições do acompanhamento,
 * e o detalhe e os comprovantes, abaixo de `/processo-seletivo/:id/inscricoes`.
 */
export const PERMISSOES_DAS_INSCRICOES_DO_PROCESSO = [
  selecao.inscricoesConsultar,
] as const satisfies readonly CodigoDePermissao[];

/** Permissão que abre o comprovante de uma inscrição do processo, em `…/inscricoes/:inscricaoId/comprovantes/:numero`. */
export const PERMISSOES_DO_COMPROVANTE_DA_INSCRICAO = [
  selecao.inscricoesEmitirComprovante,
] as const satisfies readonly CodigoDePermissao[];

/**
 * Permissão que abre as telas da classificação de um processo, abaixo de
 * `/processo-seletivo/:id/classificacao`. A API decide pela unidade da fase de cada item.
 */
export const PERMISSOES_DA_CLASSIFICACAO_DO_PROCESSO = [
  selecao.classificacaoConsultar,
] as const satisfies readonly CodigoDePermissao[];

/**
 * Permissão que abre os convocados para a avaliação biopsicossocial de um processo, em
 * `/processo-seletivo/:id/convocados-da-avaliacao-biopsicossocial`. A API ainda exige designação
 * vigente numa banca dessa avaliação.
 */
export const PERMISSOES_DOS_CONVOCADOS_DA_BIOPSICOSSOCIAL = [
  selecao.convocadosDaAvaliacaoBiopsicossocialConsultar,
] as const satisfies readonly CodigoDePermissao[];

/**
 * Permissão que abre o resultado preliminar das chamadas de um processo. A API decide pela unidade
 * da fase de cada chamada.
 */
export const PERMISSOES_DO_RESULTADO_PRELIMINAR = [
  selecao.documentosDaFasePublicar,
] as const satisfies readonly CodigoDePermissao[];

export type CaminhoDeTela = keyof typeof PERMISSOES_DAS_TELAS;

/**
 * Permissão que libera o atalho de editar do acompanhamento: a mesma que a rota de destino exige.
 * Consultar o acompanhamento não a concede, e a API decide por recurso e unidade. O atalho das
 * publicações segue `PERMISSOES_DAS_PUBLICACOES_DO_PROCESSO`.
 */
export const PERMISSOES_DO_ATALHO_DE_EDITAR = [
  selecao.processosConfigurar,
] as const satisfies readonly CodigoDePermissao[];
