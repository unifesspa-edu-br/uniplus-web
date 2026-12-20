import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  PROCESSOS_FICTICIOS,
  montarPainel,
  type PainelEmTeste,
} from './painel-de-processos.testing';

describe('Foco no painel de processos', () => {
  let painel: PainelEmTeste;
  const novaLista = () => PROCESSOS_FICTICIOS.map((processo) => ({ ...processo }));
  async function estabilizar(): Promise<void> {
    await new Promise((resolver) => setTimeout(resolver));
    await painel.fixture.whenStable();
    painel.fixture.detectChanges();
  }

  beforeEach(() => {
    painel = montarPainel();
    document.body.append(painel.host());
    painel.entrada('processos', PROCESSOS_FICTICIOS);
    painel.entrada('temAnterior', true);
    painel.entrada('temProxima', true);
  });

  afterEach(() => painel.host().remove());

  it.each([
    [
      'abrir acompanhamento',
      `[aria-label="Abrir acompanhamento de ${PROCESSOS_FICTICIOS[0].nome}"]`,
    ],
    ['Próximo', '[data-pager="next"]'],
    ['Anterior', '[data-pager="prev"]'],
  ])('preserva o elemento e o foco em %s ao atualizar a lista', (_nome, seletor) => {
    const botao = painel.host().querySelector<HTMLButtonElement>(seletor);
    expect(botao).not.toBeNull();
    botao?.focus();
    expect(document.activeElement).toBe(botao);
    painel.entrada('carregando', true);
    painel.entrada('processos', novaLista());
    painel.entrada('carregando', false);
    expect(botao?.isConnected).toBe(true);
    expect(painel.host().querySelector(seletor)).toBe(botao);
    expect(document.activeElement).toBe(botao);
  });

  it('leva o foco ao título após atualizar uma lista com cursor expirado', async () => {
    painel.entrada('restricao', 'cursor-expirado');
    const botao = painel.botao('Atualizar lista');
    expect(botao).toBeDefined();
    painel.componente.atualizarLista.subscribe(() => painel.entrada('carregando', true));
    botao?.focus();
    expect(document.activeElement).toBe(botao);
    botao?.click();
    painel.entrada('restricao', null);
    painel.entrada('processos', novaLista());
    painel.entrada('carregando', false);
    await estabilizar();
    expect(document.activeElement).toBe(painel.host().querySelector('h1'));
  });
});
