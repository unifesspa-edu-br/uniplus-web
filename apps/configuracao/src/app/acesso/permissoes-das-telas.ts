import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService, PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { aguardarPermissoesComSessao } from '@uniplus/shared-auth/guards';
import type { CodigoDePermissao } from '@uniplus/shared-auth/bootstrap';

const { autorizacao, configuracao, organizacao, publicacoes, selecao } = PERMISSAO;

/**
 * O perfil de acesso abre para quem o mantém, para quem aprova uma das etapas da versão dele e para
 * quem só consulta as versões (UNI-REQ-0372); as ações dependem da permissão de cada uma.
 */
export const PERMISSOES_DO_PERFIL = [
  autorizacao.perfisManter,
  autorizacao.perfisAprovarFuncional,
  autorizacao.perfisAprovarProtecaoDeDados,
  autorizacao.perfisConsultarVersoes,
] as const satisfies readonly CodigoDePermissao[];

/**
 * A revisão de acessos abre para quem a conduz, para quem revê os itens de quem é Representante do
 * controlador e para quem só a consulta; as ações dependem da permissão de decidir cada item.
 */
export const PERMISSOES_DA_REVISAO = [
  autorizacao.revisoesConduzir,
  autorizacao.revisoesReverProtecaoDeDados,
  autorizacao.revisoesConsultar,
] as const satisfies readonly CodigoDePermissao[];

/**
 * O detalhe da concessão, com a revogação e o motivo dela, abre para quem administra as concessões
 * e para quem só as consulta; a revisão de acessos leva até ele.
 */
export const PERMISSOES_DA_CONCESSAO = [
  autorizacao.concessoesAdministrar,
  autorizacao.concessoesConsultar,
] as const satisfies readonly CodigoDePermissao[];

/**
 * A fila e o detalhe das providências sobre concessões abrem para quem administra as concessões,
 * que responde e atende, e para quem solicita, que acompanha (UNI-REQ-0375 e UNI-REQ-0376).
 */
export const PERMISSOES_DA_PROVIDENCIA = [
  autorizacao.concessoesAdministrar,
  autorizacao.providenciasSolicitar,
] as const satisfies readonly CodigoDePermissao[];

/**
 * Permissões que abrem cada tela, por caminho de rota (basta uma). Rotas e menu leem daqui, para
 * que o item visível seja sempre um clique que a guarda aceita. A ordem é a da primeira tela
 * oferecida a quem entra sem destino.
 *
 * Lista vazia libera a tela a toda pessoa autenticada; ela não conta como destino de entrada.
 *
 * Tipo de processo, dado do candidato e modelo de formulário abrem pela consulta; a manutenção é
 * a ação dentro da tela.
 */
