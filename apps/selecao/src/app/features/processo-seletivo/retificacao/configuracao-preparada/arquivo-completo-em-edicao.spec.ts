import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { baseDaRetificacao } from '../retificacao.testing';

const fase = (chave: string, inicio: string) => ({
  chave,
  tipoFaseCodigo: chave.toUpperCase(),
  inicio,
  noMesmoMomentoDaAnterior: false,
});
const publicado: DocumentoDaConfiguracao = {
  ...baseDaRetificacao().documento,
  cronograma: {
    fases: [fase('primeira', '2027-01-01T03:00:00Z'), fase('retirada', '2027-02-01T03:00:00Z')],
  },
  etapas: [{ chave: 'etapa', faseChave: 'retirada' }],
  documentosExigidos: { exigencias: [{ chave: 'publicada', obrigatorio: true }] },
};
const arquivo: DocumentoDaConfiguracao = {
  formato: 'uniplus.selecao.configuracao',
  versaoFormato: 1,
  cronograma: {
    fases: [
      fase('primeira', '2027-01-05T03:00:00Z'),
      fase('incluida', '2027-03-01T00:00:00-03:00'),
    ],
  },
  etapas: [{ chave: 'etapa', faseChave: 'incluida' }],
  documentosExigidos: { exigencias: [{ chave: 'nova', obrigatorio: false }] },
};

describe('Arquivo completo em edição', () => {
  let edicao: RetificacaoEmEdicao;
  const base = { ...baseDaRetificacao(), documento: publicado };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [RetificacaoEmEdicao] });
    edicao = TestBed.inject(RetificacaoEmEdicao);
    edicao.abrir(base);
  });

  function incluirExigencia(): void {
    edicao.alterarExigencias((atuais) => ({
      ...atuais,
      novas: { ...atuais.novas, exigencias: [{ chave: 'da-tela', obrigatorio: true }] },
    }));
  }

  it('usa o documento do arquivo inteiro e mantém a versão de que a edição parte', () => {
    edicao.aplicar((documento) => ({ ...documento, etapas: [{ chave: 'da-tela' }] }));
    incluirExigencia();
    edicao.faseDasExigenciasNovas.set('primeira');
    const revisao = edicao.revisaoDaEdicao();

    edicao.usarArquivoCompleto(arquivo);

    expect(edicao.documento()).toBe(arquivo);
    expect(edicao.arquivoCompleto()).toBe(true);
    expect(edicao.base()).toBe(base);
    expect(edicao.faseDasExigenciasNovas()).toBe('');
    expect(edicao.revisaoDaEdicao()).toBe(revisao + 1);
  });

  it('descarta a data incompleta e não deixa falta das fases que entraram', () => {
    edicao.datas.formulario.controls['fase:primeira'].controls.inicio.setValue({
      texto: '',
      incompleta: true,
    });
    expect(edicao.faltasDasDatas()).toHaveLength(1);

    edicao.usarArquivoCompleto(arquivo);

    expect(edicao.faltasDasDatas()).toEqual([]);
    expect(edicao.entradasInvalidas.temAlguma()).toBe(false);
    expect(Object.keys(edicao.datas.formulario.controls)).toEqual([
      'fase:primeira',
      'fase:incluida',
      'etapa:etapa',
    ]);
  });

  it('ignora as edições da tela enquanto o arquivo está em uso', () => {
    edicao.usarArquivoCompleto(arquivo);

    edicao.aplicar((documento) => ({ ...documento, etapas: [] }));
    edicao.aplicarCarga({ ...arquivo, etapas: [{ chave: 'outra' }] });
    incluirExigencia();
    edicao.datas.formulario.controls['fase:primeira'].controls.inicio.setValue({
      texto: '2027-05-01T10:00',
      incompleta: false,
    });

    expect(edicao.documento()).toBe(arquivo);
    expect(edicao.alteracoesDasExigencias().novas.exigencias).toEqual([]);
  });

  it('troca o arquivo em uso por outro', () => {
    edicao.usarArquivoCompleto(arquivo);
    const corrigido = { ...arquivo, etapas: [] };
    edicao.usarArquivoCompleto(corrigido);
    expect(edicao.documento()).toBe(corrigido);
  });

  it('conta como alteração mesmo quando o arquivo é igual à versão publicada', () => {
    edicao.usarArquivoCompleto(structuredClone(publicado));
    expect(edicao.alterada()).toBe(true);
  });

  it('volta à versão publicada e à edição pela tela ao descartar', () => {
    edicao.usarArquivoCompleto(arquivo);
    edicao.descartar();
    expect(edicao.documento()).toEqual(publicado);
    expect(edicao.arquivoCompleto()).toBe(false);
    expect(edicao.alterada()).toBe(false);
    edicao.aplicar((documento) => ({ ...documento, etapas: [] }));
    expect(edicao.documento()?.etapas).toEqual([]);
  });

  it('retira o arquivo quando a versão publicada muda, sem juntar os dois', () => {
    edicao.usarArquivoCompleto(arquivo);
    const nova = { ...base, versao: 4, etag: '"v4"', documento: { ...publicado, versao: 4 } };
    expect(edicao.trocarBase(nova)).toEqual({
      datas: [],
      inclusoesEmConflito: [],
      arquivoDescartado: true,
    });
    expect(edicao.base()).toBe(nova);
    expect(edicao.documento()).toEqual(nova.documento);
    expect(edicao.arquivoCompleto()).toBe(false);
  });

  it('esquece o arquivo ao fechar e não o usa sem versão aberta', () => {
    edicao.usarArquivoCompleto(arquivo);
    edicao.fechar();
    expect(edicao.arquivoCompleto()).toBe(false);
    edicao.usarArquivoCompleto(arquivo);
    expect(edicao.arquivoCompleto()).toBe(false);
    expect(edicao.documento()).toBeNull();
  });
});
