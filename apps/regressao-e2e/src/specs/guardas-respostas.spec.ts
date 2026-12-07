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
