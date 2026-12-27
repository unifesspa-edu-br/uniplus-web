import { PERMISSAO } from './catalogo';

const CONSULTAS_DE_DADO = [
  ['dadosPublicosConsultar', 'selecao:dados-publicos:consultar'],
  ['dadosInternosConsultar', 'selecao:dados-internos:consultar'],
  ['dadosPessoaisConsultar', 'selecao:dados-pessoais:consultar'],
  ['dadosSensiveisConsultar', 'selecao:dados-sensiveis:consultar'],
  ['dadosIdentificadoresConsultar', 'selecao:dados-identificadores:consultar'],
  ['dadosIdentificadoresRevelar', 'selecao:dados-identificadores:revelar'],
] as const;

describe('PERMISSAO.selecao', () => {
  it('declara uma permissão de consulta de arquivo para cada classificação', () => {
    expect([
      PERMISSAO.selecao.documentosPublicosConsultar,
      PERMISSAO.selecao.documentosInternosConsultar,
      PERMISSAO.selecao.documentosPessoaisConsultar,
      PERMISSAO.selecao.documentosIdentificadoresConsultar,
      PERMISSAO.selecao.documentosSensiveisConsultar,
    ]).toEqual([
      'selecao:documentos-publicos:consultar',
      'selecao:documentos-internos:consultar',
      'selecao:documentos-pessoais:consultar',
      'selecao:documentos-identificadores:consultar',
      'selecao:documentos-sensiveis:consultar',
    ]);
  });

  it('declara a consulta de dado por classe e, no identificador, a consulta mascarada e a revelação, sem a revelação de CPF antiga', () => {
    expect(CONSULTAS_DE_DADO.map(([chave]) => PERMISSAO.selecao[chave])).toEqual(
      CONSULTAS_DE_DADO.map(([, codigo]) => codigo),
    );
    expect(Object.values(PERMISSAO.selecao)).not.toContain('selecao:inscricoes:revelar-cpf');
  });

  it('declara a emissão do comprovante da inscrição pela unidade', () => {
    expect(PERMISSAO.selecao.inscricoesEmitirComprovante).toBe(
      'selecao:inscricoes:emitir-comprovante',
    );
  });
});

describe('PERMISSAO.selecao na manifestação de interesse', () => {
  it('separa quem define o prazo de quem consulta o prazo e as confirmações', () => {
    expect([
      PERMISSAO.selecao.manifestacoesDeInteresseDefinirPrazo,
      PERMISSAO.selecao.manifestacoesDeInteresseConsultar,
    ]).toEqual([
      'selecao:manifestacoes-de-interesse:definir-prazo',
      'selecao:manifestacoes-de-interesse:consultar',
    ]);
  });
});

describe('PERMISSAO.selecao nas bancas', () => {
  it('declara as permissões do julgamento de recursos', () => {
    expect([
      PERMISSAO.selecao.recursosJulgar,
      PERMISSAO.selecao.recursosPresidirJulgamento,
    ]).toEqual(['selecao:recursos:julgar', 'selecao:recursos:presidir-julgamento']);
  });

  it('declara a indicação da banca de cada pessoa pela unidade', () => {
    expect(PERMISSAO.selecao.bancasIndicar).toBe('selecao:bancas:indicar');
  });

  it('declara a consulta da composição das bancas e a designação dos integrantes', () => {
    expect([PERMISSAO.selecao.bancasConsultar, PERMISSAO.selecao.bancasDesignar]).toEqual([
      'selecao:bancas:consultar',
      'selecao:bancas:designar',
    ]);
  });
});

describe('PERMISSAO.selecao na avaliação biopsicossocial', () => {
  it('declara a consulta dos convocados', () => {
    expect(PERMISSAO.selecao.convocadosDaAvaliacaoBiopsicossocialConsultar).toBe(
      'selecao:convocados-da-avaliacao-biopsicossocial:consultar',
    );
  });
});

