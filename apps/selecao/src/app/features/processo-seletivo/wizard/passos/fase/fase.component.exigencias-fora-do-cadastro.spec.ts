import { describe, expect, it } from 'vitest';
import { fase, ID_CPF } from './fase.testing';
import { usarFase, type ContextoDaFase } from './fase-passo.testing';

describe('Documento fora do cadastro na fase', () => {
  let tela: ContextoDaFase;
  usarFase((contexto) => (tela = contexto));

  function preparar(nomes: (string | undefined)[]): string[] {
    tela.comCronograma(fase({}));
    for (let indice = 0; indice < nomes.length; indice++) {
      tela.documentos().escolherDocumento(ID_CPF);
      tela.documentos().acrescentarDocumento();
      tela.detectar();
    }
    const documentos = tela.store.draft().documentos;
    const regras = documentos.regrasDeComprovacao.map((regra, indice) => ({
      ...regra,
      documento: regra.documento && {
        ...regra.documento,
        tipoDocumentoId: 'tipo-ausente',
        tipoDocumentoNome: nomes[indice],
      },
    }));
    tela.store.patchSection('documentos', { ...documentos, regrasDeComprovacao: regras });
    tela.detectar();
    return regras.map((regra) => regra.identificadorNoRascunho);
  }

  it.each([
    [['Nome gravado'], ['Nome gravado']],
    [[undefined], ['Documento fora do cadastro ativo']],
    [
      ['Primeiro nome', 'Segundo nome'],
      ['Primeiro nome (1º de 2)', 'Segundo nome (2º de 2)'],
    ],
    [
      [undefined, undefined],
      ['Documento fora do cadastro ativo (1º de 2)', 'Documento fora do cadastro ativo (2º de 2)'],
    ],
  ])('mostra os nomes em cada ponto da tela', (gravados, esperados) => {
    const ids = preparar(gravados);
    esperados.forEach((nome, indice) => {
      expect(tela.linhas()[indice].textContent).toContain(nome);
      expect(
        tela.nativo.querySelectorAll('sel-editor-da-exigencia .doc-item__name')[indice]
          ?.textContent,
      ).toContain(nome);
      expect(tela.nativo.querySelector(`[aria-label="Remover ${nome}"]`)).not.toBeNull();
    });
    if (ids.length > 1) {
      [...tela.nativo.querySelectorAll('button')]
        .find((botao) => botao.textContent?.includes('Combinar documentos'))
        ?.click();
      tela.detectar();
      esperados.forEach((nome) =>
        expect(tela.nativo.querySelector('sel-edicao-de-grupos')?.textContent).toContain(nome),
      );
    }
    tela.documentos().removerDocumento(ids[0], tela.nativo);
    tela.detectar();
    expect(tela.nativo.textContent).toContain(
      `A exigência do documento ${esperados[0]} será removida`,
    );
  });

  it('identifica a outra exigência na confirmação ao remover de um grupo', () => {
    const ids = preparar(['Primeiro nome', 'Segundo nome']);
    const documentos = tela.store.draft().documentos;
    const [primeira, segunda] = documentos.regrasDeComprovacao;
    tela.store.patchSection('documentos', {
      ...documentos,
      regrasDeComprovacao: [
        {
          ...primeira,
          identificadorNoRascunho: 'grupo',
          forma: 'QUANTIDADE_MINIMA_DE_ITENS',
          documento: null,
          quantidadeMinima: 1,
          itens: [primeira, segunda],
        },
      ],
    });
    tela.detectar();
    tela.documentos().removerDocumento(ids[0], tela.nativo);
    tela.detectar();
    expect(tela.nativo.textContent).toContain('um só documento: Segundo nome (2º de 2)');
  });

  it('usa o nome gravado no aviso ao retirar uma exigência do grupo', () => {
    preparar(['Primeiro nome', 'Segundo nome']);
    const documentos = tela.store.draft().documentos;
    const [solta, item] = documentos.regrasDeComprovacao;
    tela.store.patchSection('documentos', {
      ...documentos,
      emTodasAsFases: ['tipo-ausente'],
      regrasDeComprovacao: [
        solta,
        {
          ...item,
          identificadorNoRascunho: 'grupo',
          forma: 'TODOS_OS_ITENS',
          documento: null,
          itens: [item, { ...item, identificadorNoRascunho: 'outro' }],
        },
      ],
    });
    tela.detectar();
    [...tela.nativo.querySelectorAll('button')]
      .find((botao) => botao.textContent?.includes('Combinar documentos'))
      ?.click();
    tela.detectar();
    tela.nativo.querySelector<HTMLButtonElement>('sel-grupo-de-documentos li button')?.click();
    tela.detectar();
    expect(
      tela.nativo.querySelector('sel-edicao-de-grupos [role="status"]')?.textContent,
    ).toContain('Segundo nome agora é configurado em cada fase');
  });
});
