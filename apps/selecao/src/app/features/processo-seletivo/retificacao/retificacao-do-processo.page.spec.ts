import { LeituraDosPreliminaresAbertos } from './leitura-dos-preliminares-abertos';
import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import axe from 'axe-core';
import { BehaviorSubject } from 'rxjs';
import { SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ConfirmacaoDeSaida } from '../wizard/shared/saida-com-ato-digitado.guard';
import { ConfirmDialogComponent } from '@uniplus/shared-ui/components';
import { By } from '@angular/platform-browser';
import { definirNome } from '../wizard/documento/edicoes/identificacao.edicao';
import { RetificacaoDoProcessoPage } from './retificacao-do-processo.page';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';
import { PreenchimentoDasVagasDaRetificacao } from './vagas/preenchimento-das-vagas-da-retificacao.service';
import {
  ERRO_503,
  OUTRO_PROCESSO_ID,
  PROCESSO_ID,
  comEtag,
  documentoDaVersao,
  processoNaSituacao,
  montarPagina,
  iniciarPagina,
  responderAndamento,
  rotaDaConfiguracao,
  rotaDoProcesso,
  tick,
} from './retificacao.testing';

const { PUBLICADO, RASCUNHO } = SituacaoDoProcessoSeletivoCodigo;

describe('RetificacaoDoProcessoPage', () => {
  let parametros: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  let controller: HttpTestingController;
  let fixture: ComponentFixture<RetificacaoDoProcessoPage>;
  let navegar: ReturnType<typeof vi.spyOn>;
  const confirmarSaida = vi.fn(() => true);
  const host = () => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    confirmarSaida.mockReset().mockReturnValue(true);
    parametros = new BehaviorSubject(convertToParamMap({ id: PROCESSO_ID }));
    montarPagina([
      { provide: ConfirmacaoDeSaida, useValue: { confirmar: confirmarSaida } },
      { provide: ActivatedRoute, useValue: { paramMap: parametros } },
    ]);
    controller = TestBed.inject(HttpTestingController);
    navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = iniciarPagina(false);
  });

  afterEach(() => controller.verify());

  async function estabilizar(): Promise<void> {
    await tick();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  async function responder(id: string, situacao: SituacaoDoProcessoSeletivoCodigo, nome: string) {
    controller.expectOne(rotaDoProcesso(id)).flush(processoNaSituacao(id, situacao, nome));
    responderAndamento(controller, id, 7);
    controller.expectOne(rotaDaConfiguracao(id)).flush(documentoDaVersao(nome, 7), comEtag('"v7"'));
    await estabilizar();
  }

  async function falhar(status: number): Promise<void> {
    const erro = { status, statusText: 'Erro' };
    controller.expectOne(rotaDoProcesso(PROCESSO_ID)).flush(null, erro);
    responderAndamento(controller, PROCESSO_ID, 3);
    controller.expectOne(rotaDaConfiguracao(PROCESSO_ID)).flush(null, erro);
    await estabilizar();
  }

  const botao = (texto: string) =>
    Array.from(host().querySelectorAll('button')).find((b) => b.textContent?.includes(texto));
  const edicao = () => fixture.debugElement.injector.get(RetificacaoEmEdicao);
  const violacoes = async () =>
    (
      await axe.run(host(), {
        rules: { region: { enabled: false }, 'color-contrast': { enabled: false } },
      })
    ).violations;

  it('mostra o nome do processo e a versão lida', async () => {
    await responder(PROCESSO_ID, PUBLICADO, 'Medicina 2027');

    expect(host().textContent).toContain('Medicina 2027 — versão 7');
    expect(host().querySelector('a[href="/processo-seletivo/' + PROCESSO_ID + '"]')).not.toBeNull();
    expect(await violacoes()).toEqual([]);
  });

  it('mostra o carregamento enquanto lê', async () => {
    expect(host().textContent).toContain('Carregando a versão vigente');
    expect(await violacoes()).toEqual([]);
    await responder(PROCESSO_ID, PUBLICADO, 'Medicina 2027');
  });

  it('o aviso e o botão Descartar seguem o estado de alteração', async () => {
    await responder(PROCESSO_ID, PUBLICADO, 'Medicina 2027');
    const aviso = () => host().querySelector('[role="status"]')?.textContent ?? '';
    expect(aviso()).not.toContain('Há alterações não enviadas');
    expect(botao('Descartar alterações')?.getAttribute('aria-disabled')).toBe('true');

    edicao().aplicar((d) => definirNome(d, 'Medicina 2028'));
    const publicacao = fixture.debugElement.injector.get(PublicacaoDaRetificacao);
    publicacao.ato.formulario.controls.motivo.setValue('Correção');
    fixture.detectChanges();
    expect(aviso()).toContain('Há alterações não enviadas');
    expect(botao('Descartar alterações')?.getAttribute('aria-disabled')).toBe('false');
    expect(await violacoes()).toEqual([]);

    publicacao.arquivos.formulario.controls.escolha.setValue('alterar');
    fixture.debugElement.injector.get(LeituraDosPreliminaresAbertos).marcasRetiradas.set(true);
    fixture.detectChanges();
    expect(host().textContent).toContain('Algumas marcações foram retiradas');
    botao('Descartar alterações')?.click();
    fixture.detectChanges();
    const dialogo = fixture.debugElement.queryAll(By.directive(ConfirmDialogComponent)).at(-1);
    dialogo?.componentInstance.confirmed.emit();
    fixture.detectChanges();
    expect(aviso()).not.toContain('Há alterações não enviadas');
    expect(botao('Descartar alterações')?.getAttribute('aria-disabled')).toBe('true');
    expect(publicacao.ato.formulario.controls.motivo.value).toBe('');
    expect(publicacao.arquivos.alterando()).toBe(false);
    expect(host().textContent).not.toContain('Algumas marcações foram retiradas');
  });

  it('avisa e deixa descartar quando só o motivo foi preenchido', async () => {
    await responder(PROCESSO_ID, PUBLICADO, 'Medicina 2027');
    const publicacao = fixture.debugElement.injector.get(PublicacaoDaRetificacao);
    publicacao.ato.formulario.controls.motivo.setValue('Correção');
    fixture.detectChanges();

    expect(host().textContent).toContain('Há alterações não enviadas');
    expect(botao('Descartar alterações')?.getAttribute('aria-disabled')).toBe('false');
  });

  it('disponibiliza o descarte quando a pessoa tem escolha de preenchimento em andamento', async () => {
    await responder(PROCESSO_ID, PUBLICADO, 'Medicina 2027');
    const escolha = fixture.debugElement.injector.get(PreenchimentoDasVagasDaRetificacao);
    vi.spyOn(escolha, 'temEscolhaDaPessoa').mockReturnValue(true);
    edicao().aplicar((d) => definirNome(d, 'Medicina 2028'));
    fixture.detectChanges();
    edicao().descartar();
    fixture.detectChanges();
    expect(botao('Descartar alterações')?.getAttribute('aria-disabled')).toBe('false');
  });

  it('trocar o :id descarta a edição e lê o novo processo', async () => {
    await responder(PROCESSO_ID, PUBLICADO, 'Medicina 2027');
    edicao().aplicar((d) => definirNome(d, 'Medicina 2028'));

    parametros.next(convertToParamMap({ id: OUTRO_PROCESSO_ID }));
    fixture.detectChanges();
    expect(edicao().base()).toBeNull();
    await responder(OUTRO_PROCESSO_ID, PUBLICADO, 'Direito 2027');

    expect(host().textContent).toContain('Direito 2027');
    expect(edicao().alterada()).toBe(false);
    expect(edicao().base()?.id).toBe(OUTRO_PROCESSO_ID);
  });

  it('mantém a edição e restaura o endereço ao desistir da troca', async () => {
    await responder(PROCESSO_ID, PUBLICADO, 'Medicina 2027');
    edicao().aplicar((documento) => definirNome(documento, 'Medicina 2028'));
    confirmarSaida.mockReturnValue(false);
    parametros.next(convertToParamMap({ id: OUTRO_PROCESSO_ID }));
    expect(edicao().alterada()).toBe(true);
    expect(navegar).toHaveBeenCalledWith(['/processo-seletivo', PROCESSO_ID, 'retificacao'], {
      replaceUrl: true,
    });
  });

  it('avisa ao fechar a aba enquanto há edição', async () => {
    await responder(PROCESSO_ID, PUBLICADO, 'Medicina 2027');
    const eventoInicial = new Event('beforeunload', { cancelable: true });
    globalThis.dispatchEvent(eventoInicial);
    expect(eventoInicial.defaultPrevented).toBe(false);
    fixture.debugElement.injector
      .get(PublicacaoDaRetificacao)
      .ato.formulario.controls.motivo.setValue('Correção');
    fixture.detectChanges();
    const evento = new Event('beforeunload', { cancelable: true });
    globalThis.dispatchEvent(evento);
    expect(evento.defaultPrevented).toBe(true);
  });

  it('sem permissão, mostra a recusa e o caminho de volta, sem edição', async () => {
    await falhar(403);

    expect(host().textContent).toContain('Sem permissão para retificar este processo');
    expect(host().querySelector('a[href="/processo-seletivo/' + PROCESSO_ID + '"]')).not.toBeNull();
    expect(botao('Descartar alterações')).toBeUndefined();
    expect(await violacoes()).toEqual([]);
  });

  it('processo inexistente mostra a recusa sem oferecer tentar de novo', async () => {
    await falhar(404);

    expect(host().textContent).toContain('Processo seletivo não encontrado');
    expect(botao('Tentar novamente')).toBeUndefined();
  });

  it('falha de servidor oferece tentar de novo e lê outra vez', async () => {
    await falhar(ERRO_503.status);
    expect(botao('Tentar novamente')).toBeDefined();
    expect(await violacoes()).toEqual([]);

    botao('Tentar novamente')?.click();
    await responder(PROCESSO_ID, PUBLICADO, 'Medicina 2027');

    expect(host().textContent).toContain('Medicina 2027 — versão 7');
  });

  it('processo fora de publicado volta à consulta, trocando o endereço', async () => {
    await responder(PROCESSO_ID, RASCUNHO, 'Medicina 2027');

    expect(navegar).toHaveBeenCalledWith(['/processo-seletivo', PROCESSO_ID], { replaceUrl: true });
  });
});