describe('PERMISSAO.autorizacao', () => {
  it('declara as permissões que aprovam a versão de um perfil em cada etapa', () => {
    expect([
      PERMISSAO.autorizacao.perfisAprovarFuncional,
      PERMISSAO.autorizacao.perfisAprovarProtecaoDeDados,
    ]).toEqual([
      'autorizacao:perfis:aprovar-funcional',
      'autorizacao:perfis:aprovar-protecao-de-dados',
    ]);
  });

  it('declara quem conduz, quem revê e quem só consulta a revisão periódica de acessos', () => {
    expect([
      PERMISSAO.autorizacao.revisoesConduzir,
      PERMISSAO.autorizacao.revisoesReverProtecaoDeDados,
      PERMISSAO.autorizacao.revisoesConsultar,
    ]).toEqual([
      'autorizacao:revisoes:conduzir',
      'autorizacao:revisoes:rever-protecao-de-dados',
      'autorizacao:revisoes:consultar',
    ]);
  });

  it('declara quem administra e quem só consulta as concessões', () => {
    expect([
      PERMISSAO.autorizacao.concessoesAdministrar,
      PERMISSAO.autorizacao.concessoesConsultar,
    ]).toEqual(['autorizacao:concessoes:administrar', 'autorizacao:concessoes:consultar']);
  });

  it('declara a publicação do termo de confidencialidade e responsabilidade', () => {
    expect(PERMISSAO.autorizacao.termosPublicar).toBe('autorizacao:termos:publicar');
  });

  it('declara a consulta dos pedidos e das versões de perfil, sem decisão', () => {
    expect([
      PERMISSAO.autorizacao.pedidosConsultar,
      PERMISSAO.autorizacao.perfisConsultarVersoes,
    ]).toEqual(['autorizacao:pedidos:consultar', 'autorizacao:perfis:consultar-versoes']);
  });

  it('declara quem solicita providência sobre uma concessão', () => {
    expect(PERMISSAO.autorizacao.providenciasSolicitar).toBe('autorizacao:providencias:solicitar');
  });
});

describe('PERMISSAO.configuracao — proteção do catálogo', () => {
  it('declara quem aprova, quem consulta e quem se manifesta', () => {
    expect([
      PERMISSAO.configuracao.protecaoDoCatalogoAprovar,
      PERMISSAO.configuracao.protecaoDoCatalogoConsultar,
      PERMISSAO.configuracao.protecaoDoCatalogoManifestar,
    ]).toEqual([
      'configuracao:protecao-do-catalogo:aprovar',
      'configuracao:protecao-do-catalogo:consultar',
      'configuracao:protecao-do-catalogo:manifestar',
    ]);
  });
});

it('declara a permissão de manter modelos de documento', () => {
  expect(PERMISSAO.configuracao.modelosDocumentoManter).toBe(
    'configuracao:modelos-documento:manter',
  );
});

describe('PERMISSAO.ingresso', () => {
  it('declara a consulta e a publicação das chamadas e a consulta das convocações', () => {
    const { chamadasConsultar, chamadasPublicar, convocacoesConsultar } = PERMISSAO.ingresso;

    expect([chamadasConsultar, chamadasPublicar, convocacoesConsultar]).toEqual([
      'ingresso:chamadas:consultar',
      'ingresso:chamadas:publicar',
      'ingresso:convocacoes:consultar',
    ]);
  });
});

describe('PERMISSAO.ingresso nos dados dos convocados', () => {
  it('declara a consulta dos dados identificadores e dos sensíveis', () => {
    const { dadosIdentificadoresConsultar, dadosSensiveisConsultar } = PERMISSAO.ingresso;

    expect([dadosIdentificadoresConsultar, dadosSensiveisConsultar]).toEqual([
      'ingresso:dados-identificadores:consultar',
      'ingresso:dados-sensiveis:consultar',
    ]);
  });
});
