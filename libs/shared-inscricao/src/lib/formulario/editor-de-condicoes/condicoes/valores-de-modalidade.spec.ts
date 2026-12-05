import { describe, expect, it } from 'vitest';
import type { DadoDoCatalogo } from './dados-escolhiveis';
import {
  comRotulosDosValores,
  dominiosDeModalidade,
  modalidadeCitavelNaInscricao,
  rotulosDeModalidade,
} from './valores-de-modalidade';

const dado = (codigo: string, fonte: string): DadoDoCatalogo => ({
  codigo,
  nome: codigo,
  dominio: { codigo: 'OPCAO', rotulo: 'Opção' },
  binding: 'CALCULADO',
  operadoresAdmitidos: [{ codigo: 'IGUAL', rotulo: 'é' }],
  fonteValores: { codigo: fonte, rotulo: fonte },
});

describe('valores de modalidade', () => {
  it('distribui valores e rótulos conforme a fonte do catálogo', () => {
    const dados = [dado('CONCORRENCIA', 'MODALIDADE'), dado('OUTRO', 'OUTRA')];
    const rotulos = new Map([['AC', 'AC — Ampla concorrência']]);
    expect([...dominiosDeModalidade(dados, ['AC'])]).toEqual([['CONCORRENCIA', ['AC']]]);
    expect([...rotulosDeModalidade(dados, rotulos)]).toEqual([['CONCORRENCIA', rotulos]]);
  });

  it('aplica rótulos sem alterar dados sem rótulo dinâmico', () => {
    const dados = [
      {
        codigo: 'CONCORRENCIA',
        nome: 'Modalidade',
        tipoDominio: 'CATEGORICO_DINAMICO' as const,
        operadoresAdmitidos: [],
        valores: ['AC'],
        coletavel: false,
      },
    ];
    const rotulos = new Map([['CONCORRENCIA', new Map([['AC', 'AC — Ampla concorrência']])]]);
    expect(comRotulosDosValores(dados, rotulos)[0].rotulos?.get('AC')).toBe(
      'AC — Ampla concorrência',
    );
    expect(comRotulosDosValores(dados, new Map())[0]).toBe(dados[0]);
  });

  it('identifica apenas a modalidade calculada pelas regras do processo', () => {
    const base = {
      ...dado('OUTRO_CODIGO', 'MODALIDADE'),
      origem: { codigo: 'CALCULADO', rotulo: 'Calculado' },
    };
    const calculada = { ...base, binding: 'REGRA_DE_CALCULO:MODALIDADE' };
    const segunda = { ...base, binding: 'ATRIBUTO_CANDIDATO:MODALIDADE_SEGUNDA_OPCAO' };
    const convocacao = { ...base, binding: 'CLASSIFICACAO:MODALIDADE_CONVOCACAO' };
    expect(modalidadeCitavelNaInscricao(calculada)).toBe(true);
    expect(modalidadeCitavelNaInscricao(segunda)).toBe(false);
    expect(modalidadeCitavelNaInscricao(convocacao)).toBe(false);
    expect(
      modalidadeCitavelNaInscricao({
        ...calculada,
        origem: { codigo: 'INFORMADO', rotulo: 'Informado' },
      }),
    ).toBe(false);
    expect([...dominiosDeModalidade([convocacao], ['AC']).values()]).toEqual([['AC']]);
  });
});
