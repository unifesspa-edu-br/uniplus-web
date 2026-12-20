import { describe, expect, it } from 'vitest';
import {
  comRegraDeRecurso,
  type ContextoDoCronograma,
  usarCronograma,
} from './cronograma-passo.testing';
import { ID_AVALIACAO, ID_INSCRICAO, ID_RESULTADO } from './cronograma.testing';

describe('Identificadores da página do cronograma', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((contexto) => {
    tela = contexto;
    comRegraDeRecurso(tela);
  });

  function montar(): void {
    tela.comFases(ID_INSCRICAO, ID_AVALIACAO, ID_RESULTADO);
    tela.comEtapasEmFases(['AVALIACAO', 'RESULTADO_FINAL', '']);
    for (const indice of [0, 1, 2]) tela.expansao.alternarFase(indice);
    for (const indice of [0, 1]) {
      const etapa = tela.cronograma.etapas.at(indice);
      tela.edicao.escolherCarater(etapa, 'CLASSIFICATORIA');
      etapa.controls.notaMaxima.setValue('10');
      tela.edicao.escolherFormaDeAvaliacao(etapa, 'HUMANA');
      tela.edicao.acrescentarProdutoNaEtapa(etapa);
      tela.edicao.acrescentarProdutoNaEtapa(etapa);
      etapa.controls.produtos.setValue([
        { atoCodigo: 'EDITAL', papel: null },
        { atoCodigo: '', papel: null },
      ]);
      tela.edicao.acrescentarRecursoNaEtapa(etapa);
      tela.expansao.alternarEtapa(indice);
      tela.expansao.alternarBloco(indice, 'publica');
      tela.expansao.alternarBloco(indice, 'recursos');
    }
    tela.detectar();
    for (const indice of [0, 1]) {
      for (const nome of ['item', 'nivel']) {
        const botao = tela.nativo.querySelector<HTMLElement>(
          `#cr-etapa-${indice}-${nome}-acrescentar`,
        );
        expect(botao, `botão ${nome} da etapa ${indice}`).toBeTruthy();
        botao?.click();
        tela.detectar();
      }
    }
  }

  function pararEdicao(): void {
    const motivo = document.createElement('p');
    motivo.id = 'motivo-da-acao-em-andamento';
    motivo.textContent = 'Ação em andamento.';
    tela.nativo.appendChild(motivo);
    tela.motivoAtual.set(motivo.id);
    tela.store.salvando.set(true);
    tela.detectar();
  }

  function idsDuplicados(): string[] {
    const ids = [...tela.nativo.querySelectorAll('[id]')].map((elemento) => elemento.id);
    return ids.filter((id, indice) => ids.indexOf(id) !== indice);
  }

  function descricoesQuebradas(): string[] {
    const ids = new Set([...tela.nativo.querySelectorAll('[id]')].map((elemento) => elemento.id));
    return [...tela.nativo.querySelectorAll('[aria-describedby], [aria-labelledby]')].flatMap(
      (elemento) =>
        ['aria-describedby', 'aria-labelledby'].flatMap((atributo) =>
          (elemento.getAttribute(atributo) ?? '').split(/\s+/).filter((id) => id && !ids.has(id)),
        ),
    );
  }

  it('mantém ids únicos e referências existentes com edição liberada', () => {
    montar();
    expect(idsDuplicados()).toEqual([]);
    expect(descricoesQuebradas()).toEqual([]);
  });

  it('mantém ids únicos e referências existentes com edição parada', () => {
    montar();
    pararEdicao();
    expect(idsDuplicados()).toEqual([]);
    expect(descricoesQuebradas()).toEqual([]);
    const citacoes = tela.nativo.querySelectorAll(
      '[aria-describedby~="motivo-da-acao-em-andamento"]',
    );
    expect(citacoes.length).toBeGreaterThan(0);
    expect(tela.nativo.querySelector('#motivo-da-acao-em-andamento')?.textContent).toBe(
      'Ação em andamento.',
    );
  });
});
