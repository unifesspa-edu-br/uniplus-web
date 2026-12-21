import { describe, expect, it } from 'vitest';
import { analisar } from './analise-do-lint.testing';

const REGRA = 'prazos-da-api-real/prazo-nomeado';
const MENSAGEM =
  'Prazo de espera com número solto: dê nome ao prazo e use a constante de @uniplus/shared-e2e ou do apoio do projeto.';
const PROJETOS = ['selecao', 'configuracao', 'portal', 'ingresso'];

describe.each(PROJETOS)('prazos de espera em %s', (projeto) => {
  const pasta = `apps/${projeto}-e2e`;
  const recusados = [
    ['timeout com chave string e separador numérico', "verificar({ 'timeout': 5_000 });"],
    ['timeout literal', 'verificar({ timeout: 1000 });'],
    ['timeout com expressão binária', 'verificar({ timeout: 2 * 1000 });'],
    ['intervals literal', 'verificar({ intervals: [1000] });'],
    ['timeout com chave string', 'verificar({ "timeout": 1000 });'],
    ['timeout binário com chave string', 'verificar({ "timeout": 2 * 1000 });'],
    ['intervals com chave string', 'verificar({ "intervals": [1000] });'],
  ];

  it.each(recusados)('recusa %s', async (_caso, codigo) => {
    const resultado = await analisar(pasta, 'src/specs/prova.backend.spec.ts', codigo);
    expect(resultado.analiseSemFalha).toBe(true);
    expect(resultado.mensagens.filter((mensagem) => mensagem.ruleId === REGRA)).toEqual([
      expect.objectContaining({ message: MENSAGEM }),
    ]);
  });

  const aceitos = [
    ['chave computada', 'src/specs/prova.backend.spec.ts', 'verificar({ [timeout]: 1 });'],
    [
      'constantes',
      'src/specs/prova.backend.spec.ts',
      'verificar({ timeout: PRAZO, intervals: [INTERVALO] });',
    ],
    [
      'constantes com chaves string',
      'src/specs/prova.backend.spec.ts',
      'verificar({ "timeout": PRAZO, "intervals": [INTERVALO] });',
    ],
    ['test.setTimeout', 'src/specs/prova.backend.spec.ts', 'test.setTimeout(1000);'],
    ['page.setDefaultTimeout', 'src/specs/prova.backend.spec.ts', 'page.setDefaultTimeout(1000);'],
    ['apoio', 'src/support/x.ts', 'verificar({ timeout: 1000, intervals: [1000] });'],
    [
      'arquivo sem backend',
      'src/specs/prova.spec.ts',
      'verificar({ timeout: 1000, intervals: [1000] });',
    ],
  ];

  it.each(aceitos)('aceita %s', async (_caso, arquivo, codigo) => {
    const resultado = await analisar(pasta, arquivo, codigo);
    expect(resultado.analiseSemFalha).toBe(true);
    expect(resultado.regras).not.toContain(REGRA);
  });
});
