import { describe, expect, it } from 'vitest';

import { type DocumentosPorPessoa, semSituacaoDesconhecida } from './documentos-por-pessoa';
import { documentosDosItens, type ItemDeComprovacao } from './regras-de-documentos';

/** O item com uma exigência por integrante, como o que junta as pessoas. */
const item = (...chaves: string[]): ItemDeComprovacao => ({
  forma: 'DOCUMENTO',
  documento: {
    chave: chaves.join('+'),
    rotulo: 'Contracheque',
    situacao: 'Satisfeita',
    obrigatorio: true,
    formatos: { qualquer: true, lista: null },
    modelo: null,
    juntado: chaves.length > 1,
    exigido: chaves.length > 0,
    semDecisao: false,
    exigidas: chaves.map((chave) => ({
      chave,
      exigenciaId: chave,
      tipoDocumentoCodigo: 'DOCUMENTO',
      exigenciaDeEnvioId: null,
      ocorrenciaId: null,
      enviavel: true,
      acoes: { podeEnviarArquivo: true },
      texto: 'Contracheque',
    })),
  },
});

const escolha = (...itens: ItemDeComprovacao[]): ItemDeComprovacao => ({
  forma: 'QUANTIDADE_MINIMA_DE_ITENS',
  chave: 'escolha',
  minimo: 1,
  integrante: null,
  deCadaIntegrante: false,
  itens,
});

const situacoesEscritas = ({ semPessoa, pessoas }: DocumentosPorPessoa) =>
  documentosDosItens([...semPessoa, ...pessoas.flatMap((p) => p.regras)]).map((d) => d.situacao);

describe('semSituacaoDesconhecida', () => {
  const conhecidas = { marina: {}, caio: {} };
  const semPessoa = (...regras: ItemDeComprovacao[]): DocumentosPorPessoa => ({
    semPessoa: regras,
    pessoas: [],
  });

  it('omite a situação no documento que junta pessoas quando falta a de uma delas', () => {
    const listas = semPessoa(item('marina', 'caio'), item('marina', 'ana'));

    expect(situacoesEscritas(semSituacaoDesconhecida(listas, conhecidas))).toEqual([
      'Satisfeita',
      null,
    ]);
  });

  it('alcança o documento dentro de uma escolha e o do grupo de uma pessoa', () => {
    const listas: DocumentosPorPessoa = {
      semPessoa: [escolha(item('ana'), item('caio'))],
      pessoas: [{ ocorrenciaId: 'um', titulo: 'Marina', regras: [item('outra'), item('marina')] }],
    };

    expect(situacoesEscritas(semSituacaoDesconhecida(listas, conhecidas))).toEqual([
      null,
      'Satisfeita',
      null,
      'Satisfeita',
    ]);
  });

  it('mantém o que o documento ainda não pedido diz', () => {
    expect(situacoesEscritas(semSituacaoDesconhecida(semPessoa(item()), {}))).toEqual([
      'Satisfeita',
    ]);
  });
});
