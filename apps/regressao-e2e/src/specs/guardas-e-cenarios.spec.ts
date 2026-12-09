import { expect, test } from '@playwright/test';
import { prepararDocumento } from '../cliente/documento-configuracao';
import { lerSituacaoDocumento } from '../cliente/documento-publicacao';
import {
  argumentoResolucaoHosts,
  carregarConfiguracaoAmbiente,
  validarHostPermitido,
} from '../config/ambiente';
import { carregarArquivoCenarios } from '../dados/carregar-cenarios';
import { higienizarTextoRelatorio } from '../relatorio/mascarar-pii';

const HOSTS_HML = [
  'uniplus-hml',
  'uniplus-api-hml',
  'uniplus-oidc-hml',
  'uniplus-arquivos-hml',
  'geo-api-hml',
];

const CREDENCIAIS_VALIDAS: NodeJS.ProcessEnv = {
  REGRESSAO_ADMIN_USUARIO: 'admin.teste',
  REGRESSAO_ADMIN_SENHA: 'segredo-simulado-nao-real',
  REGRESSAO_CANDIDATO_USUARIO: 'candidato.teste',
  REGRESSAO_CANDIDATO_SENHA: 'segredo-simulado-nao-real',
};

test.describe('Guardas de segurança e integridade dos cenários', () => {
  test('recusa rodar quando REGRESSAO_AMBIENTE aponta para produção', () => {
    expect(() =>
      carregarConfiguracaoAmbiente({ ...CREDENCIAIS_VALIDAS, REGRESSAO_AMBIENTE: 'prd' }),
    ).toThrow(/produção não é permitida/i);
    expect(() =>
      carregarConfiguracaoAmbiente({ ...CREDENCIAIS_VALIDAS, REGRESSAO_AMBIENTE: 'producao' }),
    ).toThrow(/produção não é permitida/i);
  });

  test('recusa qualquer subdomínio de produção ou host fora da allowlist', () => {
    expect(() =>
      validarHostPermitido('REGRESSAO_API_URL', 'https://uniplus.unifesspa.edu.br/api', 'hml'),
    ).toThrow(/não é permitida/i);
    expect(() =>
      validarHostPermitido(
        'REGRESSAO_OIDC_ISSUER_URL',
        'https://uniplus-oidc.unifesspa.edu.br',
        'hml',
      ),
    ).toThrow(/não é permitida/i);
    expect(() =>
      validarHostPermitido('REGRESSAO_PORTAL_URL', 'https://uniplus-api.unifesspa.edu.br', 'hml'),
    ).toThrow(/não é permitida/i);
  });

  test('aceita somente os cinco hosts de homologação', () => {
    for (const host of HOSTS_HML) {
      expect(() =>
        validarHostPermitido('URL', `https://${host}.unifesspa.edu.br`, 'hml'),
      ).not.toThrow();
    }
    expect(() =>
      validarHostPermitido('URL', 'https://outro.uniplus-hml.unifesspa.edu.br', 'hml'),
    ).toThrow();
  });

  test('restringe a resolução aos hosts de cada ambiente', () => {
    const hml = argumentoResolucaoHosts('hml');
    expect(hml).toBe(
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE uniplus-api-hml.unifesspa.edu.br, EXCLUDE uniplus-hml.unifesspa.edu.br, EXCLUDE uniplus-oidc-hml.unifesspa.edu.br, EXCLUDE uniplus-arquivos-hml.unifesspa.edu.br, EXCLUDE geo-api-hml.unifesspa.edu.br, EXCLUDE 127.0.0.1',
    );
    expect(hml).not.toContain('EXCLUDE uniplus.unifesspa.edu.br');
    expect(argumentoResolucaoHosts('local')).toBe(
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1, EXCLUDE [::1]',
    );
    for (const host of ['localhost', '127.0.0.1', '[::1]']) {
      expect(() => validarHostPermitido('URL', `http://${host}:4202`, 'local')).not.toThrow();
    }
  });

  test('exige HTTPS para qualquer destino de homologação', () => {
    for (const host of HOSTS_HML) {
      expect(() =>
        validarHostPermitido('Destino', `http://${host}.unifesspa.edu.br`, 'hml'),
      ).toThrow(/HTTPS/);
    }
    expect(() => validarHostPermitido('Destino', 'http://localhost:4202', 'local')).not.toThrow();
    expect(() =>
      validarHostPermitido('Destino', 'https://geo-api-hml.unifesspa.edu.br', 'local'),
    ).toThrow();
  });

  test('prepara uma cópia com datas deslocadas e substituições exatas', () => {
    const original = {
      identificacao: { nome: 'Teste', identificadorLegivel: 'teste' },
      cronograma: { fases: [{ inicio: '2026-01-01T12:00:00Z', fim: '2026-01-02T12:00:00+00:00' }] },
      codigos: ['ANTIGO', 'ANTIGO_EXTRA'],
      data: '2026-01-01',
    };
    const copia = prepararDocumento(original, new Date('2026-05-01T12:00:00Z'), 'abc', {
      ANTIGO: 'NOVO',
    });
    expect(copia['cronograma']).toEqual({
      fases: [{ inicio: '2026-05-01T11:50:00.000Z', fim: '2026-05-02T11:50:00.000Z' }],
    });
    expect(copia['codigos']).toEqual(['NOVO', 'ANTIGO_EXTRA']);
    expect(copia['data']).toBe('2026-01-01');
    expect(copia['identificacao']).toEqual({
      nome: 'Teste [regressão abc]',
      identificadorLegivel: 'teste-regressao-abc',
    });
    expect(original.cronograma.fases[0].inicio).toBe('2026-01-01T12:00:00Z');
  });

  test('para antes de criar qualquer dado quando faltam credenciais', () => {
    expect(() => carregarConfiguracaoAmbiente({ REGRESSAO_AMBIENTE: 'hml' })).toThrow(
      /Faltam as credenciais das pessoas de teste/i,
    );
  });

  test('aceita ambiente local e hml com modo isolado ou PROCESSO_ID', () => {
    const local = carregarConfiguracaoAmbiente({
      ...CREDENCIAIS_VALIDAS,
      REGRESSAO_AMBIENTE: 'local',
    });
    expect(local.ambiente).toBe('local');
    expect(local.modo).toBe('isolado');

    const hmlExistente = carregarConfiguracaoAmbiente({
      ...CREDENCIAIS_VALIDAS,
      REGRESSAO_AMBIENTE: 'hml',
      PROCESSO_ID_PSR: '00000000-0000-0000-0000-000000000001',
    });
    expect(hmlExistente.ambiente).toBe('hml');
    expect(hmlExistente.modo).toBe('processo-existente');
  });

  test('arquivo de cenários cobre PSR 2027, Medicina 2027, cinco termos, CIN limpo e sem CPF real', () => {
    const arquivo = carregarArquivoCenarios();
    expect(arquivo.editais.PSR_2027.numeroOpcoesDeCurso).toBe(2);
    expect(arquivo.editais.PSR_2027.indicaCursoDaListaDeEspera).toBe(true);
    expect(arquivo.editais.MEDICINA_2027.numeroOpcoesDeCurso).toBe(1);
    expect(arquivo.editais.MEDICINA_2027.indicaCursoDaListaDeEspera).toBe(false);
    expect(arquivo.editais.PSR_2027.termosInscricao).toHaveLength(5);
    expect(arquivo.editais.PSR_2027.termosInscricao).not.toContain('CONSULTA_AO_BANCO_CENTRAL');

    for (const cenario of arquivo.cenarios) {
      expect(cenario.cpfMascarado).toBe('***.999.999-**');
    }

    const cenariosCin = arquivo.cenarios.filter((c) => c.categoria === 'CIN');
    expect(cenariosCin.length).toBeGreaterThan(0);
    for (const cenario of cenariosCin) {
      expect(Object.keys(cenario.respostas)).not.toContain('RG_NUMERO');
    }
  });

  test('mascara por inteiro JWT que contém nove dígitos consecutivos', () => {
    expect(higienizarTextoRelatorio('eyJabc123456789def.carga.assinatura')).toBe('***jwt***');
  });

  test('mascara CPF, tokens Bearer, JWTs soltos e senhas de textos de relatório', () => {
    expect(higienizarTextoRelatorio('CPF 123.456.789-01')).toBe('CPF ***.456.789-**');
    expect(higienizarTextoRelatorio('Header Bearer abc.def.ghi')).toBe('Header Bearer ***');
    expect(higienizarTextoRelatorio('Token eyJhbGciOi.eyJzdWIiOi.assinatura123')).toBe(
      'Token ***jwt***',
    );
    expect(higienizarTextoRelatorio('{"password":"segredo"}')).toBe('{"password":"***"}');
  });
});

test.describe('Situação do documento', () => {
  for (const situacao of ['EM_VERIFICACAO', 'CONFIRMADO', 'RECUSADO', 'REENVIO_NECESSARIO']) {
    test(`lê ${situacao} em texto e em objeto`, () => {
      expect(lerSituacaoDocumento(situacao)).toBe(situacao);
      expect(lerSituacaoDocumento({ codigo: situacao })).toBe(situacao);
    });
  }
});
