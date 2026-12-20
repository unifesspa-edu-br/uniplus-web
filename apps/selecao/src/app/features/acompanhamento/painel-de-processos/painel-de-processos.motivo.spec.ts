import { beforeEach, describe, expect, it } from 'vitest';

import {
  PROCESSOS_FICTICIOS,
  montarPainel,
  type PainelEmTeste,
} from './painel-de-processos.testing';

describe('Motivo da espera no painel', () => {
  let painel: PainelEmTeste;

  beforeEach(() => {
    painel = montarPainel();
  });

  it('descreve a atualização indisponível com a frase de espera e oculta o spinner', () => {
    painel.entrada('restricao', 'cursor-expirado');
    painel.entrada('carregando', true);
    const botao = painel.host().querySelector('[data-acao="atualizar-lista"]');
    const id = botao?.getAttribute('aria-describedby');
    const motivo = id ? document.getElementById(id) : null;

    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    expect(motivo?.textContent?.trim()).toBe('Carregando processos seletivos…');
    expect(motivo?.querySelector('ui-spinner .spinner')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('aponta todos os cartões para a mesma frase única', () => {
    painel.entrada('processos', PROCESSOS_FICTICIOS);
    painel.entrada('carregando', true);
    const botoes = painel.cartoes().map((cartao) => cartao.querySelector('button'));
    const id = botoes[0]?.getAttribute('aria-describedby');

    expect(id).toBeTruthy();
    expect(botoes.map((botao) => botao?.getAttribute('aria-describedby'))).toEqual(
      PROCESSOS_FICTICIOS.map(() => id),
    );
    expect(document.querySelectorAll(`[id="${id}"]`)).toHaveLength(1);
    expect(document.getElementById(id as string)?.textContent?.trim()).toBe(
      'Carregando processos seletivos…',
    );
  });

  it('retira os atributos e esvazia o status após a carga dos cartões', () => {
    painel.entrada('processos', PROCESSOS_FICTICIOS);
    painel.entrada('carregando', true);
    const botoes = painel.cartoes().map((cartao) => cartao.querySelector('button'));
    expect(botoes[0]?.getAttribute('aria-describedby')).toBeTruthy();
    painel.entrada('carregando', false);

    for (const botao of botoes) {
      expect(botao?.hasAttribute('aria-describedby')).toBe(false);
      expect(botao?.hasAttribute('aria-disabled')).toBe(false);
    }
    expect(painel.regiaoDeStatus()?.textContent?.trim()).toBe('');
  });

  it('retira os atributos da atualização após a carga', () => {
    painel.entrada('restricao', 'cursor-invalido');
    painel.entrada('carregando', true);
    const botao = painel.host().querySelector('[data-acao="atualizar-lista"]');
    expect(botao?.getAttribute('aria-describedby')).toBeTruthy();
    painel.entrada('carregando', false);

    expect(botao?.hasAttribute('aria-describedby')).toBe(false);
    expect(botao?.hasAttribute('aria-disabled')).toBe(false);
    expect(painel.regiaoDeStatus()?.textContent?.trim()).toBe('');
  });

  it('descreve os botões de paginação com a mesma frase de espera', () => {
    painel.entrada('processos', PROCESSOS_FICTICIOS);
    painel.entrada('carregando', true);
    const id = painel.regiaoDeStatus()?.id;
    const anterior = painel.host().querySelector('[data-pager="prev"]');
    const proximo = painel.host().querySelector('[data-pager="next"]');

    expect(id).toBeTruthy();
    expect(anterior?.getAttribute('aria-describedby')).toBe(id);
    expect(proximo?.getAttribute('aria-describedby')).toBe(id);
  });
});
