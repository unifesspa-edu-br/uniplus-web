import { expect, it } from 'vitest';
import { reaplicarEdicoesDaConferencia } from './reaplicacao-da-conferencia';
import { reaplicarInclusoes } from './reaplicacao-das-inclusoes';
import { recuperarInclusao } from './recuperacao-de-inclusao';

const base = {
  formato: 'uniplus.selecao.configuracao' as const,
  versaoFormato: 1 as const,
  formularios: [{ codigo: 'FORM', titulo: 'Inscrição' }],
};
const etapa = { chave: 'nova', nome: 'Minha conferência' };
const editado = {
  ...base,
  etapas: [etapa],
  formularios: [{ ...base.formularios[0], etapaProdutoraChave: 'nova' }],
};
const nova = { ...base, etapas: [{ ...etapa, nome: 'Conferência publicada' }] };
const inclusao = { parte: 'etapa' as const, chave: 'nova', nome: etapa.nome };

it('mantém o vínculo do formulário em conflito quando a etapa nova concorre', () => {
  const inclusoes = reaplicarInclusoes(base, nova, editado);
  const conferencia = reaplicarEdicoesDaConferencia(base, nova, editado);
  expect(inclusoes.conflitos).toContainEqual(inclusao);
  expect(conferencia.conflitos).toContainEqual({
    parte: 'formulario',
    chave: 'FORM',
    nome: 'Inscrição',
  });
  expect(
    conferencia.aplicar(inclusoes.documento).formularios?.[0].etapaProdutoraChave,
  ).toBeUndefined();
});

it('recupera a etapa e o vínculo depois de liberar o lugar', () => {
  const recuperado = recuperarInclusao(base, editado, inclusao);
  expect(recuperado?.etapas).toEqual([etapa]);
  expect(recuperado?.formularios?.[0].etapaProdutoraChave).toBe('nova');
});
