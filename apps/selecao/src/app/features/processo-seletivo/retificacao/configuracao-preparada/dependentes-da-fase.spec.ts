import { expect, it } from 'vitest';
import { reaplicarInclusoes } from './reaplicacao-das-inclusoes';

const base = { formato: 'uniplus.selecao.configuracao', versaoFormato: 1 } as const;
const fase = {
  chave: 'fase',
  tipoFaseNome: 'Inscrição',
  tipoFaseCodigo: 'INSCRICAO',
  noMesmoMomentoDaAnterior: false,
};
const nova = { ...base, cronograma: { fases: [fase] } };
const editado = {
  ...nova,
  etapas: [
    {
      chave: 'etapa',
      nome: 'Avaliação',
      faseChave: 'fase',
      bancas: [{ chave: 'banca', tipoBancaCodigo: 'TIPO', tipoBancaNome: 'Documental' }],
    },
  ],
  formularios: [{ codigo: 'formulario', titulo: 'Inscrição', etapaChave: 'etapa' }],
};
it('descarta a etapa vinculada à fase que entrou em conflito', () => {
  const resultado = reaplicarInclusoes(base, nova, editado);
  expect(resultado.documento.etapas ?? []).toEqual([]);
  expect(resultado.documento.formularios ?? []).toEqual([]);
  expect(resultado.conflitos.map((item) => item.nome)).toEqual([
    'Inscrição',
    'Avaliação — banca Documental',
    'Inscrição',
  ]);
});
