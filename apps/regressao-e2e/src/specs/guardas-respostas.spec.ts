import { ANOTACAO_RESUMO } from '../relatorio/resumo-cenario';
import { expect, test } from '@playwright/test';
import { montarRespostas } from '../cliente/respostas-do-cenario';
import { descreverEnvio, recusaEsperada } from '../cliente/conferencia-de-recusa';
import type { FormularioApresentadoDto } from '../cliente/cliente-selecao-api';
import { carregarArquivoCenarios } from '../dados/carregar-cenarios';

function tokenFalso(identidade: object): string {
  return `x.${Buffer.from(JSON.stringify(identidade)).toString('base64url')}.x`;
}

function conferirCodigosPreservados(higienizar: (valor: string) => string): void {
  for (const codigo of ['CIENCIA_DAS_CONDICOES_DO_FADA', 'de da do das dos e'])
    expect(higienizar(codigo)).toBe(codigo);
}

const token = tokenFalso({
  name: 'Pessoa Exemplo',
  cpf: '00000000000',
  email: 'exemplo@example.invalid',
});
const regra = { obrigatoriedade: { tipo: 'SEMPRE' } };
const itens = [
  { dadoCodigo: 'NOME', regras: regra },
  { dadoCodigo: 'DATA_NASCIMENTO', regras: regra },
  { dadoCodigo: 'DESEJA_NOME_SOCIAL', regras: regra },
  {
    dadoCodigo: 'NOME_SOCIAL',
    regras: {
      ...regra,
      exibicao: [[{ dado: 'DESEJA_NOME_SOCIAL', operador: 'IGUAL', valor: true }]],
    },
  },
  { dadoCodigo: 'COR_RACA', regras: regra },
];
const formulario = [
  {
    codigo: 'INSCRICAO',
    formulario: { coleta: { itens }, regras: { paginas: [{ codigo: 'DADOS', itens }] } },
  },
] as unknown as FormularioApresentadoDto[];
const cenario = {
  ...carregarArquivoCenarios().cenarios[0],
  id: 'TESTE',
  respostas: { COR_RACA: 'PARDA', NOME_SOCIAL: 'Nome Exemplo' },
  dataNascimento: '2000-01-01',
};

test('monta respostas da base e do cenário somente quando exibidas', () => {
  const respostas = montarRespostas(cenario, formulario, token);
  expect(respostas['DESEJA_NOME_SOCIAL']).toBe(false);
  expect(respostas['COR_RACA']).toBe('PARDA');
  expect(respostas).not.toHaveProperty('NOME_SOCIAL');
  expect(respostas).not.toHaveProperty('NACIONALIDADE');
  expect(respostas['NOME']).toBe('Pessoa Exemplo');
});

test('identifica dado do cenário ausente no formulário', () => {
  expect(() =>
    montarRespostas({ ...cenario, respostas: { INEXISTENTE: true } }, formulario, token),
  ).toThrow(/INEXISTENTE/);
});

test('aceita somente a recusa esperada', () => {
  const expectativa = { aceita: false, statusHttp: 422, campoErroEsperado: 'CAMPO' };
  const erro = { field: 'INSCRICAO:CAMPO', code: 'erro.obrigatorio' };
  expect(recusaEsperada({ status: 422, problema: { errors: [erro] } }, expectativa)).toBe(true);
  const envio = {
    status: 422,
    problema: { errors: [erro, { field: 'OUTRO', code: 'erro.outro' }] },
  };
  expect(recusaEsperada(envio, expectativa)).toBe(false);
  expect(descreverEnvio(envio)).toContain('campo OUTRO, código erro.outro');
});

test('omite texto livre e identificadores inválidos nas respostas de erro', async () => {
  const { conferirResposta } = await import('../cliente/respostas-publicacao');
  const dados = {
    code: 'erro.validacao',
    message: 'Pessoa Exemplo exemplo@email.invalid segredo',
    detail: 'Pessoa Exemplo',
    diagnosticos: [
      { code: 'erro.campo', field: 'formulario[0].nome', message: 'exemplo@email.invalid segredo' },
      { code: 'Pessoa Exemplo', field: 'exemplo@email.invalid' },
    ],
  };
  const resposta = { json: async () => dados, ok: () => false, status: () => 422 };
  const falha = await conferirResposta(resposta as never, 'Falha').catch(
    (erro: Error) => erro.message,
  );
  expect(falha).toContain('erro.campo');
  expect(falha).toContain('formulario[0].nome');
  expect(falha).toContain('(omitido)');
  for (const segredo of ['Pessoa Exemplo', 'exemplo@email.invalid', 'segredo']) {
    expect(falha).not.toContain(segredo);
  }
});

