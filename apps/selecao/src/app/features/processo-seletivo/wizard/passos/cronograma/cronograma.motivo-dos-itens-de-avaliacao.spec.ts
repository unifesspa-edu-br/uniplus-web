import { describe, expect, it } from 'vitest';
import { ID_AVALIACAO } from './cronograma.testing';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';

describe('Motivo nos itens de avaliação e na escala', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((contexto) => {
    tela = contexto;
  });

  function elemento(seletor: string): HTMLElement {
    const encontrado = tela.nativo.querySelector<HTMLElement>(seletor);
    if (!encontrado) throw new Error(`Elemento ausente: ${seletor}`);
    return encontrado;
  }

  function abrir(): void {
    tela.comFases(ID_AVALIACAO);
    tela.comEtapasEmFases(['AVALIACAO']);
    const etapa = tela.cronograma.etapas.at(0);
    tela.edicao.escolherCarater(etapa, 'CLASSIFICATORIA');
    etapa.controls.notaMaxima.setValue('10');
    tela.edicao.escolherFormaDeAvaliacao(etapa, 'HUMANA');
    tela.expansao.alternarFase(0);
    tela.expansao.alternarEtapa(0);
    tela.detectar();
    elemento('#cr-etapa-0-item-acrescentar').click();
    tela.detectar();
    elemento('#cr-etapa-0-nivel-acrescentar').click();
    tela.detectar();
  }

  function bloquear(): void {
    tela.motivoAtual.set('motivo-da-acao-em-andamento');
    tela.store.salvando.set(true);
    tela.detectar();
  }

  function botoes(): HTMLElement[] {
    return [
      '#cr-etapa-0-item-acrescentar',
      'button[aria-label^="Remover o item"]',
      '#cr-etapa-0-nivel-acrescentar',
      'button[aria-label^="Remover o nível"]',
      '#cr-etapa-0-nivel-acrescentar + button',
    ].map(elemento);
  }

  function grupos(): HTMLElement[] {
    return [...elemento('sel-itens-de-avaliacao-da-etapa').querySelectorAll('fieldset')].filter(
      (grupo) =>
        ['Itens de avaliação', 'Escala de atendimento'].includes(
          grupo.querySelector('legend')?.textContent?.trim() ?? '',
        ),
    );
  }

  it('descreve os botões e recusa suas ações com a edição parada', () => {
    abrir();
    bloquear();
    const controles = tela.cronograma.etapas.at(0).controls;
    const itens = controles.itensDeAvaliacao.value;
    const niveis = controles.escalaDeAtendimento.value;
    for (const botao of botoes()) {
      expect(botao.getAttribute('aria-disabled')).toBe('true');
      expect(botao.hasAttribute('disabled')).toBe(false);
      expect(botao.getAttribute('aria-describedby')).toContain('motivo-da-acao-em-andamento');
      botao.click();
      tela.detectar();
      expect(controles.itensDeAvaliacao.value).toEqual(itens);
      expect(controles.escalaDeAtendimento.value).toEqual(niveis);
    }
  });

  it('mantém campos desabilitados e descreve os grupos com a ajuda e o motivo', () => {
    abrir();
    const campos = ['item-0-rotulo', 'item-0-pontuacao', 'nivel-0-rotulo', 'nivel-0-percentual'];
    const encontrados = grupos();
    expect(encontrados).toHaveLength(2);
    const descricoes = encontrados.map(
      (grupo) => grupo.getAttribute('aria-describedby')?.split(' ') ?? [],
    );
    bloquear();
    for (const campo of campos) {
      const entrada = elemento('#cr-etapa-0-' + campo) as HTMLInputElement;
      expect(entrada.disabled).toBe(true);
      expect(entrada.getAttribute('aria-describedby') ?? '').not.toContain(
        'motivo-da-acao-em-andamento',
      );
    }
    encontrados.forEach((grupo, indice) => {
      const descricao = grupo.getAttribute('aria-describedby')?.split(' ') ?? [];
      expect(descricao).toContain('motivo-da-acao-em-andamento');
      for (const id of descricoes[indice]) expect(descricao).toContain(id);
    });
  });

  it('permite acrescentar e remover item quando a edição está liberada', () => {
    abrir();
    for (const botao of botoes()) expect(botao.hasAttribute('aria-disabled')).toBe(false);
    for (const grupo of grupos())
      expect(grupo.getAttribute('aria-describedby') ?? '').not.toContain(
        'motivo-da-acao-em-andamento',
      );
    const itens = tela.cronograma.etapas.at(0).controls.itensDeAvaliacao;
    elemento('#cr-etapa-0-item-acrescentar').click();
    tela.detectar();
    expect(itens.value).toHaveLength(2);
    elemento('button[aria-label="Remover o item Item 2"]').click();
    tela.detectar();
    expect(itens.value).toHaveLength(1);
  });

  it('não repete ids no componente', () => {
    abrir();
    const ids = [...elemento('sel-itens-de-avaliacao-da-etapa').querySelectorAll('[id]')].map(
      (no) => no.id,
    );
    expect(new Set(ids).size).toBe(ids.length);
  });
});
