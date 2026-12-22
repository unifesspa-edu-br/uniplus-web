import { ApplicationRef } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';

import { provideTiposDeDecisaoDaApi } from '../../../shared/decisoes-da-fase-ou-etapa/tipos-de-decisao-da-api.testing';
import {
  FORA_DO_PRAZO_NO_CADASTRO,
  PROBLEMA_JSON,
  ROTA_DA_ESCOLHA_DO_PROCESSO,
  ROTA_DO_CADASTRO,
  SEM_RESULTADO_NO_CADASTRO,
  corpoDoProblema,
  escolhidoPeloProcesso,
  esperar,
  montarOStoreDosMotivos,
  rotaDoMotivoNaFase,
  type Montagem,
  type OpcoesDaMontagem,
} from '../motivos/motivos-da-fase.testing';
import { MotivosDaFaseComponent } from './motivos-da-fase.component';

const CADASTRO = [SEM_RESULTADO_NO_CADASTRO, FORA_DO_PRAZO_NO_CADASTRO];

let montagem: Montagem;
let tela: ComponentFixture<MotivosDaFaseComponent>;

afterEach(() => montagem.controller.verify());

async function assentar(): Promise<void> {
  tela.detectChanges();
  TestBed.inject(ApplicationRef).tick();
  await esperar();
}

/** A seção montada no documento, com o servidor já tendo respondido às duas leituras. */
async function montarASecao(
  opcoes: OpcoesDaMontagem = {},
  escolhidos = [escolhidoPeloProcesso(SEM_RESULTADO_NO_CADASTRO)],
): Promise<void> {
  montagem = montarOStoreDosMotivos(
    { tiposDeclarados: ['HOMOLOGACAO_DAS_INSCRICOES'], ...opcoes },
    [provideTiposDeDecisaoDaApi()],
  );
  tela = TestBed.createComponent(MotivosDaFaseComponent);
  document.body.appendChild(tela.nativeElement);
  await assentar();
  montagem.controller.expectOne((req) => req.url === ROTA_DO_CADASTRO).flush(CADASTRO);
  montagem.controller.expectOne(ROTA_DA_ESCOLHA_DO_PROCESSO).flush(escolhidos);
  await assentar();
}

const elemento = (): HTMLElement => tela.nativeElement;
const caixa = (codigo: string): HTMLInputElement =>
  elemento().querySelector(
    `#fase-HOMOLOGACAO_INSCRICOES-motivos-HOMOLOGACAO_DAS_INSCRICOES-${codigo}`,
  ) as HTMLInputElement;

const base = 'fase-HOMOLOGACAO_INSCRICOES-motivos';
function conferirAviso(sufixo: string): void {
  const id = `${base}-${sufixo}`;
  const grupos = elemento().querySelectorAll('fieldset');
  expect(grupos.length).toBeGreaterThan(0);
  for (const grupo of grupos) expect(grupo.getAttribute('aria-describedby')).toBe(id);
  expect(elemento().querySelectorAll(`[id="${id}"]`)).toHaveLength(1);
  const caixas = elemento().querySelectorAll('input[type="checkbox"]');
  expect(caixas.length).toBeGreaterThan(0);
  for (const caixa of caixas) {
    expect(caixa.getAttribute('aria-describedby')?.split(' ')).toContain(id);
  }
}

describe('MotivosDaFaseComponent: aviso do bloqueio', () => {
  it('aponta para o aviso de cronograma uma única vez', async () => {
    await montarASecao({ faseGravada: false });
    conferirAviso('aguarda-o-cronograma');
  });

  it('aponta para o aviso de gravação e o remove depois da releitura', async () => {
    await montarASecao();
    caixa('FORA_DO_PRAZO').click();
    await assentar();
    conferirAviso('gravando-o-motivo');
    montagem.controller
      .expectOne(rotaDoMotivoNaFase(FORA_DO_PRAZO_NO_CADASTRO.id))
      .flush(null, { status: 204, statusText: 'No Content' });
    await esperar();
    montagem.controller.expectOne(ROTA_DA_ESCOLHA_DO_PROCESSO).flush([]);
    await assentar();
    expect(elemento().querySelector(`#${base}-gravando-o-motivo`)).toBeNull();
    expect(elemento().querySelector('fieldset')?.hasAttribute('aria-describedby')).toBe(false);
    for (const caixa of elemento().querySelectorAll('input[type="checkbox"]')) {
      expect(caixa.getAttribute('aria-describedby')?.split(' ') ?? []).not.toContain(
        `${base}-gravando-o-motivo`,
      );
    }
  });

  it('aponta para a mensagem da falha de releitura', async () => {
    await montarASecao();
    const leitura = montagem.doProcesso.reler();
    montagem.controller
      .expectOne(ROTA_DA_ESCOLHA_DO_PROCESSO)
      .flush(null, { status: 500, statusText: 'Erro' });
    await leitura;
    await assentar();
    conferirAviso('falha-da-leitura');
    expect(
      elemento().querySelector(`ui-falha-de-leitura #${base}-falha-da-leitura`),
    ).not.toBeNull();
  });

  it('mantém a recusa e a tentativa sem citá-las como aviso do bloqueio', async () => {
    await montarASecao();
    caixa('FORA_DO_PRAZO').click();
    montagem.controller
      .expectOne(rotaDoMotivoNaFase(FORA_DO_PRAZO_NO_CADASTRO.id))
      .flush(corpoDoProblema(503, 'uniplus.concorrencia.espera_esgotada'), {
        status: 503,
        statusText: 'Indisponível',
        headers: PROBLEMA_JSON,
      });
    await esperar();
    montagem.controller.expectOne(ROTA_DA_ESCOLHA_DO_PROCESSO).flush([]);
    await assentar();
    const alerta = elemento().querySelector('[role="alert"]');
    expect(alerta?.textContent).toContain('A escolha do motivo foi recusada.');
    expect(alerta?.querySelector('button')?.textContent).toContain('Tentar de novo');
    for (const grupo of elemento().querySelectorAll('fieldset')) {
      expect(grupo.getAttribute('aria-describedby')).toBeNull();
    }
  });
});
