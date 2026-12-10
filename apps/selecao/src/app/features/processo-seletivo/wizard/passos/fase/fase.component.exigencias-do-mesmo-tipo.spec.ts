import { describe, expect, it } from 'vitest';
import { fase, ID_CPF } from './fase.testing';
import { umaNorma, usarFase, type ContextoDaFase } from './fase-passo.testing';

describe('Exigências do mesmo tipo na fase', () => {
  let tela: ContextoDaFase;
  usarFase((contexto) => {
    tela = contexto;
  });

  function acrescentar(): string {
    tela.documentos().escolherDocumento(ID_CPF);
    tela.documentos().acrescentarDocumento();
    tela.detectar();
    const ultima = tela.exigencias().declaracoesDaFase().at(-1);
    if (ultima === undefined) throw new Error('Exigência não encontrada');
    return ultima.identificadorNoRascunho;
  }

  it('mantém o tipo no seletor e abre e foca a nova exigência', () => {
    tela.comCronograma(fase({}));
    const primeira = acrescentar();
    tela.documentos().alternarEdicao(primeira, false);
    const segunda = acrescentar();
    expect(segunda).not.toBe(primeira);
    expect(
      tela
        .documentos()
        .documentosDisponiveis()
        .flatMap((grupo) => grupo.options),
    ).toContainEqual(expect.objectContaining({ value: ID_CPF }));
    expect(tela.documentos().emEdicao(primeira)).toBe(false);
    expect(tela.documentos().emEdicao(segunda)).toBe(true);
    expect(document.activeElement?.id).toBe(`fase-AVALIACAO-doc-linha-${segunda}`);
  });

  it('mantém público, entrega, formulário e norma independentes ao editar e remover', () => {
    tela.comCronograma(fase({}));
    const primeira = acrescentar();
    const segunda = acrescentar();
    const antes = tela.exigencias().exigenciaDoDocumento(segunda);
    const alteracao = {
      aplicabilidade: 'CONDICIONAL',
      condicoes: [{ clausula: 0, dado: 'RENDA', operador: 'IGUAL', valor: 'SIM' }],
      obrigatorio: false,
      formularioCodigo: 'INSCRICAO',
      basesLegais: [umaNorma({ referencia: 'Edital, item 2' })],
    };
    tela.exigencias().escreverExigencia(primeira, alteracao);
    expect(tela.exigencias().exigenciaDoDocumento(primeira)).toMatchObject(alteracao);
    expect(tela.exigencias().exigenciaDoDocumento(segunda)).toEqual(antes);
    tela.exigencias().alternarExigencia(primeira, false);
    expect(tela.exigencias().declaracoesDaFase()).toHaveLength(1);
    expect(tela.exigencias().exigenciaDoDocumento(segunda)).toEqual(antes);
  });

  it('preserva a outra exigência ao remover uma de dentro de um grupo', () => {
    tela.comCronograma(fase({}));
    const primeira = acrescentar();
    const segunda = acrescentar();
    const documentos = tela.store.draft().documentos;
    const [uma, outra] = documentos.regrasDeComprovacao;
    tela.store.patchSection('documentos', {
      ...documentos,
      regrasDeComprovacao: [
        {
          ...uma,
          identificadorNoRascunho: 'grupo',
          forma: 'QUANTIDADE_MINIMA_DE_ITENS',
          documento: null,
          quantidadeMinima: 1,
          itens: [uma, outra],
        },
      ],
    });
    const antes = tela.exigencias().exigenciaDoDocumento(segunda);
    tela.exigencias().alternarExigencia(primeira, false);
    expect(
      tela
        .exigencias()
        .declaracoesDaFase()
        .map((item) => item.identificadorNoRascunho),
    ).toEqual([segunda]);
    expect(tela.exigencias().exigenciaDoDocumento(segunda)).toEqual(antes);
  });
});