test('recusa host externo e permite requisição autorizada sem acesso à rede', async () => {
  const { protegerRequisicao } = await import('../config/requisicoes-seguras');
  const acoes: string[] = [];
  const rota = {
    request: () => ({ url: () => 'https://uniplus.unifesspa.edu.br' }),
    abort: async () => {
      acoes.push('bloqueada');
    },
    continue: async () => {
      acoes.push('continuada');
    },
  };
  await protegerRequisicao(rota as never, 'hml');
  await protegerRequisicao(
    {
      ...rota,
      request: () => ({ url: () => 'https://uniplus-hml.unifesspa.edu.br' }),
    } as never,
    'hml',
  );
  expect(acoes).toEqual(['bloqueada', 'continuada']);
});

test('relatório não reproduz mensagens refletidas pelo servidor', async () => {
  const { extrairMensagem } = await import('../relatorio/reporter-regressao');
  const resultado = {
    status: 'failed',
    error: { message: 'HTTP 422 Pessoa Exemplo exemplo@email.invalid segredo' },
  };
  const mensagem = extrairMensagem({ annotations: [] } as never, resultado as never);
  expect(mensagem).toBe('Caso reprovado.');
});

test('relatório identifica uma recusa de destino mesmo quando o caso passa', async () => {
  const { extrairMensagem, ANOTACAO_DESTINO_RECUSADO } = await import(
    '../relatorio/reporter-regressao'
  );
  const mensagem = extrairMensagem(
    { annotations: [{ type: ANOTACAO_DESTINO_RECUSADO }] } as never,
    { status: 'passed' } as never,
  );
  expect(mensagem).toBe('Destino não autorizado recusado.');
});

for (const [codigo, motivo] of [
  ['INVALIDO', 'Código de oferta desconhecido'],
  ['MED_BACH_IESB', 'não encontrada'],
  ['segredo-de-teste', '***'],
]) {
  test(`relata erro seguro de oferta ${codigo}`, async () => {
    const { resolverOferta } = await import('../cliente/ofertas-do-cenario');
    const { extrairMensagem } = await import('../relatorio/reporter-regressao');
    const { registrarValorSensivel } = await import('../relatorio/mascarar-pii');
    registrarValorSensivel('segredo-de-teste');
    const { executarComMotivoSeguro } = await import('../relatorio/erro-mensagem-segura');
    const annotations: { type: string; description: string }[] = [];
    await expect(
      executarComMotivoSeguro({ annotations } as never, async () => {
        resolverOferta(codigo, []);
      }),
    ).rejects.toThrow();
    const mensagem = extrairMensagem({ annotations } as never, { status: 'failed' } as never);
    expect(mensagem).toContain(motivo);
  });
}

test('erro comum com nome de erro seguro não revela texto livre', async () => {
  const { executarComMotivoSeguro } = await import('../relatorio/erro-mensagem-segura');
  const { extrairMensagem } = await import('../relatorio/reporter-regressao');
  const annotations: { type: string; description: string }[] = [];
  const erro = new Error('ErroMensagemSegura: dados privados');
  await expect(
    executarComMotivoSeguro({ annotations } as never, async () => {
      throw erro;
    }),
  ).rejects.toBe(erro);
  const resultado = { status: 'failed', error: { message: erro.message } };
  expect(extrairMensagem({ annotations } as never, resultado as never)).toBe('Caso reprovado.');
});

