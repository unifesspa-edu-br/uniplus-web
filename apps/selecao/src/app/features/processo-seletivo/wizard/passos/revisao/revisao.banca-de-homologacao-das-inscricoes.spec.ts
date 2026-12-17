import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PASSOS } from '../../processo-seletivo.data';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { nomeDoPasso } from './destino-das-pendencias';
import { RevisaoPassoComponent } from './revisao.component';
import {
  CONFORMIDADE_LEGAL_VERDE,
  PROCESSO_ID,
  ROTA_CONFORMIDADE,
  ROTA_CONFORMIDADE_LEGAL,
  CenarioDaRevisao,
  criarProcesso,
  flushMicrotasks,
  montarOCenario,
  prepararCamposLocais,
} from './revisao.testing';

/** Pendências que a API aponta quando falta a fase ou a banca da homologação das inscrições. */
const PENDENCIAS = [
  {
    codigo: 'cronograma_homologacao_das_inscricoes_exigida',
    mensagem: 'Cronograma: o processo tem a fase que homologa as inscrições',
  },
  {
    codigo: 'cronograma_homologacao_das_inscricoes_com_banca',
    mensagem:
      'Cronograma: toda fase que homologa as inscrições tem a banca de homologação das inscrições, nela ou nas etapas dela',
  },
] as const;

describe('RevisaoPassoComponent — fase e banca da homologação das inscrições', () => {
  let cenario: CenarioDaRevisao;
  let fixture: ComponentFixture<RevisaoPassoComponent>;
  let componente: RevisaoPassoComponent;
  let store: ProcessoSeletivoStore;
  let controller: HttpTestingController;

  beforeEach(async () => {
    cenario = await montarOCenario();
    ({ fixture, componente, store, controller } = cenario);
    prepararCamposLocais(cenario);
    await criarProcesso(cenario);
    controller.expectOne(ROTA_CONFORMIDADE).flush({
      processoSeletivoId: PROCESSO_ID,
      avisos: [],
      itens: PENDENCIAS.map((item) => ({ ...item, dimensao: 'cronograma', ok: false })),
    });
    controller
      .expectOne((req) => req.url === ROTA_CONFORMIDADE_LEGAL)
      .flush(CONFORMIDADE_LEGAL_VERDE);
    await flushMicrotasks();
    fixture.detectChanges();
  });

  afterEach(() => controller.verify());

  const itens = (): HTMLElement[] =>
    Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('.revisao-item'),
    );

  it.each(PENDENCIAS)('mostra em português a pendência $codigo', ({ mensagem }) => {
    expect(itens().some((item) => item.textContent?.includes(mensagem))).toBe(true);
  });

  it('impede a publicação e leva ao passo Cronograma', () => {
    expect(componente.validar().valid).toBe(false);

    const item = itens().find((i) => i.textContent?.includes(PENDENCIAS[1].mensagem));
    const botao = item?.querySelector<HTMLButtonElement>('.revisao-item__ir');
    expect(botao?.textContent?.trim()).toBe(`Ir para ${nomeDoPasso('Cronograma')}`);
    botao?.click();
    expect(PASSOS[store.passoAtual()].rotulo).toBe('Cronograma');
  });
});
