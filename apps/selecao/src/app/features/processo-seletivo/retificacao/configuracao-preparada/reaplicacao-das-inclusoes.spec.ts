import { describe, expect, it } from 'vitest';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { incorporarPartes } from './partes-incorporadas';
import { conflitosComEdicao } from './conflitos-com-edicao';
import { reaplicarInclusoes } from './reaplicacao-das-inclusoes';

const base: DocumentoDaConfiguracao = { formato: 'uniplus.selecao.configuracao', versaoFormato: 1 };
const fase = {
  chave: 'nova',
  tipoFaseCodigo: 'INSCRICAO',
  tipoFaseNome: 'Inscrição',
  noMesmoMomentoDaAnterior: false,
};
const inclusao = {
  ...base,
  cronograma: { fases: [fase] },
  formularios: [{ codigo: 'f', titulo: 'Formulário', faseChave: 'nova' }],
};

describe('Reaplicação das inclusões', () => {
  it('mantém a inclusão e sua edição', () => {
    const editado = { ...inclusao, cronograma: { fases: [{ ...fase, tipoFaseNome: 'Alterada' }] } };
    const resultado = reaplicarInclusoes(base, base, editado);
    expect(resultado.documento.cronograma?.fases?.[0].tipoFaseNome).toBe('Alterada');
    expect(resultado.documento.formularios).toEqual(inclusao.formularios);
    expect(resultado.conflitos).toEqual([]);
  });

  it('informa a inclusão em conflito e seu dependente descartado', () => {
    const resultado = reaplicarInclusoes(
      base,
      { ...base, cronograma: { fases: [fase] } },
      inclusao,
    );
    expect(resultado.conflitos).toEqual([
      { parte: 'fase', chave: 'nova', nome: 'Inscrição' },
      { parte: 'formulario', chave: 'f', nome: 'Formulário' },
    ]);
    expect(resultado.documento.formularios).toBeUndefined();
  });

  it('não recupera parte retirada da nova versão', () => {
    const antiga = { ...base, etapas: [{ chave: 'retirada', nome: 'Retirada' }] };
    const editado = { ...inclusao, etapas: antiga.etapas };
    expect(reaplicarInclusoes(antiga, base, editado).documento.etapas).toBeUndefined();
  });

  it('identifica conflito de banca pela parte dona e descarta o dependente', () => {
    const comBanca = { ...fase, bancasRequeridas: [{ chave: 'banca', tipoBancaCodigo: 'TIPO' }] };
    const editado = { ...inclusao, cronograma: { fases: [comBanca] } } as DocumentoDaConfiguracao;
    const nova = {
      ...base,
      etapas: [{ chave: 'outra', bancas: [{ chave: 'banca', tipoBancaCodigo: 'TIPO' }] }],
    } as DocumentoDaConfiguracao;
    const conflitos = conflitosComEdicao(base, nova, incorporarPartes(base, editado).inclusoes);
    expect(conflitos).toEqual([{ parte: 'fase', chave: 'nova', nome: 'Inscrição' }]);
    expect(reaplicarInclusoes(base, nova, editado).conflitos).toHaveLength(2);
  });
});
