import { describe, expect, it } from 'vitest';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';
import { ID_AVALIACAO, ID_INSCRICAO, ID_RESULTADO } from './cronograma.testing';

describe('Identificadores da página do cronograma', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((contexto) => {
    tela = contexto;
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

  it('mantém identificadores únicos e descrições existentes com a edição parada e liberada', () => {
    montar();
    // O auxiliar monta apenas o passo; o motivo normalmente pertence à página que o contém.
    const motivo = document.createElement('p');
    motivo.id = 'motivo-da-acao-em-andamento';
    motivo.textContent = 'Ação em andamento.';
    tela.nativo.appendChild(motivo);
    tela.motivoAtual.set(motivo.id);
    tela.store.salvando.set(true);
    tela.detectar();

    const conferirIds = (): Map<string, Element[]> => {
      const encontrados = new Map<string, Element[]>();
      for (const elemento of tela.nativo.querySelectorAll('[id]')) {
        const lista = encontrados.get(elemento.id) ?? [];
        lista.push(elemento);
        encontrados.set(elemento.id, lista);
      }
      for (const [id, elementos] of encontrados) expect(elementos, `id ${id}`).toHaveLength(1);
      return encontrados;
    };
    const ids = conferirIds();
    const controles = tela.nativo.querySelectorAll(
      'button, input, select, textarea, [role="group"], fieldset',
    );
    let citacoesDoMotivo = 0;
    for (const controle of controles) {
      const descricoes = (controle.getAttribute('aria-describedby') ?? '')
        .trim()
        .split(/\s+/)
        .filter(Boolean);
      for (const id of descricoes)
        expect(ids.get(id) ?? [], `descrição ${id} em ${controle.outerHTML}`).toHaveLength(1);
      if (
        controle.matches('[aria-disabled="true"], [disabled]') &&
        descricoes.includes(motivo.id)
      ) {
        citacoesDoMotivo++;
        expect(ids.get(motivo.id)?.[0].textContent).toBe('Ação em andamento.');
      }
    }
    expect(citacoesDoMotivo).toBeGreaterThan(0);
    tela.store.salvando.set(false);
    tela.motivoAtual.set(null);
    tela.detectar();
    conferirIds();
  });
});