export const PERMISSOES_DAS_TELAS = {
  unidades: [organizacao.unidadesManter],
  assinantes: [configuracao.assinantesManter],
  instituicao: [organizacao.instituicaoManter],
  campi: [configuracao.campiManter],
  'locais-oferta': [configuracao.locaisOfertaManter],
  'reserva-demografica': [configuracao.referenciasReservaDemograficaManter],
  'pesos-por-area': [configuracao.pesosAreaEnemManter],
  cursos: [configuracao.cursosManter],
  'ofertas-curso': [configuracao.ofertasCursoManter],
  modalidades: [],
  'tipos-de-fase': [configuracao.tiposDeFaseManter],
  'precedencias-fase': [configuracao.precedenciasFaseManter],
  'tipos-banca': [configuracao.tiposBancaManter],
  'motivos-de-decisao': [selecao.motivosDeDecisaoManter],
  'tipos-etapa': [configuracao.tiposEtapaManter],
  'tipos-processo': [configuracao.tiposProcessoConsultar],
  'tipos-ato': [publicacoes.tiposAtoManter],
  'dados-candidato': [configuracao.dadosCandidatoConsultar],
  'modelos-formulario': [configuracao.modelosFormularioConsultar],
  'simulador-de-formulario': [configuracao.modelosFormularioConsultar],
  'listas-de-conferencia': [
    configuracao.listasDeConferenciaConsultar,
    configuracao.listasDeConferenciaConsultarNaUnidade,
  ],
  'tipos-documento': [configuracao.tiposDocumentoManter],
  'modelos-documento': [configuracao.modelosDocumentoManter],
  // Quem aprova decide; quem consulta e quem se manifesta (Encarregado de dados) só leem e opinam.
  'protecao-do-catalogo': [
    configuracao.protecaoDoCatalogoAprovar,
    configuracao.protecaoDoCatalogoConsultar,
    configuracao.protecaoDoCatalogoManifestar,
  ],
  'bases-legais-fada': [configuracao.baseLegalDoFadaManter],
  'condicoes-atendimento': [configuracao.condicoesAtendimentoManter],
  'recursos-acessibilidade': [configuracao.recursosAcessibilidadeManter],
  'tipos-deficiencia': [configuracao.tiposDeficienciaManter],
  'termos-consentimento': [configuracao.termosConsentimentoManter],
  'calendario-dias-uteis': [configuracao.calendariosDiasUteisManter],
  // Pedir acesso e acompanhar os próprios pedidos é de toda pessoa autenticada: lista vazia.
  'acessos/pedidos': [],
  // A fila das providências é a primeira de quem administra concessões (UNI-REQ-0375).
  'acessos/providencias': PERMISSOES_DA_PROVIDENCIA,
  'acessos/fila-do-gestor': [autorizacao.pedidosAprovarFuncional],
  'acessos/fila-da-protecao-de-dados': [autorizacao.pedidosAprovarProtecaoDeDados],
  'acessos/historico': [
    autorizacao.pedidosAprovarFuncional,
    autorizacao.pedidosAprovarProtecaoDeDados,
    autorizacao.pedidosConsultar,
  ],
  'acessos/concessoes': PERMISSOES_DA_CONCESSAO,
  'acessos/perfis': PERMISSOES_DO_PERFIL,
  'acessos/versoes-de-perfil/gestao-de-acessos': [autorizacao.perfisAprovarFuncional],
  'acessos/versoes-de-perfil/protecao-de-dados': [autorizacao.perfisAprovarProtecaoDeDados],
  'acessos/janelas-de-migracao/gestao-de-acessos': [autorizacao.perfisAprovarFuncional],
  'acessos/janelas-de-migracao/protecao-de-dados': [autorizacao.perfisAprovarProtecaoDeDados],
  'acessos/reclassificacoes/gestao-de-acessos': [autorizacao.perfisAprovarFuncional],
  'acessos/reclassificacoes/protecao-de-dados': [autorizacao.perfisAprovarProtecaoDeDados],
  'acessos/revisoes': PERMISSOES_DA_REVISAO,
  'acessos/termo-de-responsabilidade': [autorizacao.termosPublicar],
  'acessos/governanca/divergencias': [
    autorizacao.perfisManter,
    autorizacao.perfisAprovarProtecaoDeDados,
    autorizacao.perfisConsultarVersoes,
  ],
} as const satisfies Record<string, readonly CodigoDePermissao[]>;

/** A janela de migração abre para quem mantém o perfil ou aprova uma das etapas dela. */
export const PERMISSOES_DA_JANELA_DE_MIGRACAO = PERMISSOES_DO_PERFIL;

/**
 * O detalhe da reclassificação abre para quem aprova uma das etapas dela e para quem só consulta as
 * versões; as filas de decisão seguem só com quem aprova.
 */
export const PERMISSOES_DA_RECLASSIFICACAO = [
  autorizacao.perfisAprovarFuncional,
  autorizacao.perfisAprovarProtecaoDeDados,
  autorizacao.perfisConsultarVersoes,
] as const satisfies readonly CodigoDePermissao[];

export type CaminhoDeTela = keyof typeof PERMISSOES_DAS_TELAS;

/** Entrada sem destino: leva à primeira tela que a pessoa pode abrir. */
export const entradaPelaPermissao: CanActivateFn = async () => {
  const permissoes = inject(PermissoesService);
  const auth = inject(AuthService);
  const router = inject(Router);
  await aguardarPermissoesComSessao(permissoes, auth);
  const caminhos = Object.keys(PERMISSOES_DAS_TELAS) as CaminhoDeTela[];
  const primeira = caminhos.find((caminho) =>
    permissoes.temAlguma(...PERMISSOES_DAS_TELAS[caminho]),
  );
  return router.createUrlTree([primeira ?? 'acesso-negado']);
};
