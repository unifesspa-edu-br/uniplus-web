import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FundamentoIsencao, SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import { montarPagamento, problema, ROTA_TAXA, tick } from './pagamento.testing';

describe('Motivo da edição parada no pagamento', () => {
  let passo: Awaited<ReturnType<typeof montarPagamento>>;
  beforeEach(async () => {
    TestBed.overrideProvider(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, {
      useValue: signal<string | null>('motivo-da-pagina'),
    });
    passo = await montarPagamento();
    passo.store.patchObjectSection('pagamento', { cobra: true, valor: '10', fundamentos: [] });
    passo.detectar();
  });
  afterEach(() => passo.controller.verify());

  function descricoes(): (string | null)[] {
    return ['fieldset', '#f-valor-taxa', 'div[role="group"]'].map(
      (seletor) => passo.host.querySelector(seletor)?.getAttribute('aria-describedby') ?? null,
    );
  }

  function verificarControles(desabilitados: boolean): void {
    const radios = passo.host.querySelectorAll<HTMLInputElement>('input[type="radio"]');
    const caixas = passo.host.querySelectorAll<HTMLInputElement>('input[type="checkbox"]');
    const valor = passo.host.querySelector<HTMLInputElement>('#f-valor-taxa');
    expect(radios).toHaveLength(2);
    expect(caixas.length).toBeGreaterThan(0);
    expect(valor?.disabled).toBe(desabilitados);
    for (const controle of [...radios, ...caixas]) {
      expect(controle.disabled).toBe(desabilitados);
    }
  }

  function verificarMotivo(): void {
    passo.detectar();
    expect(descricoes()).toEqual([
      'motivo-da-pagina',
      'motivo-da-pagina f-valor-taxa-hint',
      'motivo-da-pagina f-fundamentos-hint recusa-fundamentos',
    ]);
  }

  it('descreve os controles pelo motivo primeiro durante a gravação', () => {
    passo.store.salvando.set(true);
    verificarMotivo();
    verificarControles(true);
  });
  it('descreve os controles pelo motivo quando a gravação ficou sem resposta', () => {
    TestBed.inject(GravacaoDoProcesso)['recursoPendente'].set('taxa');
    verificarMotivo();
    verificarControles(true);
  });
  it('libera os controles e remove o motivo após recusa da gravação', async () => {
    passo.store.patchObjectSection('pagamento', {
      fundamentos: [FundamentoIsencao.CADASTRO_UNICO],
    });
    const passoInicial = passo.store.passoAtual();
    const promessa = passo.componente.persistir();
    await tick();
    verificarMotivo();
    verificarControles(true);
    const recusa = problema(422, 'qualquer', 'Declaração recusada');
    passo.controller.expectOne(ROTA_TAXA).flush(recusa.body, recusa.opts);
    expect((await promessa).valid).toBe(false);
    passo.detectar();
    expect(passo.store.passoAtual()).toBe(passoInicial);
    expect(descricoes()).toEqual([
      null,
      'f-valor-taxa-hint',
      'f-fundamentos-hint recusa-fundamentos',
    ]);
    verificarControles(false);
  });
  it('descreve os controles pelo motivo durante a releitura', () => {
    passo.store.releituraPendente.set(true);
    verificarMotivo();
    verificarControles(true);
  });
  it('preserva as descrições anteriores com a edição liberada', () => {
    verificarControles(false);
    expect(descricoes()).toEqual([
      null,
      'f-valor-taxa-hint',
      'f-fundamentos-hint recusa-fundamentos',
    ]);
  });
  it('ordena motivo, dica, erro e recusas quando há erros e recusas', () => {
    passo.store.salvando.set(true);
    passo.componente.recusas.set(
      new Map([
        ['cobra', ['Cobrança recusada.']],
        ['valor', ['Valor recusado.']],
        ['fundamentos', ['Fundamento recusado.']],
      ]),
    );
    passo.componente.fundamentosInvalidos.set(true);
    passo.detectar();
    expect(descricoes()).toEqual([
      'motivo-da-pagina recusa-cobra',
      'motivo-da-pagina f-valor-taxa-hint recusa-valor',
      'motivo-da-pagina f-fundamentos-hint f-fundamentos-erro recusa-fundamentos',
    ]);
  });
  it('não cita o motivo na consulta', () => {
    passo.store.remoteSnapshot.set({
      situacao: { codigo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO, rotulo: 'Publicado' },
    } as never);
    passo.detectar();
    expect(passo.host.querySelector('[aria-describedby~="motivo-da-pagina"]')).toBeNull();
  });
});
