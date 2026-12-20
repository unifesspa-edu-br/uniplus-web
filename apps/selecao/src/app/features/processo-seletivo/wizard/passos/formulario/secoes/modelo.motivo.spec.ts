import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { type ContextoDoPasso, MODELOS, usarPasso } from '../formulario-passo.testing';

describe('Motivos para aplicar modelo', () => {
  let passo: ContextoDoPasso;
  beforeEach(() => {
    TestBed.overrideProvider(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, {
      useValue: signal('motivo-da-pagina'),
    });
  });
  usarPasso((contexto) => {
    passo = contexto;
    passo.comModelosCarregados();
  });

  function elemento(id: string): HTMLElement {
    return passo.host.querySelector(`#form-0-${id}`) as HTMLElement;
  }
  function escolher(): void {
    passo.servicoDeModelos().escolher('INSCRICAO', MODELOS[0].id);
    passo.fixture.detectChanges();
  }

  it('explica a falta de escolha e mantém o botão no teclado', () => {
    const botao = elemento('aplicar-modelo');
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.getAttribute('disabled')).toBeNull();
    const ids = botao.getAttribute('aria-describedby')?.split(' ');
    expect(ids).toEqual(['form-0-modelo-ausente', 'form-0-modelo-ajuda']);
    const id = ids?.[0];
    expect(passo.host.querySelector(`span.sr-only[id="${id}"]`)?.textContent?.trim()).toBe(
      'Escolha o modelo antes de aplicá-lo.',
    );
  });
  it('aponta a ajuda existente quando o processo ainda não foi criado', () => {
    escolher();
    passo.store.processoSeletivoId.set(null);
    passo.fixture.detectChanges();
    expect(elemento('aplicar-modelo').getAttribute('aria-disabled')).toBe('true');
    expect(elemento('aplicar-modelo').getAttribute('aria-describedby')).toBe('form-0-modelo-ajuda');
    expect(elemento('modelo-ajuda').textContent).toContain(
      'O modelo só pode ser aplicado depois que o processo for criado',
    );
  });
  it('não pede a aplicação ao clicar no botão indisponível', () => {
    const pedir = vi.spyOn(passo.servicoDeModelos(), 'pedir');
    elemento('aplicar-modelo').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(pedir).not.toHaveBeenCalled();
  });
  it('prioriza o motivo da página no botão e no seletor durante a parada', () => {
    passo.store.salvando.set(true);
    passo.fixture.detectChanges();
    expect(elemento('aplicar-modelo').getAttribute('aria-disabled')).toBe('true');
    expect(elemento('aplicar-modelo').getAttribute('aria-describedby')?.split(' ')).toEqual([
      'motivo-da-pagina',
      'form-0-modelo-ausente',
      'form-0-modelo-ajuda',
    ]);
    expect(elemento('modelo').getAttribute('aria-describedby')).toBe(
      'motivo-da-pagina form-0-modelo-ajuda',
    );
  });
  it('não indica indisponibilidade quando tudo está liberado', () => {
    escolher();
    expect(elemento('aplicar-modelo').getAttribute('aria-disabled')).toBeNull();
  });
  it('recusa aplicar modelo antes da criação do processo', () => {
    escolher();
    passo.store.processoSeletivoId.set(null);
    passo.fixture.detectChanges();
    const pedir = vi.spyOn(passo.servicoDeModelos(), 'pedir');
    elemento('aplicar-modelo').click();
    expect(pedir).not.toHaveBeenCalled();
  });
  it('recusa aplicar modelo durante a parada da edição', () => {
    escolher();
    passo.store.salvando.set(true);
    passo.fixture.detectChanges();
    const pedir = vi.spyOn(passo.servicoDeModelos(), 'pedir');
    elemento('aplicar-modelo').click();
    expect(pedir).not.toHaveBeenCalled();
  });
  it('mantém o foco ao clicar no botão indisponível', () => {
    const botao = elemento('aplicar-modelo');
    botao.focus();
    botao.click();
    expect(document.activeElement).toBe(botao);
  });
  it('associa resumo e ajuda antes da criação do processo', () => {
    escolher();
    passo.servicoDeModelos().resumos.set(new Map([['INSCRICAO', ['Modelo aplicado.']]]));
    passo.store.processoSeletivoId.set(null);
    passo.fixture.detectChanges();
    expect(elemento('aplicar-modelo').getAttribute('aria-describedby')?.split(' ')).toEqual([
      'form-0-resumo-modelo',
      'form-0-modelo-ajuda',
    ]);
  });
  it('associa o resumo sem a ajuda quando o processo existe', () => {
    escolher();
    passo.servicoDeModelos().resumos.set(new Map([['INSCRICAO', ['Modelo aplicado.']]]));
    passo.fixture.detectChanges();
    const ids = elemento('aplicar-modelo').getAttribute('aria-describedby')?.split(' ');
    expect(ids).toEqual(['form-0-resumo-modelo']);
  });
});
