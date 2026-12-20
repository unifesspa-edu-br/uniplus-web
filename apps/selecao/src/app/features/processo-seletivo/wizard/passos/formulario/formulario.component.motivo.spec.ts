import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import { RemocaoDoFormulario } from './servicos/remocao-do-formulario.service';
import { usarPasso, type ContextoDoPasso } from './formulario-passo.testing';

describe('Motivo da edição parada no formulário', () => {
  let passo: ContextoDoPasso;
  beforeEach(() => {
    TestBed.overrideProvider(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, {
      useValue: signal<string | null>('motivo-da-pagina'),
    });
  });
  usarPasso((contexto) => {
    passo = contexto;
  });

  function botao(): HTMLButtonElement {
    return passo.host.querySelector('#form-0-remover') as HTMLButtonElement;
  }

  function secao(): HTMLElement {
    return passo.host.querySelector('section[aria-labelledby$="-conteudo-titulo"]') as HTMLElement;
  }

  it('explica que a remoção está indisponível durante a gravação', () => {
    passo.store.salvando.set(true);
    passo.fixture.detectChanges();
    expect(botao().getAttribute('aria-disabled')).toBe('true');
  });

  it('mantém a remoção acessível pelo teclado durante a gravação', () => {
    passo.store.salvando.set(true);
    passo.fixture.detectChanges();
    expect(botao().getAttribute('disabled')).toBeNull();
  });

  it('associa a remoção ao motivo durante a gravação', () => {
    passo.store.salvando.set(true);
    passo.fixture.detectChanges();
    expect(botao().getAttribute('aria-describedby')).toBe('motivo-da-pagina');
  });

  it('recusa a remoção e mantém o foco durante a gravação', () => {
    const pedir = vi.spyOn(passo.fixture.debugElement.injector.get(RemocaoDoFormulario), 'pedir');
    const controle = botao();
    controle.focus();
    passo.store.salvando.set(true);
    passo.fixture.detectChanges();
    controle.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(pedir).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(controle);
  });

  function verificarRemocaoIndisponivel(): void {
    const pedir = vi.spyOn(passo.fixture.debugElement.injector.get(RemocaoDoFormulario), 'pedir');
    passo.fixture.detectChanges();
    const controle = botao();
    controle.focus();
    controle.click();
    expect(controle.getAttribute('aria-disabled')).toBe('true');
    expect(controle.getAttribute('aria-describedby')).toBe('motivo-da-pagina');
    expect(pedir).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(controle);
  }

  it('recusa a remoção quando a gravação ficou sem resposta', () => {
    const gravacao = passo.fixture.debugElement.injector.get(GravacaoDoProcesso);
    gravacao['recursoPendente'].set('taxa');
    verificarRemocaoIndisponivel();
  });

  it('recusa a remoção enquanto a releitura está pendente', () => {
    passo.store.releituraPendente.set(true);
    verificarRemocaoIndisponivel();
  });

  it('não informa indisponibilidade na remoção quando a edição está liberada', () => {
    expect(botao().getAttribute('aria-disabled')).toBeNull();
    expect(botao().getAttribute('aria-describedby')).toBeNull();
  });

  it('descreve a seção de conteúdo pelo motivo durante a gravação', () => {
    passo.store.salvando.set(true);
    passo.fixture.detectChanges();
    expect(secao().getAttribute('aria-describedby')).toBe('motivo-da-pagina');
  });

  it('não descreve a seção pelo motivo quando a edição está liberada', () => {
    expect(secao().getAttribute('aria-describedby')).toBeNull();
  });

  it('em consulta não oferece remoção nem cita o motivo da edição', () => {
    passo.store.remoteSnapshot.set({
      situacao: { codigo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO, rotulo: 'Publicado' },
      formularios: [],
      cronogramaFases: [],
    } as never);
    passo.fixture.detectChanges();
    expect(passo.host.querySelectorAll('button[id$="-remover"]').length).toBe(0);
    expect(passo.host.querySelectorAll('[aria-describedby~="motivo-da-pagina"]').length).toBe(0);
  });
});
