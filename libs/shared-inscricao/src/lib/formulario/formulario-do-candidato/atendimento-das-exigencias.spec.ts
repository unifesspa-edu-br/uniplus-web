import { describe, expect, it } from 'vitest';

import { exigenciaAtendida } from './atendimento-das-exigencias';
import {
  documento,
  documentoRepetido,
  FAMILIA,
  MAE,
  ou,
  PAI,
} from './documentos-avaliados.testing';
import {
  exigenciasPedidas,
  type ItemDeComprovacao,
  regrasDeDocumentos,
} from './regras-de-documentos';

const PASSAPORTE = documento('Passaporte', { grupos: [ou('b1')] });

const regrasComRg = (situacaoDoPai: string) =>
  regrasDeDocumentos(
    [
      PASSAPORTE,
      documentoRepetido('RG', 'o2', 'SATISFEITA'),
      documentoRepetido('RG', 'o3', situacaoDoPai),
    ],
    [FAMILIA],
    { FAMILIA: [MAE, PAI] },
  );

const atendeOPassaporte = (situacaoDoPai: string, ...atendidas: string[]): boolean =>
  exigenciaAtendida('exigencia-Passaporte:', regrasComRg(situacaoDoPai), new Set(atendidas));

describe('exigência atendida pelo grupo em que está', () => {
  it('o documento que junta pessoas atende a escolha quando todas o enviaram', () => {
    expect(atendeOPassaporte('SATISFEITA', 'exigencia-RG:o2', 'exigencia-RG:o3')).toBe(true);
  });

  it('não atende a escolha enquanto há pessoa de quem ainda não se sabe se ele é pedido', () => {
    expect(atendeOPassaporte('PODE_SER_EXIGIDO', 'exigencia-RG:o2')).toBe(false);
  });
});

const RESIDENCIA = 'Comprovante de Residência';
const CHAVE_DA_RESIDENCIA = 'exigencia-Comprovante de Residência:';
const CHAVE_RG_DA_MARINA = 'exigencia-RG:o2';
const CHAVE_CNH_DA_MARINA = 'exigencia-CNH:o2';
const CHAVE_RG_DO_OTAVIO = 'exigencia-RG:o3';
const CHAVE_CNH_DO_OTAVIO = 'exigencia-CNH:o3';

/**
 * O edital pede dois itens entre o comprovante de residência e o RG ou a CNH de cada pessoa da
 * família. Há duas pessoas: Marina (o2) e Otávio (o3).
 */
const regrasDoConjunto = (minimo: number) => {
  const escolha = ou('escolha', minimo);
  const rgOuCnhPorPessoa = ou('rg-ou-cnh', 1, 'FAMILIA');
  const porPessoa = (nome: string, ocorrenciaId: string) =>
    documento(nome, {
      grupoCodigo: 'FAMILIA',
      ocorrenciaId,
      grupoDoFormularioParaRepeticao: 'FAMILIA',
      grupos: [escolha, rgOuCnhPorPessoa],
    });
  return regrasDeDocumentos(
    [
      documento(RESIDENCIA, { grupos: [escolha] }),
      porPessoa('RG', MAE.id),
      porPessoa('CNH', MAE.id),
      porPessoa('RG', PAI.id),
      porPessoa('CNH', PAI.id),
    ],
    [FAMILIA],
    { FAMILIA: [MAE, PAI] },
  );
};

const atende = (chave: string, ...atendidas: string[]): boolean =>
  exigenciaAtendida(chave, regrasDoConjunto(2), new Set(atendidas));

/** A forma e o mínimo do grupo, com as chaves das exigências que ele pede. */
const resumoDoGrupo = (item: ItemDeComprovacao) =>
  item.forma === 'DOCUMENTO'
    ? null
    : [item.forma, item.minimo, exigenciasPedidas([item]).map((exigencia) => exigencia.chave)];

