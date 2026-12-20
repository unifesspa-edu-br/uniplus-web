import { afterEach, describe, expect, it } from 'vitest';
import { ID_INSCRICAO } from './cronograma.testing';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';

describe('Motivos das etapas sem fase e da convenção', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((contexto) => {
    tela = contexto;
  });
  afterEach(() => tela.nativo.remove());

  function abrir(): void {
    tela.comFases(ID_INSCRICAO);
    tela.comUmaEtapa();
    tela.detectar();
  }

  function botoes(): HTMLButtonElement[] {
    return Array.from(tela.nativo.querySelectorAll<HTMLButtonElement>('sel-etapas-orfas button'));
  }

  function bloquear(): void {
    tela.motivoAtual.set('motivo-da-acao-em-andamento');
    tela.store.salvando.set(true);
    tela.detectar();
  }

  it('explica e recusa a remoção com edição parada', () => {
    abrir();
    bloquear();
    expect(botoes()).toHaveLength(2);
    for (const botao of botoes()) {
      expect(botao.getAttribute('aria-disabled')).toBe('true');
      expect(botao.hasAttribute('disabled')).toBe(false);
      expect(botao.getAttribute('aria-describedby')).toContain('motivo-da-acao-em-andamento');
      botao.click();
    }
    expect(tela.cronograma.etapas.length).toBe(1);
  });

  it.each([0, 1])('permite a remoção pelo botão %i com edição liberada', (indice) => {
    abrir();
    expect(botoes()).toHaveLength(2);
    expect(botoes()[indice].hasAttribute('aria-disabled')).toBe(false);
    botoes()[indice].click();
    expect(tela.cronograma.etapas.length).toBe(0);
  });

  it('descreve a convenção nos dois estados', async () => {
    abrir();
    const select = tela.nativo.querySelector<HTMLSelectElement>('#cr-algoritmo-contagem');
    if (!select) throw new Error('Convenção de contagem ausente');
    expect(select.disabled).toBe(false);
    expect(select.getAttribute('aria-describedby')).toBe('cr-algoritmo-ajuda');
    bloquear();
    await tela.proximoPasso();
    expect(select.disabled).toBe(true);
    expect(select.getAttribute('aria-describedby')).toBe(
      'cr-algoritmo-ajuda motivo-da-acao-em-andamento',
    );
  });

  it.each([false, true])('não repete ids com edição parada: %s', (parada) => {
    abrir();
    if (parada) bloquear();
    const elementos = tela.nativo.querySelectorAll(
      'sel-etapas-orfas [id], sel-convencao-de-contagem [id]',
    );
    const ids = Array.from(elementos, (elemento) => elemento.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
