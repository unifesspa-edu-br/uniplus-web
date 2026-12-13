import { expect, it } from 'vitest';
import { descreverInclusoes } from './conflitos-com-edicao';

const inclusoes = {
  fases: [
    {
      chave: 'fase',
      tipoFaseCodigo: 'TIPO',
      tipoFaseNome: '  ',
      noMesmoMomentoDaAnterior: false,
    },
  ],
  etapas: [{ chave: 'etapa', nome: '  ' }],
  formularios: [],
  exigencias: [],
  regras: [],
  motivos: [],
};

it('descreve inclusões sem nome como os demais conflitos', () => {
  expect(descreverInclusoes(inclusoes).map((parte) => parte.nome)).toEqual([
    'Fase sem nome informado',
    'Etapa sem nome informado',
  ]);
});
