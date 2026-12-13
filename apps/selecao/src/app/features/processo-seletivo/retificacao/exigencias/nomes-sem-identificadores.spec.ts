import { expect, it } from 'vitest';
import { nomeDaExigencia, nomeDaFase } from './nome-da-exigencia';

const fase = {
  chave: 'chave_interna',
  tipoFaseCodigo: 'CODIGO_FASE',
  noMesmoMomentoDaAnterior: false,
};
const exigencia = {
  chave: 'documento',
  faseChave: 'chave_interna',
  tipoDocumentoCodigo: 'CODIGO_DOCUMENTO',
  obrigatorio: true,
};

it('usa nome legível quando o documento não tem nome', () => {
  expect(nomeDaExigencia(exigencia, [], { fases: [fase], exigencias: [exigencia] }).documento).toBe(
    'Documento sem nome informado',
  );
});

it('usa nome legível quando o tipo da fase não tem nome', () => {
  expect(nomeDaFase(fase)).toBe('Tipo de fase sem nome informado');
});

it('usa nome legível quando a fase não é encontrada', () => {
  expect(nomeDaExigencia(exigencia, [], { fases: [], exigencias: [exigencia] }).fase).toBe(
    'Fase sem nome informado',
  );
});
