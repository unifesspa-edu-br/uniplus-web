import { expect, it } from 'vitest';
import { reaplicarInclusoes } from './reaplicacao-das-inclusoes';

const fase = {
  chave: 'inscricao',
  tipoFaseCodigo: 'INSCRICAO',
  tipoFaseNome: 'Inscrição',
  noMesmoMomentoDaAnterior: false,
};
const base = {
  formato: 'uniplus.selecao.configuracao' as const,
  versaoFormato: 1 as const,
  cronograma: { fases: [fase] },
  formularios: [{ codigo: 'formulario', titulo: 'Dados pessoais', faseChave: 'inscricao' }],
};

it('preserva a retirada de formulário ao carregar a versão atual', () => {
  const resultado = reaplicarInclusoes(base, base, { ...base, formularios: [] });
  expect(resultado.documento.formularios).toEqual([]);
  expect(resultado.conflitos).toEqual([]);
});

it('avisa quando a fase do formulário retirado saiu da versão atual', () => {
  const atual = { ...base, cronograma: { fases: [] } };
  const resultado = reaplicarInclusoes(base, atual, { ...base, formularios: [] });
  expect(resultado.conflitos).toEqual([
    { parte: 'formulario', chave: 'formulario', nome: 'Dados pessoais' },
  ]);
});

it('avisa quando a fase do formulário retirado foi concluída', () => {
  const resultado = reaplicarInclusoes(base, base, { ...base, formularios: [] }, () => false);
  expect(resultado.conflitos).toEqual([
    { parte: 'formulario', chave: 'formulario', nome: 'Dados pessoais' },
  ]);
});
