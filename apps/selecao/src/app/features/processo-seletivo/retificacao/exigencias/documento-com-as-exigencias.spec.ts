import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoRegraDeComprovacao,
} from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import {
  ALTERACOES_DAS_EXIGENCIAS_VAZIAS as vazias,
  desfazerRetirada,
  desfazerRestauracao,
  restaurarExigencias,
  retirarExigencia,
  substituirNovasExigencias,
} from './alteracoes-das-exigencias';
import { documentoComAsExigencias } from './documento-com-as-exigencias';
import { mudancasDasExigencias } from './mudancas-das-exigencias';

const regra = (chave: string) =>
  ({ forma: 'DOCUMENTO', exigenciaChave: chave }) as DocumentoDaConfiguracaoRegraDeComprovacao;
const grupo = (itens: readonly DocumentoDaConfiguracaoRegraDeComprovacao[]) =>
  ({
    forma: 'QUANTIDADE_MINIMA_DE_ITENS',
    quantidadeMinima: 2,
    itens,
  }) as DocumentoDaConfiguracaoRegraDeComprovacao;
const exigencia = (chave: string) => ({
  chave,
  faseChave: 'fase',
  tipoDocumentoCodigo: 'TIPO',
  obrigatorio: true,
});
const documento = {
  formato: 'uniplus.selecao.configuracao',
  versaoFormato: 1,
  documentosExigidos: {
    exigencias: [exigencia('a'), exigencia('b')],
    regrasDeComprovacao: [grupo([regra('a'), regra('b')])],
  },
} as DocumentoDaConfiguracao;

describe('alterações das exigências no documento', () => {
  it('retira e desfaz, recuperando o mesmo objeto', () => {
    const retirada = retirarExigencia(vazias, 'a');
    expect(documentoComAsExigencias(documento, retirada).documentosExigidos?.exigencias).toEqual([
      exigencia('b'),
    ]);
    expect(documentoComAsExigencias(documento, desfazerRetirada(retirada, 'a'))).toBe(documento);
  });
  it('remove grupos aninhados esvaziados e preserva grupos já vazios', () => {
    const base = {
      ...documento,
      documentosExigidos: {
        exigencias: [exigencia('a')],
        regrasDeComprovacao: [grupo([grupo([regra('a')])]), grupo([])],
      },
    };
    expect(
      documentoComAsExigencias(base, retirarExigencia(vazias, 'a')).documentosExigidos
        ?.regrasDeComprovacao,
    ).toEqual([grupo([])]);
  });
  it('preserva quantidade mínima e referências não alteradas em grupo parcialmente esvaziado', () => {
    const resultado = documentoComAsExigencias(documento, retirarExigencia(vazias, 'a'));
    const original = documento.documentosExigidos?.regrasDeComprovacao?.[0];
    const alterada = resultado.documentosExigidos?.regrasDeComprovacao?.[0];
    expect(alterada?.quantidadeMinima).toBe(2);
    expect(alterada?.itens?.[0]).toBe(original?.itens?.[1]);
  });
  it('mantém seção ausente quando nada se aplica', () => {
    const base = { ...documento, documentosExigidos: undefined };
    expect(documentoComAsExigencias(base, retirarExigencia(vazias, 'ausente'))).toBe(base);
  });
  it('ignora restauração já presente e desfaz restauração', () => {
    const restauracao = { exigencias: [exigencia('a')], regras: [regra('a')] };
    const alteracoes = restaurarExigencias(vazias, restauracao);
    expect(documentoComAsExigencias(documento, alteracoes)).toBe(documento);
    expect(desfazerRestauracao(alteracoes, restauracao)).toEqual(vazias);
  });
  it('resume somente alterações aplicáveis à base', () => {
    const restauracao = { exigencias: [exigencia('c')], regras: [regra('c')] };
    const novas = { ...vazias.novas, exigencias: [exigencia('d')], regras: [regra('d')] };
    const alteracoes = substituirNovasExigencias(
      restaurarExigencias(retirarExigencia(retirarExigencia(vazias, 'a'), 'ausente'), restauracao),
      novas,
    );
    expect(mudancasDasExigencias(documento, alteracoes)).toEqual({
      incluidas: [{ chave: 'd', fase: 'fase', tipoDeDocumento: 'TIPO' }],
      retiradas: [{ chave: 'a', fase: 'fase', tipoDeDocumento: 'TIPO' }],
      restauradas: [{ chave: 'c', fase: 'fase', tipoDeDocumento: 'TIPO' }],
    });
    expect(
      documentoComAsExigencias(documento, alteracoes).documentosExigidos?.exigencias?.map(
        ({ chave }) => chave,
      ),
    ).toEqual(['b', 'c', 'd']);
  });
});
