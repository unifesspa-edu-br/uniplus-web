import { ApplicationRef } from '@angular/core';
import type { TestRequest } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { provideTiposDeDecisaoDaApi } from '../../../shared/decisoes-da-fase-ou-etapa/tipos-de-decisao-da-api.testing';
import {
  FORA_DO_PRAZO_NO_CADASTRO,
  ROTA_DA_ESCOLHA_DO_PROCESSO,
  ROTA_DO_CADASTRO,
  SEM_RESULTADO_NO_CADASTRO,
  escolhidoPeloProcesso,
  esperar,
  montarOStoreDosMotivos,
  rotaDoMotivoNaFase,
  type Montagem,
} from '../motivos/motivos-da-fase.testing';
import { MotivosDaFaseComponent } from './motivos-da-fase.component';

const CADASTRO = [SEM_RESULTADO_NO_CADASTRO, FORA_DO_PRAZO_NO_CADASTRO];
const ATE_O_AVISO_MS = 2000;
const ERRO_DO_SERVIDOR = { status: 500, statusText: 'Erro' };
const BASE_DOS_IDS = 'fase-HOMOLOGACAO_INSCRICOES-motivos';
const SEM_RESULTADO = escolhidoPeloProcesso(SEM_RESULTADO_NO_CADASTRO);
const FORA_DO_PRAZO = escolhidoPeloProcesso(FORA_DO_PRAZO_NO_CADASTRO);

