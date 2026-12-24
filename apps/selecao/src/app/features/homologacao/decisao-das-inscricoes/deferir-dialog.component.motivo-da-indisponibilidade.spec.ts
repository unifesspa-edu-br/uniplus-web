import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import {
  assentar,
  escolher,
  provedoresDosDialogos,
  recusar,
} from '../../acompanhamento/bancas/dialogos.testing';
import { criarDialogoDeDeferimento, descrito } from './decisao-das-inscricoes.testing';
import { EnviosDaDecisao } from './envios-da-decisao';
import { bloqueioDoMomento } from '../../processo-seletivo/wizard/shared/bloqueio-com-motivo';
import {
  razoesDoBotaoDoParecer,
  razoesDoCampoDoParecer,
} from '../../parecer-da-banca/razoes-do-parecer';
import { ATO_DA_HOMOLOGACAO } from './ato-da-homologacao';

describe('motivos da indisponibilidade do deferimento', () => {
  let http: HttpTestingController;
  function abrir() {
    TestBed.configureTestingModule({
      providers: [...provedoresDosDialogos(), ATO_DA_HOMOLOGACAO, EnviosDaDecisao],
    });
    http = TestBed.inject(HttpTestingController);
    return criarDialogoDeDeferimento({ id: 'i', numero: '', nome: '' });
  }
  function responderMotivos(vazio = false) {
    http
      .expectOne((r) => r.url.endsWith('/motivos-de-decisao'))
      .flush(vazio ? [] : [{ id: 'm', descricao: 'Favorável', sentido: { codigo: 'FAVORAVEL' } }]);
  }
  function botao(fixture: ReturnType<typeof abrir>) {
    return fixture.nativeElement.querySelector('button.btn--primary') as HTMLButtonElement;
  }
  function grupo(fixture: ReturnType<typeof abrir>) {
    return fixture.nativeElement.querySelector('fieldset') as HTMLFieldSetElement;
  }
  async function enviar() {
    const fixture = abrir();
    responderMotivos();
    await assentar(fixture);
    await escolher(fixture, 'Motivo', 'm');
    botao(fixture).click();
    await assentar(fixture);
    return { fixture, pedido: http.expectOne((r) => r.method === 'POST') };
  }
  async function concluirCarregamento(fixture: ReturnType<typeof abrir>) {
    responderMotivos();
    await assentar(fixture);
  }
  const estado = {
    enviando: () => true,
    incerta: () => false,
    carregandoOsMotivos: () => true,
    semMotivoCadastrado: () => false,
  };
  const identificadores = {
    aviso: 'aviso',
    carregando: 'carregando',
    semMotivo: 'sem-motivo',
  };
  afterEach(() => http.verify());

  it('mantém o botão focável e explica o carregamento', async () => {
    const fixture = abrir();
    const confirmar = botao(fixture);
    expect(confirmar.hasAttribute('disabled')).toBe(false);
    expect(confirmar.getAttribute('aria-disabled')).toBe('true');
    confirmar.focus();
    expect(document.activeElement).toBe(confirmar);
    expect(descrito(confirmar)?.textContent).toContain(
      'Aguarde o carregamento dos motivos terminar.',
    );
    await concluirCarregamento(fixture);
  });

  it('desabilita o grupo e explica o carregamento', async () => {
    const fixture = abrir();
    expect(grupo(fixture).getAttribute('aria-describedby')).toBe(
      botao(fixture).getAttribute('aria-describedby'),
    );
    expect(grupo(fixture).disabled).toBe(true);
    await concluirCarregamento(fixture);
  });

  it('impede o envio durante o carregamento', async () => {
    const fixture = abrir();
    botao(fixture).click();
    http.expectNone((r) => r.method === 'POST');
    await concluirCarregamento(fixture);
  });

  it('explica a ausência de motivo cadastrado', async () => {
    const fixture = abrir();
    responderMotivos(true);
    await assentar(fixture);
    expect(descrito(botao(fixture))?.textContent).toContain('Não há motivo cadastrado');
  });

  it('mantém o nome do botão de confirmar durante o envio', async () => {
    const { fixture } = await enviar();
    const confirmar = botao(fixture);
    const indicador = confirmar.querySelector('ui-spinner span');
    expect(confirmar.textContent?.trim()).toBe('Deferir inscrição');
    expect(indicador?.getAttribute('aria-hidden')).toBe('true');
    expect(indicador?.hasAttribute('role')).toBe(false);
  });

  it('protege os botões e impede ações durante o envio', async () => {
    const { fixture, pedido } = await enviar();
    const cancelar = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button'),
    ).find((item) => item.textContent?.trim() === 'Cancelar') as HTMLButtonElement;
    for (const item of [botao(fixture), cancelar]) {
      expect(item.getAttribute('aria-disabled')).toBe('true');
      expect(item.getAttribute('aria-describedby')).toBe(
        fixture.nativeElement
          .querySelector('[aria-label="Fechar"]')
          .getAttribute('aria-describedby'),
      );
      expect(descrito(item)?.textContent).toContain('Aguarde o deferimento da inscrição terminar.');
      item.click();
    }
    expect(fixture.componentInstance.aberto()).toBe(true);
    http.expectNone((r) => r.method === 'POST');
    recusar(pedido, 503);
    await assentar(fixture);
  });

  it('descreve o grupo pela recusa após resposta incerta', async () => {
    const { fixture, pedido } = await enviar();
    recusar(pedido, 503);
    await assentar(fixture);
    expect(descrito(grupo(fixture))?.tagName).toBe('UI-RECUSA-NO-DIALOGO');
  });

  it('permite repetir o envio após resposta incerta', async () => {
    const { fixture, pedido } = await enviar();
    recusar(pedido, 503);
    await assentar(fixture);
    expect(botao(fixture).textContent).toContain('Repetir envio');
    expect(botao(fixture).hasAttribute('aria-disabled')).toBe(false);
  });

  it('prioriza o envio sobre o carregamento no botão', () => {
    abrir();
    expect(
      bloqueioDoMomento(razoesDoBotaoDoParecer(estado, identificadores, () => 'id-da-operacao'))
        .motivo,
    ).toBe('id-da-operacao');
    responderMotivos();
  });

  it('prioriza o envio sobre o carregamento no grupo', () => {
    abrir();
    expect(
      bloqueioDoMomento(razoesDoCampoDoParecer(estado, identificadores, () => 'id-da-operacao'))
        .motivo,
    ).toBe('id-da-operacao');
    responderMotivos();
  });

  it('nomeia o grupo de motivo', async () => {
    const fixture = abrir();
    await concluirCarregamento(fixture);
    expect(grupo(fixture).querySelector('legend')?.textContent).toBe('Motivo do deferimento');
  });

  it('usa identificadores distintos em dois diálogos', async () => {
    const primeiro = abrir();
    await concluirCarregamento(primeiro);
    const segundo = criarDialogoDeDeferimento({ id: 'j', numero: '', nome: '' });
    await concluirCarregamento(segundo);
    const raizes = [primeiro.nativeElement as HTMLElement, segundo.nativeElement as HTMLElement];
    const ids = raizes.flatMap((raiz) =>
      Array.from(raiz.querySelectorAll('[id]'), (item) => item.id),
    );
    expect(new Set(ids).size).toBe(ids.length);
    expect(
      raizes.flatMap((raiz) => Array.from(raiz.querySelectorAll('button[disabled]'))),
    ).toHaveLength(0);
  });
});
