import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { OrigemCandidatosCodigo } from '@uniplus/shared-data/selecao';
import { beforeEach, describe, expect, it } from 'vitest';
import { PASSO_FORMULARIO } from '../../processo-seletivo.data';
import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { montarPasso } from './fada.component.testing';

describe('Botão de formulários do FADA', () => {
  let passo: ReturnType<typeof montarPasso>;
  beforeEach(() => {
    TestBed.overrideProvider(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, {
      useValue: signal('motivo-da-pagina'),
    });
    passo = montarPasso();
    passo.store.patchObjectSection('identificacao', {
      origemCandidatos: OrigemCandidatosCodigo.INSCRICAO_PROPRIA,
    });
    passo.componente.escolherAplicacao(true);
    passo.fixture.detectChanges();
  });

  function botao(): HTMLButtonElement {
    const elemento = (passo.fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '#f-fada-ir-formularios',
    );
    expect(elemento).not.toBeNull();
    return elemento as HTMLButtonElement;
  }

  function verificarIndisponibilidade(elemento: HTMLButtonElement): void {
    expect(elemento.disabled).toBe(false);
    expect(elemento.getAttribute('aria-describedby')).toBe('motivo-da-pagina');
    expect(elemento.getAttribute('aria-disabled')).toBe('true');
  }

  it.each(['gravação', 'orquestração'])('mantém foco e impede navegação durante %s', (estado) => {
    if (estado === 'gravação') passo.store.salvando.set(true);
    else passo.store.travamentoDeOrquestracao.set(true);
    expect(passo.store.operacaoEmAndamento()).toBe(true);
    passo.fixture.detectChanges();
    const elemento = botao();
    verificarIndisponibilidade(elemento);
    elemento.focus();
    expect(document.activeElement).toBe(elemento);
    const anterior = passo.store.passoAtual();
    elemento.click();
    expect(document.activeElement).toBe(elemento);
    expect(passo.store.passoAtual()).toBe(anterior);
  });

  function liberarGravacao(): void {
    passo.store.salvando.set(true);
    passo.fixture.detectChanges();
    expect(botao().getAttribute('aria-describedby')).toBe('motivo-da-pagina');
    expect(botao().getAttribute('aria-disabled')).toBe('true');
    passo.store.salvando.set(false);
  }

  it.each(['pendência', 'releitura', 'livre'])(
    'libera navegação após gravação no estado %s',
    (estado) => {
      liberarGravacao();
      if (estado === 'pendência') TestBed.inject(GravacaoDoProcesso)['recursoPendente'].set('fada');
      if (estado === 'releitura') passo.store.releituraPendente.set(true);
      passo.fixture.detectChanges();
      expect(botao().getAttribute('aria-disabled')).toBeNull();
      expect(botao().getAttribute('aria-describedby')).toBeNull();
      botao().click();
      expect(passo.store.passoAtual()).toBe(PASSO_FORMULARIO);
    },
  );
});
