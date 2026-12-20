import { HttpHeaders } from '@angular/common/http';
import { WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { apiFailure } from '@uniplus/shared-core/http';
import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import {
  CenarioDaRevisao,
  criarProcesso,
  flushProntidaoVerde,
  montarOCenario,
} from './revisao.testing';

describe('Motivo da indisponibilidade do ato', () => {
  let cenario: CenarioDaRevisao;
  let motivo: WritableSignal<string | null>;

  beforeEach(async () => {
    cenario = await montarOCenario();
    motivo = TestBed.inject(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO) as WritableSignal<string | null>;
    await criarProcesso(cenario);
    await flushProntidaoVerde(cenario);
  });

  function grupos(): HTMLElement[] {
    const tela = cenario.fixture.nativeElement as HTMLElement;
    return ['Dados do ato', 'Período de inscrição'].map((nome) => {
      const grupo = tela.querySelector<HTMLElement>(`[aria-label="${nome}"]`);
      if (!grupo) throw new Error(`Grupo ausente: ${nome}`);
      return grupo;
    });
  }

  function conferir(descricao: string | null, desabilitado: boolean): void {
    cenario.fixture.detectChanges();
    for (const grupo of grupos()) {
      expect(grupo.getAttribute('aria-describedby')).toBe(descricao);
      const campos = grupo.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select');
      expect(campos.length).toBeGreaterThan(0);
      for (const campo of campos) expect(campo.disabled).toBe(desabilitado);
    }
  }

  it('descreve os grupos durante a gravação', () => {
    motivo.set('motivo-edicao');
    cenario.store.salvando.set(true);
    conferir('motivo-edicao', true);
  });

  it('descreve os grupos quando a gravação está sem resposta', async () => {
    motivo.set('motivo-edicao');
    const falha = apiFailure(
      {
        type: 'about:blank',
        title: 'Erro de rede',
        status: 0,
        code: 'uniplus.client.network_error',
        traceId: 'teste',
      },
      0,
      new HttpHeaders(),
    );
    const resultado = await TestBed.inject(GravacaoDoProcesso).gravarPasso(
      'etapas',
      [],
      () => of(falha),
      'Cronograma',
    );
    expect(resultado).toMatchObject({ inconclusiva: true });
    conferir('motivo-edicao', true);
  });

  it('descreve os grupos enquanto a releitura está pendente', () => {
    motivo.set('motivo-edicao');
    cenario.store.releituraPendente.set(true);
    conferir('motivo-edicao', true);
  });

  it('não descreve os grupos quando a edição está liberada', () => {
    motivo.set('aviso-etapas');
    conferir(null, false);
  });

  it('mantém os campos desabilitados quando não há motivo informado', () => {
    motivo.set(null);
    cenario.store.salvando.set(true);
    conferir(null, true);
  });
});