test('oculta dados conhecidos em códigos e campos devolvidos pelo servidor', async () => {
  const { registrarToken } = await import('../relatorio/mascarar-pii');
  const { conferirResposta } = await import('../cliente/respostas-publicacao');
  process.env['REGRESSAO_CANDIDATO_SENHA'] = 'SenhaAlfanumerica123';
  registrarToken(token, true);
  const segredos = [token, 'SenhaAlfanumerica123', 'Pessoa', 'exemplo@example.invalid'];
  try {
    for (const segredo of segredos) {
      const resposta = {
        json: async () => ({ code: segredo, errors: [{ field: segredo }] }),
        ok: () => false,
        status: () => 422,
      };
      const falha = await conferirResposta(resposta as never, 'Falha').catch(
        (erro: Error) => erro.message,
      );
      expect(String(falha).toLowerCase()).not.toContain(segredo.toLowerCase());
      expect(
        descreverEnvio({
          status: 422,
          problema: { code: segredo, errors: [{ code: segredo, field: segredo }] },
        }).toLowerCase(),
      ).not.toContain(segredo.toLowerCase());
    }
  } finally {
    delete process.env['REGRESSAO_CANDIDATO_SENHA'];
  }
});

test('preserva códigos com parte curta de nome e mascara identidade e credenciais', async () => {
  const { registrarToken, higienizarTextoRelatorio } = await import('../relatorio/mascarar-pii');
  const identidade = { name: 'Ana De Souza', cpf: '123.456.789-01', email: 'ana@exemplo.invalid' };
  registrarToken(tokenFalso(identidade), true);
  conferirCodigosPreservados(higienizarTextoRelatorio);
  expect(higienizarTextoRelatorio('Ana_de_Souza')).toBe('Ana_de_Souza');
  expect(higienizarTextoRelatorio('MOD_DE TERMO_DE')).toBe('MOD_DE TERMO_DE');
  for (const valor of [
    'ANA',
    'souza',
    identidade.name,
    identidade.email,
    identidade.cpf,
    '12345678901',
  ]) {
    expect(higienizarTextoRelatorio(valor)).not.toContain(valor);
  }
});

test('higieniza códigos recebidos antes de registrar a anotação', async () => {
  const { registrarResumo } = await import('../cliente/execucao-cenario');
  const { registrarToken } = await import('../relatorio/mascarar-pii');
  registrarToken(token, true);
  const annotations: { type: string; description: string }[] = [];
  const avaliacao = { modalidades: { itens: [{ codigo: 'Pessoa' }, { codigo: 'AC' }] } };
  const executado = {
    envio: { status: 200 },
    avaliacao,
    fadaGravado: null,
    comprovante: null,
    termosAceitosGravados: [token],
  };
  registrarResumo({ annotations } as never, executado as never);
  expect(annotations[0].description).not.toContain('Pessoa');
  expect(annotations[0].description).not.toContain(token);
  expect(JSON.parse(annotations[0].description).modalidadesGravadas).toContain('AC');
});

function restaurarSenhaAdmin(anterior: string | undefined): void {
  if (anterior === undefined) delete process.env['REGRESSAO_ADMIN_SENHA'];
  else process.env['REGRESSAO_ADMIN_SENHA'] = anterior;
}

test('o relator higieniza metadados usando credenciais do ambiente', async () => {
  const { ReporterRegressao } = await import('../relatorio/reporter-regressao');
  const reporter = new ReporterRegressao();
  const anterior = process.env['REGRESSAO_ADMIN_SENHA'];
  process.env['REGRESSAO_ADMIN_SENHA'] = 'SenhaRelatorio456';
  try {
    const meta = JSON.stringify({
      modalidadesGravadas: ['SenhaRelatorio456'],
      termosAceitos: ['SenhaRelatorio456'],
    });
    reporter.onTestEnd(
      {
        id: 'id',
        title: 'caso',
        annotations: [{ type: ANOTACAO_RESUMO, description: meta }],
      } as never,
      { status: 'passed' } as never,
    );
    const registros = (reporter as unknown as { registros: unknown[] }).registros;
    expect(JSON.stringify(registros)).not.toContain('SenhaRelatorio456');
  } finally {
    restaurarSenhaAdmin(anterior);
  }
});

