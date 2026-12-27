/**
 * Códigos de permissão que a interface consulta, no formato `{módulo}:{resource}:{ação}` do
 * catálogo da API. Cada tela declara aqui o que exige; a decisão de acesso segue sendo da API.
 */
export const PERMISSAO = {
  autorizacao: {
    concessoesAdministrar: 'autorizacao:concessoes:administrar',
    concessoesConsultar: 'autorizacao:concessoes:consultar',
    pedidosAprovarFuncional: 'autorizacao:pedidos:aprovar-funcional',
    pedidosAprovarProtecaoDeDados: 'autorizacao:pedidos:aprovar-protecao-de-dados',
    pedidosConsultar: 'autorizacao:pedidos:consultar',
    perfisAprovarFuncional: 'autorizacao:perfis:aprovar-funcional',
    perfisAprovarProtecaoDeDados: 'autorizacao:perfis:aprovar-protecao-de-dados',
    perfisConsultarVersoes: 'autorizacao:perfis:consultar-versoes',
    perfisManter: 'autorizacao:perfis:manter',
    permissoesConsultarCatalogo: 'autorizacao:permissoes:consultar-catalogo',
    providenciasSolicitar: 'autorizacao:providencias:solicitar',
    revisoesConduzir: 'autorizacao:revisoes:conduzir',
    revisoesConsultar: 'autorizacao:revisoes:consultar',
    revisoesReverProtecaoDeDados: 'autorizacao:revisoes:rever-protecao-de-dados',
    termosPublicar: 'autorizacao:termos:publicar',
  },
  configuracao: {
    assinantesManter: 'configuracao:assinantes:manter',
    baseLegalDoFadaManter: 'configuracao:base-legal-do-fada:manter',
    calendariosDiasUteisManter: 'configuracao:calendarios-dias-uteis:manter',
    campiManter: 'configuracao:campi:manter',
    condicoesAtendimentoManter: 'configuracao:condicoes-atendimento:manter',
    cursosManter: 'configuracao:cursos:manter',
    dadosCandidatoConsultar: 'configuracao:dados-candidato:consultar',
    dadosCandidatoManter: 'configuracao:dados-candidato:manter',
    listasDeConferenciaConsultar: 'configuracao:listas-de-conferencia:consultar',
    listasDeConferenciaConsultarNaUnidade:
      'configuracao:listas-de-conferencia:consultar-na-unidade',
    listasDeConferenciaManter: 'configuracao:listas-de-conferencia:manter',
    locaisOfertaManter: 'configuracao:locais-oferta:manter',
    modalidadesManter: 'configuracao:modalidades:manter',
    modelosDocumentoManter: 'configuracao:modelos-documento:manter',
    modelosFormularioConsultar: 'configuracao:modelos-formulario:consultar',
    modelosFormularioManter: 'configuracao:modelos-formulario:manter',
    ofertasCursoManter: 'configuracao:ofertas-curso:manter',
    pesosAreaEnemManter: 'configuracao:pesos-area-enem:manter',
    precedenciasFaseManter: 'configuracao:precedencias-fase:manter',
    protecaoDoCatalogoAprovar: 'configuracao:protecao-do-catalogo:aprovar',
    protecaoDoCatalogoConsultar: 'configuracao:protecao-do-catalogo:consultar',
    protecaoDoCatalogoManifestar: 'configuracao:protecao-do-catalogo:manifestar',
    recursosAcessibilidadeManter: 'configuracao:recursos-acessibilidade:manter',
    referenciasReservaDemograficaManter: 'configuracao:referencias-reserva-demografica:manter',
    termosConsentimentoManter: 'configuracao:termos-consentimento:manter',
    tiposBancaManter: 'configuracao:tipos-banca:manter',
    tiposDeFaseManter: 'configuracao:tipos-de-fase:manter',
    tiposDeficienciaManter: 'configuracao:tipos-deficiencia:manter',
    tiposDocumentoManter: 'configuracao:tipos-documento:manter',
    tiposEtapaManter: 'configuracao:tipos-etapa:manter',
    tiposProcessoConsultar: 'configuracao:tipos-processo:consultar',
    tiposProcessoManter: 'configuracao:tipos-processo:manter',
  },
  ingresso: {
    chamadasConsultar: 'ingresso:chamadas:consultar',
    chamadasPublicar: 'ingresso:chamadas:publicar',
    convocacoesConsultar: 'ingresso:convocacoes:consultar',
    dadosIdentificadoresConsultar: 'ingresso:dados-identificadores:consultar',
    dadosSensiveisConsultar: 'ingresso:dados-sensiveis:consultar',
  },
  organizacao: {
    instituicaoManter: 'organizacao:instituicao:manter',
    unidadesManter: 'organizacao:unidades:manter',
  },
  publicacoes: {
    tiposAtoManter: 'publicacoes:tipos-ato:manter',
  },
  selecao: {
    bancasConsultar: 'selecao:bancas:consultar',
    bancasDesignar: 'selecao:bancas:designar',
    bancasIndicar: 'selecao:bancas:indicar',
    classificacaoCalcular: 'selecao:classificacao:calcular',
    classificacaoConsultar: 'selecao:classificacao:consultar',
    convocadosDaAvaliacaoBiopsicossocialConsultar:
      'selecao:convocados-da-avaliacao-biopsicossocial:consultar',
    dadosIdentificadoresConsultar: 'selecao:dados-identificadores:consultar',
    dadosIdentificadoresRevelar: 'selecao:dados-identificadores:revelar',
    dadosInternosConsultar: 'selecao:dados-internos:consultar',
    dadosPessoaisConsultar: 'selecao:dados-pessoais:consultar',
    dadosPublicosConsultar: 'selecao:dados-publicos:consultar',
    dadosSensiveisConsultar: 'selecao:dados-sensiveis:consultar',
    documentosIdentificadoresConsultar: 'selecao:documentos-identificadores:consultar',
    documentosInternosConsultar: 'selecao:documentos-internos:consultar',
    documentosPessoaisConsultar: 'selecao:documentos-pessoais:consultar',
    documentosPublicosConsultar: 'selecao:documentos-publicos:consultar',
    documentosSensiveisConsultar: 'selecao:documentos-sensiveis:consultar',
    documentosDaFasePublicar: 'selecao:documentos-da-fase:publicar',
    enviosInepGerar: 'selecao:envios-inep:gerar',
    inscricoesConsultar: 'selecao:inscricoes:consultar',
    inscricoesEmitirComprovante: 'selecao:inscricoes:emitir-comprovante',
    leiautesInepConsultar: 'selecao:leiautes-inep:consultar',
    manifestacoesDeInteresseConsultar: 'selecao:manifestacoes-de-interesse:consultar',
    manifestacoesDeInteresseDefinirPrazo: 'selecao:manifestacoes-de-interesse:definir-prazo',
    motivosDeDecisaoManter: 'selecao:motivos-de-decisao:manter',
    notasEnemImportar: 'selecao:notas-enem:importar',
    obrigatoriedadesLegaisManter: 'selecao:obrigatoriedades-legais:manter',
    processosAcompanhar: 'selecao:processos:acompanhar',
    processosConfigurar: 'selecao:processos:configurar',
    processosPublicar: 'selecao:processos:publicar',
    regrasCatalogoConsultar: 'selecao:regras-catalogo:consultar',
  },
} as const;

type Valores<T> = T extends string ? T : { [K in keyof T]: Valores<T[K]> }[keyof T];

/** União dos códigos declarados em {@link PERMISSAO}. */
export type CodigoDePermissao = Valores<typeof PERMISSAO>;

/** Módulos que têm permissão declarada em {@link PERMISSAO}. */
export type ModuloDePermissao = keyof typeof PERMISSAO;
