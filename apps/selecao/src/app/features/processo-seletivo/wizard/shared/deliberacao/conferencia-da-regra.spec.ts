import { CRITERIOS, ENCERRAMENTOS, RESULTADOS } from './regra-de-deliberacao.testing';
import { describe, expect, it } from 'vitest';

import { alterarRegra } from './regra-de-deliberacao';
import { problemasDaRegra, problemasDaRegraPorCampo } from './conferencia-da-regra';
import { ATO_INDIVIDUAL, COLEGIADA, comRegra } from './regra-de-deliberacao.testing';

const campos = (regra: Parameters<typeof problemasDaRegra>[0]) =>
  problemasDaRegra(regra).map((problema) => problema.campo);

describe('problemasDaRegra', () => {
  it('aceita a colegiada completa e o ato individual de um titular', () => {
    expect(problemasDaRegra(COLEGIADA)).toEqual([]);
    expect(problemasDaRegra(ATO_INDIVIDUAL)).toEqual([]);
  });

  it.each(['1', '2147483647'])('aceita o ato individual com %s titulares', (integrantes) => {
    expect(campos(comRegra({ integrantes }, ATO_INDIVIDUAL))).toEqual([]);
  });

  it.each(['', '0', '2,5', '2147483648'])(
    'cobra titulares inválidos no ato individual: %s',
    (integrantes) => {
      expect(problemasDaRegra(comRegra({ integrantes }, ATO_INDIVIDUAL))).toEqual([
        {
          campo: 'integrantes',
          mensagem:
            'Informe quantos titulares a banca tem: um número inteiro, de 1 até 2.147.483.647.',
        },
      ]);
    },
  );

  it('aceita faixa sem número de titulares no ato individual', () => {
    const regra = comRegra(
      { integrantes: '', faixaDeIntegrantes: { minimo: 3, maximo: 7 } },
      ATO_INDIVIDUAL,
    );
    expect(campos(regra)).toEqual([]);
  });

  it('cobra número de titulares na colegiada mesmo com faixa', () => {
    const regra = comRegra(
      { integrantes: '', faixaDeIntegrantes: { minimo: 3, maximo: 7 } },
      COLEGIADA,
    );
    expect(campos(regra)).toEqual(['integrantes', 'quorum']);
  });

  it.each([ATO_INDIVIDUAL, COLEGIADA])('trata espaços com faixa como duas formas', (modo) => {
    const regra = comRegra(
      { integrantes: '   ', faixaDeIntegrantes: { minimo: 3, maximo: 7 } },
      modo,
    );
    expect(problemasDaRegra(regra).filter((problema) => problema.campo === 'integrantes')).toEqual([
      {
        campo: 'integrantes',
        mensagem: 'Declare só o número de titulares ou só a faixa, não os dois.',
      },
    ]);
  });

  it.each([ATO_INDIVIDUAL, COLEGIADA])('recusa faixa e número de titulares juntos', (modo) => {
    const regra = comRegra(
      { integrantes: '3', faixaDeIntegrantes: { minimo: 3, maximo: 7 }, quorum: '3' },
      modo,
    );
    expect(problemasDaRegra(regra)).toEqual([
      {
        campo: 'integrantes',
        mensagem: 'Declare só o número de titulares ou só a faixa, não os dois.',
      },
    ]);
    expect(campos(alterarRegra(regra, 'integrantes', '3'))).toEqual([]);
  });

  it.each([ATO_INDIVIDUAL, COLEGIADA])('cobra suplentes nos dois modos', (modo) => {
    expect(campos(comRegra({ suplentes: '' }, modo))).toEqual(['suplentes']);
    expect(campos(comRegra({ suplentes: '0' }, modo))).toEqual([]);
    expect(campos(comRegra({ suplentes: '2147483648' }, modo))).toEqual(['suplentes']);
  });

  it('acumula as recusas de titulares e suplentes no ato individual', () => {
    expect(campos(comRegra({ integrantes: '', suplentes: '' }, ATO_INDIVIDUAL))).toEqual([
      'integrantes',
      'suplentes',
    ]);
  });

  it.each(['', '999'])('não cobra votação no ato individual com quórum %s', (quorum) => {
    expect(
      campos(
        comRegra(
          { criterio: '', encerramento: '', quorum, desempate: '', semUnanimidade: '' },
          ATO_INDIVIDUAL,
        ),
      ),
    ).toEqual([]);
  });

  it('não cobra composição nem votação quando o modo é desconhecido', () => {
    const regra = comRegra({
      modo: 'DESCONHECIDO' as never,
      integrantes: '',
      suplentes: '',
      criterio: '',
      encerramento: '',
      quorum: '',
    });
    expect(campos(regra)).toEqual([]);
  });

  it('cobra os integrantes quando faltam, são zero ou não são inteiros', () => {
    expect(campos(comRegra({ integrantes: '' }))).toContain('integrantes');
    expect(campos(comRegra({ integrantes: '0' }))).toContain('integrantes');
    expect(campos(comRegra({ integrantes: '2,5' }))).toContain('integrantes');
  });

  it('aceita até o maior inteiro da API em titulares e suplentes e cobra o seguinte', () => {
    const maior = '2147483647';
    const acima = '2147483648';

    expect(campos(comRegra({ integrantes: maior, suplentes: maior, quorum: maior }))).toEqual([]);
    expect(campos(comRegra({ integrantes: acima }))).toContain('integrantes');
    expect(campos(comRegra({ suplentes: acima }))).toEqual(['suplentes']);
  });

  it('cobra os suplentes em branco e aceita zero', () => {
    expect(campos(comRegra({ suplentes: '' }))).toEqual(['suplentes']);
    expect(campos(comRegra({ suplentes: '0' }))).toEqual([]);
  });

  it('cobra critério e encerramento da colegiada, e não do ato individual', () => {
    expect(campos(comRegra({ criterio: '', encerramento: '' }))).toEqual([
      'criterio',
      'encerramento',
    ]);
    expect(campos(comRegra({ criterio: '', encerramento: '' }, ATO_INDIVIDUAL))).toEqual([]);
  });

  it('cobra o quórum fora do intervalo de um até os integrantes', () => {
    expect(campos(comRegra({ quorum: '' }))).toEqual(['quorum']);
    expect(campos(comRegra({ quorum: '0' }))).toEqual(['quorum']);
    expect(campos(comRegra({ quorum: '6' }))).toEqual(['quorum']);
    expect(campos(comRegra({ quorum: '5' }))).toEqual([]);
  });

  it('não cobra o quórum que acompanha os integrantes', () => {
    expect(
      campos(comRegra({ encerramento: ENCERRAMENTOS.todosOsTitulares.codigo, quorum: '' })),
    ).toEqual([]);
  });

  it('cobra o desempate da maioria que pode empatar', () => {
    expect(campos(comRegra({ desempate: '' }))).toEqual(['desempate']);
    expect(campos(comRegra({ desempate: '', integrantes: '1', quorum: '1' }))).toEqual([]);
  });

  it('cobra o resultado sem unanimidade da unanimidade com mais de um integrante', () => {
    const unanimidade = comRegra({ criterio: CRITERIOS.unanimidade.codigo, desempate: '' });

    expect(campos(unanimidade)).toEqual(['semUnanimidade']);
    expect(campos({ ...unanimidade, semUnanimidade: RESULTADOS.novaVotacao.codigo })).toEqual([]);
  });

  it('diz o que fazer em cada campo cobrado', () => {
    const [problema] = problemasDaRegra(comRegra({ criterio: '' }));

    expect(problema.mensagem).toContain('critério');
  });
});

describe('problemasDaRegraPorCampo', () => {
  it('reúne a mensagem de cada campo cobrado', () => {
    const porCampo = problemasDaRegraPorCampo(comRegra({ criterio: '', suplentes: '' }));

    expect([...porCampo.keys()]).toEqual(['suplentes', 'criterio']);
  });

  it('não acusa nada da banca sem regra', () => {
    expect(problemasDaRegraPorCampo(null).size).toBe(0);
  });
});
