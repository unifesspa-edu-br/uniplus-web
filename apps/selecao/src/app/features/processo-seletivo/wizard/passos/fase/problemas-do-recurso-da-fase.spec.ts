import { UnidadePrazoCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import type { FaseDoCronograma, RecursoDaFase } from '../../processo-seletivo.models';
import { conferir, fase, recurso } from './configuracao-da-fase.testing';

const PROBLEMAS_DOS_TRES_PARAMETROS = [
  {
    campo: 'recurso.prazoValor',
    mensagem: 'Informe o prazo do recurso, em número maior ou igual a zero.',
  },
  { campo: 'recurso.prazoUnidade', mensagem: 'Escolha a unidade do prazo do recurso.' },
  { campo: 'recurso.efeitoSuspensivo', mensagem: 'Escolha o efeito suspensivo do recurso.' },
];

const FASE_COM_DOIS_PRELIMINARES = fase({
  produtos: [
    { atoCodigo: 'GABARITO_PRELIMINAR', papel: 'PRELIMINAR' },
    { atoCodigo: 'RESULTADO_PRELIMINAR', papel: 'PRELIMINAR' },
  ],
  regraRecurso: recurso({ atoAncoraCodigo: '' }),
});

describe('regra de recurso', () => {
  const comPreliminar = (parcial: Partial<RecursoDaFase> = {}): FaseDoCronograma =>
    fase({
      produtos: [
        { atoCodigo: 'RESULTADO_PRELIMINAR', papel: 'PRELIMINAR' },
        { atoCodigo: 'RESULTADO_FINAL', papel: 'DEFINITIVO' },
      ],
      regraRecurso: recurso(parcial),
    });

  it('regra completa e coerente não relata problema', () => {
    expect(conferir(comPreliminar())).toEqual([]);
  });

  /**
   * O web não confere a combinação de prazo, efeito suspensivo e guarda da vaga: o valor lido é
   * preservado e enviado, e quem recusa é a API.
   */
  it.each([
    ['prazo em dias corridos', { prazoUnidade: UnidadePrazoCodigo.DIAS }],
    ['fração de dia útil', { prazoValor: '1,5' }],
    ['prazo zero', { prazoValor: '0' }],
    ['guarda da vaga em branco', { guardaDaVaga: '' as const }],
    ['prazo da 2ª instância só com valor', { prazoSegundaInstanciaUnidade: '' as const }],
  ])('não confere localmente: %s', (_nome, parcial) => {
    expect(conferir(comPreliminar(parcial))).toEqual([]);
  });

  it.each(['', 'dois'])('cobra o prazo ausente ou inválido: %s', (prazoValor) => {
    expect(conferir(comPreliminar({ prazoValor }))).toEqual([PROBLEMAS_DOS_TRES_PARAMETROS[0]]);
  });

  it('cobra a unidade do prazo', () => {
    expect(conferir(comPreliminar({ prazoUnidade: '' }))).toEqual([
      PROBLEMAS_DOS_TRES_PARAMETROS[1],
    ]);
  });

  it('cobra o efeito suspensivo', () => {
    expect(conferir(comPreliminar({ efeitoSuspensivo: '' }))).toEqual([
      PROBLEMAS_DOS_TRES_PARAMETROS[2],
    ]);
  });

  it('deixa a API conferir quem pode recorrer', () => {
    expect(conferir(comPreliminar({ quemPodeRecorrer: '' }))).toEqual([]);
  });

  it.each(['', 'AINDA_NAO_CRIADO'])('não recusa localmente o formulário %s', (formularioCodigo) => {
    expect(conferir(comPreliminar({ formularioCodigo }))).toEqual([]);
  });

  it('cobra os três de uma vez, para a pessoa corrigir tudo numa volta', () => {
    const problemas = conferir(
      comPreliminar({ prazoValor: '', prazoUnidade: '', efeitoSuspensivo: '' }),
    );
    expect(problemas).toEqual(PROBLEMAS_DOS_TRES_PARAMETROS);
  });

  it('cobra a regra de contagem escolhida no catálogo', () => {
    expect(conferir(comPreliminar({ regraCodigo: '' }))).toEqual([
      {
        campo: 'recurso.regra',
        mensagem: 'Escolha a regra que rege a contagem do prazo de recurso.',
      },
    ]);
  });

  it('cobra a resposta sobre a instância superior', () => {
    const problemas = conferir(comPreliminar({ admiteInstanciaSuperior: null }));

    expect(problemas).toEqual([
      {
        campo: 'recurso.admiteInstanciaSuperior',
        mensagem: 'Responda se o recurso admite instância superior.',
      },
    ]);
  });

  it('não cobra a instância superior respondida, seja qual for a resposta', () => {
    for (const admite of [true, false]) {
      expect(conferir(comPreliminar({ admiteInstanciaSuperior: admite }))).toEqual([]);
    }
  });

  it('cobra a publicação preliminar de que cabe recurso quando a fase não publica nenhuma', () => {
    const problemas = conferir(fase({ regraRecurso: recurso() }));

    expect(problemas).toEqual([
      {
        campo: 'produtos',
        mensagem:
          'A fase admite recurso e não publica nenhum resultado preliminar. Declare a publicação preliminar de que cabe recurso.',
      },
    ]);
  });

  it('cobra a publicação de que o prazo corre quando a fase publica dois preliminares e nenhum foi escolhido', () => {
    const problemas = conferir(FASE_COM_DOIS_PRELIMINARES);

    expect(problemas).toEqual([
      {
        campo: 'recurso.ancora',
        mensagem: 'Escolha a publicação preliminar de cuja divulgação corre o prazo de recurso.',
      },
    ]);
  });

  it('recusa a publicação de que o prazo corre quando ela não é um resultado preliminar da própria fase', () => {
    const problemas = conferir(comPreliminar({ atoAncoraCodigo: 'COMUNICADO' }));

    expect(problemas).toEqual([
      {
        campo: 'recurso.ancora',
        mensagem:
          'O prazo de recurso precisa contar de um resultado preliminar publicado por esta própria fase.',
      },
    ]);
  });

  it('fase sem regra de recurso não relata problema do recurso', () => {
    expect(conferir(fase({ regraRecurso: null }))).toEqual([]);
  });
});
