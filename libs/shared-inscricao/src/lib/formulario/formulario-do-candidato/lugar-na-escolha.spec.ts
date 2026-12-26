import { describe, expect, it } from 'vitest';

import type { DocumentoAvaliado } from './documentos-avaliados';
import { documento, e, FAMILIA, CANDIDATO, MAE, ou } from './documentos-avaliados.testing';
import { comLugarNaEscolha } from './lugar-na-escolha';
import { type ItemDeComprovacao, regrasDeDocumentos } from './regras-de-documentos';

const regrasDe = (...documentos: DocumentoAvaliado[]): readonly ItemDeComprovacao[] =>
  regrasDeDocumentos(documentos, [FAMILIA], { FAMILIA: [CANDIDATO, MAE] });

/** Só o que a função decide: a obrigatoriedade do título e o lugar de cada item. */
const lugares = (itens: readonly ItemDeComprovacao[]): unknown[] =>
  itens.map((item) =>
    item.forma === 'DOCUMENTO'
      ? [item.documento.rotulo, item.documento.lugarNaEscolha]
      : {
          obrigatorio: item.obrigatorio,
          lugar: item.lugarNaEscolha,
          itens: lugares(item.itens),
        },
  );

const decidir = (...documentos: DocumentoAvaliado[]) =>
  lugares(comLugarNaEscolha(regrasDe(...documentos)));

describe('comLugarNaEscolha', () => {
  const identidade = { grupos: [ou('identidade')] };

  it('não muda o documento fora de escolha', () => {
    const regras = regrasDe(documento('Histórico'));

    expect(comLugarNaEscolha(regras)).toEqual(regras);
  });

  it('põe a obrigatoriedade no título da escolha e diz que cada documento é uma opção', () => {
    expect(decidir(documento('RG', identidade), documento('CNH', identidade))).toEqual([
      {
        obrigatorio: true,
        itens: [
          ['RG', 'OPCAO'],
          ['CNH', 'OPCAO'],
        ],
      },
    ]);
  });

  it('a escolha só de documentos facultativos é facultativa', () => {
    const facultativo = { ...identidade, obrigatorio: false };

    const [escolha] = decidir(documento('RG', facultativo), documento('CNH', facultativo));

    expect(escolha).toMatchObject({ obrigatorio: false });
  });

  it('com um facultativo pedido e o obrigatório ainda não, a escolha é facultativa', () => {
    const [escolha] = decidir(
      documento('RG', { ...identidade, obrigatorio: false }),
      documento('CNH', { ...identidade, situacao: 'PODE_SER_EXIGIDO' }),
    );

    expect(escolha).toMatchObject({ obrigatorio: false });
  });

  it('sem nada pedido ainda, a escolha segue os documentos que pode vir a pedir', () => {
    const futuro = { ...identidade, situacao: 'PODE_SER_EXIGIDO' };

    const [escolha] = decidir(documento('RG', futuro), documento('CNH', futuro));

    expect(escolha).toMatchObject({ obrigatorio: true });
  });

  it('a escolha dentro de outra diz só o lugar que ocupa nela', () => {
    const dentro = { grupos: [ou('fora'), ou('dentro')] };

    expect(
      decidir(
        documento('RG', dentro),
        documento('CNH', dentro),
        documento('Passaporte', { grupos: [ou('fora')] }),
      ),
    ).toEqual([
      {
        obrigatorio: true,
        itens: [
          {
            lugar: 'OPCAO',
            itens: [
              ['RG', 'OPCAO'],
              ['CNH', 'OPCAO'],
            ],
          },
          ['Passaporte', 'OPCAO'],
        ],
      },
    ]);
  });

  it('o conjunto pedido inteiro fora de escolha não muda', () => {
    const juntos = { grupos: [e('residencia')] };
    const regras = regrasDe(documento('Conta', juntos), documento('Declaração', juntos));

    expect(comLugarNaEscolha(regras)).toEqual(regras);
  });

  it('dentro do conjunto de cada integrante, fora de escolha, o documento não ganha lugar', () => {
    const grupos = [e('de-fora'), { ...e('da-pessoa'), grupoDoFormularioParaRepeticao: 'FAMILIA' }];
    const regras = regrasDe(
      documento('RG', { grupos, grupoCodigo: 'FAMILIA', ocorrenciaId: 'o1' }),
      documento('RG', { grupos, grupoCodigo: 'FAMILIA', ocorrenciaId: 'o2' }),
    );

    expect(comLugarNaEscolha(regras)).toEqual(regras);
  });

  it('o conjunto dentro de uma escolha é a opção, e os documentos dele são partes dela', () => {
    const juntos = { grupos: [ou('fora'), e('juntos')] };

    expect(
      decidir(
        documento('RG', juntos),
        documento('CPF', juntos),
        documento('CNH', { grupos: [ou('fora')] }),
      ),
    ).toEqual([
      {
        obrigatorio: true,
        itens: [
          {
            lugar: 'OPCAO',
            itens: [
              ['RG', 'PARTE_DE_OPCAO'],
              ['CPF', 'PARTE_DE_OPCAO'],
            ],
          },
          ['CNH', 'OPCAO'],
        ],
      },
    ]);
  });

  it('a escolha com uma só alternativa restante não é escolha', () => {
    const regras = regrasDe(documento('RG', identidade));

    expect(comLugarNaEscolha(regras)).toEqual(regras);
  });
});
