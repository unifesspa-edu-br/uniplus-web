import { expect, test } from '@playwright/test';
import { montarRespostas } from '../cliente/respostas-do-cenario';
import { descreverEnvio, recusaEsperada } from '../cliente/conferencia-de-recusa';
import type { FormularioApresentadoDto } from '../cliente/cliente-selecao-api';
import { carregarArquivoCenarios } from '../dados/carregar-cenarios';

const token = `x.${Buffer.from(JSON.stringify({ name: 'Pessoa Exemplo', cpf: '00000000000', email: 'exemplo@example.invalid' })).toString('base64url')}.x`;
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
const formulario: FormularioApresentadoDto[] = [
  {
    codigo: 'INSCRICAO',
    formulario: { coleta: { itens }, regras: { paginas: [{ codigo: 'DADOS', itens }] } },
  },
];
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
  const mensagem = extrairMensagem(resultado as never);
  expect(mensagem).toBe('Falha: HTTP 422.');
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
  registrarToken(`x.${Buffer.from(JSON.stringify(identidade)).toString('base64url')}.x`, true);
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
        annotations: [{ type: 'regressao-resumo', description: meta }],
      } as never,
      { status: 'passed' } as never,
    );
    const registros = (reporter as unknown as { registros: unknown[] }).registros;
    expect(JSON.stringify(registros)).not.toContain('SenhaRelatorio456');
  } finally {
    if (anterior === undefined) delete process.env['REGRESSAO_ADMIN_SENHA'];
    else process.env['REGRESSAO_ADMIN_SENHA'] = anterior;
  }
});