test('usa a data de referência do formulário para a faixa etária', () => {
  const comIdade = {
    codigo: 'INSCRICAO',
    formulario: {
      coleta: { itens: [...itens, { dadoCodigo: 'NOME_SOCIAL' }] },
      pressupostos: { datasDeReferenciaDosDados: [{ dado: 'FAIXA_ETARIA', data: '2017-12-31' }] },
      regras: {
        paginas: [
          {
            codigo: 'DADOS',
            itens: [
              ...itens.filter((item) => item.dadoCodigo !== 'NOME_SOCIAL'),
              {
                dadoCodigo: 'NOME_SOCIAL',
                regras: {
                  ...regra,
                  exibicao: [[{ dado: 'FAIXA_ETARIA', operador: 'MAIOR_IGUAL', valor: 18 }]],
                },
              },
            ],
          },
        ],
      },
    },
  } as unknown as FormularioApresentadoDto;
  expect(montarRespostas(cenario, [comIdade], token)).not.toHaveProperty('NOME_SOCIAL');
  const formularioAdulto = structuredClone(comIdade);
  const datas = formularioAdulto.formulario?.pressupostos?.datasDeReferenciaDosDados as {
    dado: string;
    data: string;
  }[];
  datas[0].data = '2018-01-01';
  expect(montarRespostas(cenario, [formularioAdulto], token)).toHaveProperty('NOME_SOCIAL');
});

test('encontra a oferta pelo curso, grau e unidade e recusa falta ou ambiguidade', async () => {
  const { resolverOferta } = await import('../cliente/ofertas-do-cenario');
  const fisica = {
    ofertaCursoOrigemId: 'fisica',
    nome: 'Física',
    cursoNome: 'Física',
    cursoGrau: 'Licenciatura',
    unidadeOfertanteNome: 'Instituto de Ciências Exatas',
    cidadeDoLocalDeOferta: '',
    regimeDeTurno: '',
    turnos: [],
  };
  const matematica = { ...fisica, ofertaCursoOrigemId: 'matematica', cursoNome: 'Matemática' };
  const errado = { ...fisica, ofertaCursoOrigemId: 'errada', cursoGrau: 'Bacharelado' };
  expect(resolverOferta('FISICA_LIC_ICE', [matematica, errado, fisica])).toBe('fisica');
  expect(resolverOferta('MATEMATICA_LIC_ICE', [fisica, matematica])).toBe('matematica');
  expect(() => resolverOferta('FISICA_LIC_ICE', [errado])).toThrow(/não encontrada/);
  expect(() => resolverOferta('FISICA_LIC_ICE', [fisica, fisica])).toThrow(/ambígua/);
});

test('aceita os termos exibidos pelas regras e modalidades avaliadas', async () => {
  const { montarAceitesDosFormularios } = await import('../cliente/execucao-cenario');
  const termo = { codigo: 'CONDICIONAL', codigoNasRegras: 'INSCRICAO:CONDICIONAL', versaoId: '1' };
  const form = [
    {
      codigo: 'INSCRICAO',
      formulario: {
        coleta: { itens: [] },
        termos: [termo],
        regras: {
          paginas: [],
          termos: [
            {
              codigo: termo.codigoNasRegras,
              regras: {
                obrigatoriedade: { tipo: 'SEMPRE' },
                exibicao: [[{ dado: 'MODALIDADE', operador: 'ALGUM_DE', valor: ['LB_EP'] }]],
              },
            },
          ],
        },
      },
    },
  ] as unknown as FormularioApresentadoDto[];
  const avaliar = (codigo: string) =>
    montarAceitesDosFormularios(
      cenario,
      form,
      { modalidades: { derivada: true, itens: [{ codigo, nome: codigo, ordem: 1 }] } } as never,
      {},
    );
  expect(avaliar('AC')).toHaveLength(0);
  expect(avaliar('LB_EP')).toMatchObject([{ codigo: 'CONDICIONAL' }]);
});

test('preserva partículas de nome e palavras com sublinhado', async () => {
  const { registrarToken, higienizarTextoRelatorio } = await import('../relatorio/mascarar-pii');
  const identidade = {
    name: 'Ana da Silva dos Santos de Souza do Vale das Flores',
    cpf: '12345678901',
    email: 'teste@exemplo.invalid',
  };
  registrarToken(tokenFalso(identidade), true);
  expect(higienizarTextoRelatorio('SILVA_dos_SANTOS')).toBe('SILVA_dos_SANTOS');
  conferirCodigosPreservados(higienizarTextoRelatorio);
});