describe('a estrutura do conjunto do edital', () => {
  it('tem dois itens, e o segundo é o RG ou a CNH das duas pessoas da família', () => {
    const regras = regrasDoConjunto(2);
    const [conjunto] = regras;

    const formaDoConjunto =
      conjunto.forma === 'DOCUMENTO' ? null : [conjunto.forma, conjunto.minimo];
    expect(formaDoConjunto).toEqual(['QUANTIDADE_MINIMA_DE_ITENS', 2]);

    const itens = conjunto.forma === 'DOCUMENTO' ? [] : conjunto.itens;
    expect(itens).toHaveLength(2);

    const [primeiroItem, segundoItem] = itens;
    expect(primeiroItem.forma).toBe('DOCUMENTO');
    const rotuloDoPrimeiro =
      primeiroItem.forma === 'DOCUMENTO' ? primeiroItem.documento.rotulo : null;
    expect(rotuloDoPrimeiro).toBe(RESIDENCIA);

    expect(segundoItem.forma).toBe('TODOS_OS_ITENS');
    const resumosDasPessoas =
      segundoItem.forma === 'DOCUMENTO' ? null : segundoItem.itens.map(resumoDoGrupo);
    expect(resumosDasPessoas).toEqual([
      ['QUANTIDADE_MINIMA_DE_ITENS', 1, [CHAVE_RG_DA_MARINA, CHAVE_CNH_DA_MARINA]],
      ['QUANTIDADE_MINIMA_DE_ITENS', 1, [CHAVE_RG_DO_OTAVIO, CHAVE_CNH_DO_OTAVIO]],
    ]);
  });
});

describe('exigência atendida pelo conjunto do edital', () => {
  it('com a residência e o RG da Marina, as exigências do RG e da CNH do Otávio não estão atendidas', () => {
    expect(atende(CHAVE_RG_DO_OTAVIO, CHAVE_DA_RESIDENCIA, CHAVE_RG_DA_MARINA)).toBe(false);
    expect(atende(CHAVE_CNH_DO_OTAVIO, CHAVE_DA_RESIDENCIA, CHAVE_RG_DA_MARINA)).toBe(false);
  });

  it('com a CNH do Otávio também atendida, as duas exigências dele estão atendidas', () => {
    const comAsTres = [CHAVE_DA_RESIDENCIA, CHAVE_RG_DA_MARINA, CHAVE_CNH_DO_OTAVIO];
    expect(atende(CHAVE_RG_DO_OTAVIO, ...comAsTres)).toBe(true);
    expect(atende(CHAVE_CNH_DO_OTAVIO, ...comAsTres)).toBe(true);
  });

  it('com só a residência, as exigências da Marina e do Otávio não estão atendidas', () => {
    expect(atende(CHAVE_RG_DA_MARINA, CHAVE_DA_RESIDENCIA)).toBe(false);
    expect(atende(CHAVE_CNH_DA_MARINA, CHAVE_DA_RESIDENCIA)).toBe(false);
    expect(atende(CHAVE_RG_DO_OTAVIO, CHAVE_DA_RESIDENCIA)).toBe(false);
    expect(atende(CHAVE_CNH_DO_OTAVIO, CHAVE_DA_RESIDENCIA)).toBe(false);
  });

  it('com a residência e o RG da Marina, a exigência da CNH de Marina está atendida: ela já escolheu o RG', () => {
    expect(atende(CHAVE_CNH_DA_MARINA, CHAVE_DA_RESIDENCIA, CHAVE_RG_DA_MARINA)).toBe(true);
  });

  it('no conjunto que pede um item só, com a residência atendida, as exigências do Otávio estão atendidas', () => {
    const regras = regrasDoConjunto(1);
    const atendidas = new Set([CHAVE_DA_RESIDENCIA]);
    expect(exigenciaAtendida(CHAVE_RG_DO_OTAVIO, regras, atendidas)).toBe(true);
    expect(exigenciaAtendida(CHAVE_CNH_DO_OTAVIO, regras, atendidas)).toBe(true);
  });
});