describe('MotivosDaFaseComponent: conferência da escolha gravada', () => {
  let montagem: Montagem;
  let tela: ComponentFixture<MotivosDaFaseComponent>;

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'], shouldAdvanceTime: true });
    montagem = montarOStoreDosMotivos({ tiposDeclarados: ['HOMOLOGACAO_DAS_INSCRICOES'] }, [
      provideTiposDeDecisaoDaApi(),
    ]);
    tela = TestBed.createComponent(MotivosDaFaseComponent);
    await assentar();
    montagem.controller.expectOne((req) => req.url === ROTA_DO_CADASTRO).flush(CADASTRO);
    leitura().flush([SEM_RESULTADO]);
    await assentar();
  });
  afterEach(() => {
    vi.useRealTimers();
    montagem.controller.verify();
  });

  async function assentar(): Promise<void> {
    tela.detectChanges();
    TestBed.inject(ApplicationRef).tick();
    await esperar();
    tela.detectChanges();
  }
  const elemento = (): HTMLElement => tela.nativeElement as HTMLElement;
  const cadastro = (): TestRequest =>
    montagem.controller.expectOne((req) => req.url === ROTA_DO_CADASTRO);
  const leitura = (): TestRequest => montagem.controller.expectOne(ROTA_DA_ESCOLHA_DO_PROCESSO);
  const caixa = (codigo: string): HTMLInputElement =>
    elemento().querySelector(
      `#${BASE_DOS_IDS}-HOMOLOGACAO_DAS_INSCRICOES-${codigo}`,
    ) as HTMLInputElement;
  const aviso = (): HTMLElement | null =>
    elemento().querySelector('ui-conferencia-da-gravacao [role="alert"]');
  const conferirDeNovo = (): HTMLButtonElement | null =>
    elemento().querySelector('ui-conferencia-da-gravacao button');

  /** Escolhe um motivo que o servidor grava e devolve a consulta que a segue, sem resposta. */
  async function escolher(): Promise<TestRequest> {
    caixa('FORA_DO_PRAZO').click();
    await assentar();
    montagem.controller
      .expectOne(rotaDoMotivoNaFase(FORA_DO_PRAZO_NO_CADASTRO.id))
      .flush(null, { status: 204, statusText: 'No Content' });
    await assentar();
    return leitura();
  }

  async function demorar(): Promise<void> {
    vi.advanceTimersByTime(ATE_O_AVISO_MS);
    await assentar();
  }

  async function escolherSemConferir(): Promise<TestRequest> {
    const consulta = await escolher();
    await demorar();
    return consulta;
  }

  async function tentarNovamente(): Promise<void> {
    const botao = elemento().querySelector<HTMLButtonElement>('ui-falha-de-leitura button');
    expect(botao?.textContent).toContain('Tentar novamente');
    botao?.click();
    await assentar();
  }

  function esperarATelaPronta(): void {
    expect(aviso()).toBeNull();
    expect(elemento().querySelector('ui-falha-de-leitura button')).toBeNull();
    expect(caixa('FORA_DO_PRAZO').checked).toBe(true);
    expect(caixa('FORA_DO_PRAZO').getAttribute('aria-disabled')).toBeNull();
  }

  it('a consulta que responde logo não mostra o aviso, e as opções seguem bloqueadas até ela', async () => {
    const consulta = await escolher();

    expect(aviso()).toBeNull();
    const opcao = caixa('SEM_RESULTADO_INEP');
    expect(opcao.getAttribute('aria-disabled')).toBe('true');
    const motivo = elemento().querySelector(`[id="${opcao.getAttribute('aria-describedby')}"]`);
    expect(motivo?.textContent?.trim()).not.toBe('');

    consulta.flush([SEM_RESULTADO, FORA_DO_PRAZO]);
    await assentar();
    await demorar();
    expect(aviso()).toBeNull();
    expect(caixa('SEM_RESULTADO_INEP').getAttribute('aria-disabled')).toBeNull();
  });

  it('sem resposta da consulta, diz o que está conferindo e mantém as opções bloqueadas', async () => {
    await escolherSemConferir();

    expect(aviso()?.textContent).toContain('Aguarde ou peça a conferência de novo.');
    expect(aviso()?.textContent).not.toContain('o que você preencheu');
    expect(conferirDeNovo()?.textContent?.trim()).toBe('Conferir de novo');
    expect(caixa('SEM_RESULTADO_INEP').getAttribute('aria-disabled')).toBe('true');
  });

  it('não fala em conferir enquanto a gravação ainda não terminou', async () => {
    caixa('FORA_DO_PRAZO').click();
    await assentar();
    await demorar();

    expect(aviso()).toBeNull();
    montagem.controller
      .expectOne(rotaDoMotivoNaFase(FORA_DO_PRAZO_NO_CADASTRO.id))
      .flush(null, { status: 204, statusText: 'No Content' });
    await assentar();
    leitura().flush([]);
  });

  it('a consulta pedida de novo cancela a anterior e libera as opções com o que está gravado', async () => {
    const antiga = await escolherSemConferir();
    conferirDeNovo()?.click();
    await assentar();
    expect(antiga.cancelled).toBe(true);
    expect(caixa('FORA_DO_PRAZO').getAttribute('aria-disabled')).toBe('true');

    leitura().flush([SEM_RESULTADO, FORA_DO_PRAZO]);
    await assentar();

    expect(aviso()).toBeNull();
    expect(caixa('SEM_RESULTADO_INEP').checked).toBe(true);
    expect(caixa('FORA_DO_PRAZO').checked).toBe(true);
    expect(caixa('FORA_DO_PRAZO').getAttribute('aria-disabled')).toBeNull();
  });

  it('a consulta pedida de novo que falha mostra a falha, sem liberar as opções', async () => {
    await escolherSemConferir();
    conferirDeNovo()?.click();
    await assentar();
    leitura().flush(null, { status: 500, statusText: 'Erro' });
    await assentar();

    expect(aviso()).toBeNull();
    expect(elemento().querySelector('ui-falha-de-leitura button')?.textContent).toContain(
      'Tentar novamente',
    );
    expect(caixa('SEM_RESULTADO_INEP').getAttribute('aria-disabled')).toBe('true');
  });

  it('a nova tentativa que também não responde pode ser pedida de novo', async () => {
    (await escolher()).flush(null, { status: 500, statusText: 'Erro' });
    await assentar();
    elemento().querySelector<HTMLButtonElement>('ui-falha-de-leitura button')?.click();
    await assentar();
    const cadastroAntigo = cadastro();
    const antiga = leitura();
    expect(aviso()).toBeNull();
    await demorar();
    expect(aviso()?.textContent).toContain('A conferência está demorando.');

    conferirDeNovo()?.click();
    await assentar();
    expect(antiga.cancelled).toBe(true);
    leitura().flush([SEM_RESULTADO, FORA_DO_PRAZO]);
    cadastro().flush(CADASTRO);
    await assentar();
    cadastroAntigo.flush([]);
    await assentar();

    expect(aviso()).toBeNull();
    expect(elemento().querySelector('ui-falha-de-leitura button')).toBeNull();
    expect(caixa('FORA_DO_PRAZO').checked).toBe(true);
    expect(caixa('FORA_DO_PRAZO').getAttribute('aria-disabled')).toBeNull();
  });

  it('na nova tentativa, a falta só do cadastro continua podendo ser pedida de novo', async () => {
    (await escolher()).flush(null, ERRO_DO_SERVIDOR);
    await assentar();
    await tentarNovamente();
    const cadastroSemResposta = cadastro();
    leitura().flush([SEM_RESULTADO, FORA_DO_PRAZO]);
    await assentar();
    await demorar();
    expect(aviso()?.textContent).toContain('A conferência está demorando.');

    conferirDeNovo()?.click();
    await assentar();
    leitura().flush([SEM_RESULTADO, FORA_DO_PRAZO]);
    cadastro().flush(CADASTRO);
    await assentar();
    cadastroSemResposta.flush([]);
    await assentar();

    esperarATelaPronta();
  });

  it('na nova tentativa, a falta só dos motivos escolhidos continua podendo ser pedida de novo', async () => {
    (await escolher()).flush(null, ERRO_DO_SERVIDOR);
    await assentar();
    await tentarNovamente();
    leitura().flush(null, ERRO_DO_SERVIDOR);
    cadastro().flush(null, ERRO_DO_SERVIDOR);
    await assentar();

    await tentarNovamente();
    const escolhaSemResposta = leitura();
    cadastro().flush(CADASTRO);
    await assentar();
    await demorar();
    expect(aviso()?.textContent).toContain('A conferência está demorando.');

    conferirDeNovo()?.click();
    await assentar();
    expect(escolhaSemResposta.cancelled).toBe(true);
    cadastro().flush(CADASTRO);
    leitura().flush([SEM_RESULTADO, FORA_DO_PRAZO]);
    await assentar();

    esperarATelaPronta();
  });

  it('a repetição da nova tentativa também pode ser pedida de novo', async () => {
    (await escolher()).flush(null, ERRO_DO_SERVIDOR);
    await assentar();
    await tentarNovamente();
    const cadastroSemResposta = [cadastro()];
    leitura().flush([SEM_RESULTADO, FORA_DO_PRAZO]);
    await assentar();
    await demorar();
    conferirDeNovo()?.click();
    await assentar();
    cadastroSemResposta.push(cadastro());
    leitura().flush([SEM_RESULTADO, FORA_DO_PRAZO]);
    await assentar();
    expect(aviso()?.textContent).toContain('A conferência está demorando.');

    conferirDeNovo()?.click();
    await assentar();
    cadastro().flush(CADASTRO);
    leitura().flush([SEM_RESULTADO, FORA_DO_PRAZO]);
    await assentar();
    cadastroSemResposta.forEach((pedido) => pedido.flush([]));
    await assentar();

    esperarATelaPronta();
  });

  it('ao terminar, leva ao título da seção o foco que estava no botão', async () => {
    await escolherSemConferir();
    conferirDeNovo()?.focus();
    conferirDeNovo()?.click();
    await assentar();
    expect(document.activeElement).toBe(conferirDeNovo());

    leitura().flush([SEM_RESULTADO, FORA_DO_PRAZO]);
    await assentar();
    await assentar();

    expect(document.activeElement?.id).toBe(`${BASE_DOS_IDS}-titulo`);
  });
});
