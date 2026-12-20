import { describe, expect, it } from 'vitest';
import { ID_AVALIACAO } from './cronograma.testing';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';

describe('Motivo das publicações da etapa', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((contexto) => {
    tela = contexto;
  });

  function abrir(): void {
    tela.comFases(ID_AVALIACAO);
    tela.comEtapasEmFases(['AVALIACAO']);
    tela.edicao.acrescentarProdutoNaEtapa(tela.cronograma.etapas.at(0));
    tela.expansao.alternarFase(0);
    tela.expansao.alternarEtapa(0);
    tela.expansao.alternarBloco(0, 'publica');
    tela.detectar();
  }

  function elemento<T extends HTMLElement>(seletor: string): T {
    const encontrado = tela.nativo.querySelector<T>(seletor);
    if (!encontrado) throw new Error(`Elemento ausente: ${seletor}`);
    return encontrado;
  }

  function botao(texto: string): HTMLButtonElement {
    const encontrado = [...tela.nativo.querySelectorAll('button')].find(
      (item) => item.textContent?.trim() === texto,
    );
    if (!encontrado) throw new Error(`Botão ausente: ${texto}`);
    return encontrado;
  }

  it('descreve os controles e recusa os cliques com edição parada', () => {
    abrir();
    tela.motivoAtual.set('motivo-da-acao-em-andamento');
    tela.store.salvando.set(true);
    tela.detectar();
    const etapa = tela.cronograma.etapas.at(0);
    for (const texto of ['Remover publicação', 'Acrescentar publicação']) {
      const controle = botao(texto);
      expect(controle.getAttribute('aria-disabled')).toBe('true');
      expect(controle.disabled).toBe(false);
      expect(controle.getAttribute('aria-describedby')).toBe('motivo-da-acao-em-andamento');
      controle.click();
      expect(etapa.controls.produtos.value).toHaveLength(1);
    }
    for (const nome of ['ato', 'papel']) {
      const controle = elemento<HTMLSelectElement>(`#cr-etapa-${nome}-0-0`);
      expect(controle.disabled).toBe(true);
      expect(controle.getAttribute('aria-describedby')).toBe('motivo-da-acao-em-andamento');
    }
  });

  it('explica que é preciso escolher o ato', () => {
    abrir();
    const papel = elemento<HTMLSelectElement>('#cr-etapa-papel-0-0');
    expect(papel.disabled).toBe(true);
    const id = papel.getAttribute('aria-describedby');
    expect(id).toBeTruthy();
    expect(elemento(`#${id}`).textContent?.trim()).toBe('Escolha o ato antes de escolher o papel.');
  });

  it('aponta para a explicação existente quando o ato não é resultado', () => {
    abrir();
    tela.cronograma.etapas.at(0).controls.produtos.setValue([{ atoCodigo: 'EDITAL', papel: null }]);
    tela.detectar();
    const papel = elemento<HTMLSelectElement>('#cr-etapa-papel-0-0');
    expect(papel.disabled).toBe(true);
    const id = papel.getAttribute('aria-describedby');
    expect(id).toBeTruthy();
    expect(elemento(`#${id}`).textContent?.trim()).toBe(
      'Este ato não é resultado no catálogo, então não recebe papel no ciclo recursal.',
    );
  });

  it('acrescenta e remove publicação quando a edição está liberada', () => {
    abrir();
    const etapa = tela.cronograma.etapas.at(0);
    const acrescentar = botao('Acrescentar publicação');
    expect(acrescentar.getAttribute('aria-disabled')).toBeNull();
    acrescentar.click();
    tela.detectar();
    expect(etapa.controls.produtos.value).toHaveLength(2);
    const remover = botao('Remover publicação');
    expect(remover.getAttribute('aria-disabled')).toBeNull();
    remover.click();
    expect(etapa.controls.produtos.value).toHaveLength(1);
  });

  it('usa ids únicos entre as publicações', () => {
    abrir();
    botao('Acrescentar publicação').click();
    tela.detectar();
    const ids = [...elemento('#cr-etapa-publica-0').querySelectorAll('[id]')].map(
      (item) => item.id,
    );
    expect(new Set(ids).size).toBe(ids.length);
    const descricoes = [0, 1].map((indice) =>
      elemento(`#cr-etapa-papel-0-${indice}`).getAttribute('aria-describedby'),
    );
    expect(descricoes.every(Boolean)).toBe(true);
    expect(new Set(descricoes).size).toBe(2);
  });
});
