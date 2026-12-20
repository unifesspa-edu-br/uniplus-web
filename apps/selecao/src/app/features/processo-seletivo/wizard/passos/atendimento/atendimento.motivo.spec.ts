import { signal } from '@angular/core';
import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { AtendimentoPassoComponent } from './atendimento.component';
import { montarPassoDeAtendimento, PCD_ID } from './atendimento.component.testing';

describe('Motivo da indisponibilidade no atendimento', () => {
  let fixture: ComponentFixture<AtendimentoPassoComponent>;
  let store: ProcessoSeletivoStore;
  let controller: HttpTestingController;
  let host: HTMLElement;

  beforeEach(async () => {
    TestBed.overrideProvider(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, {
      useValue: signal('motivo-da-pagina'),
    });
    ({ fixture, store, controller } = await montarPassoDeAtendimento());
    host = fixture.nativeElement as HTMLElement;
    document.body.append(host);
    store.patchObjectSection('atendimento', {
      condicoes: [
        { id: PCD_ID, codigo: 'PCD', nome: 'Pessoa com deficiência' },
        { id: 'antiga', codigo: 'ANTIGA', nome: 'Condição antiga' },
      ],
      recursos: [{ id: 'antigo', nome: 'Recurso antigo' }],
      tiposDeficiencia: [{ id: 'antigo', nome: 'Tipo antigo' }],
    });
    fixture.detectChanges();
  });
  afterEach(() => {
    host.remove();
    controller.verify();
  });

  function caixas(): HTMLInputElement[] {
    return [...host.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')];
  }
  function conferirMotivo(id: string): void {
    fixture.detectChanges();
    expect(caixas()).toHaveLength(6);
    for (const caixa of caixas())
      expect(caixa.getAttribute('aria-describedby')?.split(' ')[0]).toBe(id);
  }
  it('descreve todas as caixas pelo motivo da página durante gravação', () => {
    store.salvando.set(true);
    conferirMotivo('motivo-da-pagina');
  });
  it('descreve todas as caixas pelo carregamento dos cadastros', () => {
    fixture.componentInstance.catalogos.carregando.set(true);
    conferirMotivo('atend-aviso-carregando');
  });
  it('descreve todas as caixas pela falha dos cadastros', () => {
    fixture.componentInstance.catalogos.erro.set('Falha');
    conferirMotivo('atend-aviso-erro-do-catalogo');
  });
  it('prioriza edição parada, depois carregamento e por fim erro', () => {
    store.salvando.set(true);
    fixture.componentInstance.catalogos.carregando.set(true);
    fixture.componentInstance.catalogos.erro.set('Falha');
    conferirMotivo('motivo-da-pagina');
    store.salvando.set(false);
    conferirMotivo('atend-aviso-carregando');
    fixture.componentInstance.catalogos.carregando.set(false);
    conferirMotivo('atend-aviso-erro-do-catalogo');
  });
  function prepararRecusas(): void {
    fixture.componentInstance.recusas.set(
      new Map([
        ['condicaoids', ['Erro']],
        ['recursoids', ['Erro']],
        ['tipodeficienciaids', ['Erro']],
      ]),
    );
    fixture.detectChanges();
  }
  function descricoesDasCaixas(): (string | null)[] {
    return caixas().map((caixa) => caixa.getAttribute('aria-describedby'));
  }
  it('mantém motivo antes das recusas em todas as caixas bloqueadas', () => {
    store.salvando.set(true);
    prepararRecusas();
    expect(descricoesDasCaixas()).toEqual([
      'motivo-da-pagina recusa-condicaoids',
      'motivo-da-pagina recusa-condicaoids',
      'motivo-da-pagina recusa-condicaoids',
      'motivo-da-pagina recusa-tipodeficienciaids',
      'motivo-da-pagina recusa-recursoids',
      'motivo-da-pagina recusa-recursoids',
    ]);
  });
  it('mantém as descrições anteriores sem motivo ativo', () => {
    prepararRecusas();
    expect(descricoesDasCaixas()).toEqual([
      'recusa-condicaoids',
      'recusa-condicaoids',
      'recusa-condicaoids',
      'recusa-tipodeficienciaids',
      'recusa-recursoids',
      'recusa-recursoids',
    ]);
  });
  it('descreve as caixas quando a gravação fica sem resposta', () => {
    fixture.debugElement.injector.get(GravacaoDoProcesso)['recursoPendente'].set('taxa');
    conferirMotivo('motivo-da-pagina');
  });
  it('descreve as caixas enquanto a releitura está pendente', () => {
    store.releituraPendente.set(true);
    conferirMotivo('motivo-da-pagina');
  });
  function ativarBloqueio(estado: string): void {
    if (estado === 'salvando') store.salvando.set(true);
    if (estado === 'carregando') fixture.componentInstance.catalogos.carregando.set(true);
    if (estado === 'erro') fixture.componentInstance.catalogos.erro.set('Falha');
    fixture.detectChanges();
  }
  function desativarBloqueios(): void {
    store.salvando.set(false);
    fixture.componentInstance.catalogos.carregando.set(false);
    fixture.componentInstance.catalogos.erro.set(null);
    fixture.detectChanges();
  }
  function conferirBotaoIndisponivel(botao: HTMLButtonElement, id: string, antes: string): void {
    botao.focus();
    botao.click();
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.getAttribute('aria-describedby')).toBe(id);
    expect(botao.disabled).toBe(false);
    expect(JSON.stringify(store.draft().atendimento)).toBe(antes);
    expect(document.activeElement).toBe(botao);
  }
  it.each([
    ['atend-cond-removida', 'salvando', 'motivo-da-pagina'],
    ['atend-tipo-removido', 'salvando', 'motivo-da-pagina'],
    ['atend-rec-removido', 'salvando', 'motivo-da-pagina'],
    ...['atend-cond-removida', 'atend-tipo-removido', 'atend-rec-removido'].flatMap((prefixo) => [
      [prefixo, 'carregando', 'atend-aviso-carregando'],
      [prefixo, 'erro', 'atend-aviso-erro-do-catalogo'],
    ]),
  ])('guarda a remoção %s durante %s e preserva o foco', (prefixo, estado, id) => {
    ativarBloqueio(estado);
    const botao = host.querySelector<HTMLButtonElement>(`#${prefixo}-0`);
    expect(botao).not.toBeNull();
    if (!botao) return;
    const antes = JSON.stringify(store.draft().atendimento);
    conferirBotaoIndisponivel(botao, id, antes);
    desativarBloqueios();
    botao.click();
    expect(JSON.stringify(store.draft().atendimento)).not.toBe(antes);
  });
});
