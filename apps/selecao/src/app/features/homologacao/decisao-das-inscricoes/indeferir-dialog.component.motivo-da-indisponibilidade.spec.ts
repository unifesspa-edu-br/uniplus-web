import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import {
  assentar,
  escolher,
  provedoresDosDialogos,
  recusar,
} from '../../acompanhamento/bancas/dialogos.testing';
import { criarDialogoDeIndeferimento, descrito } from './decisao-das-inscricoes.testing';
import { EnviosDaDecisao } from './envios-da-decisao';
import { bloqueioDoMomento } from '../../processo-seletivo/wizard/shared/bloqueio-com-motivo';
import {
  razoesDoBotaoDoParecer,
  razoesDoCampoDoParecer,
} from '../../parecer-da-banca/razoes-do-parecer';
import { ATO_DA_HOMOLOGACAO } from './ato-da-homologacao';

describe('motivos da indisponibilidade do indeferimento', () => {
  let http: HttpTestingController;
  function abrir() {
    TestBed.configureTestingModule({
      providers: [...provedoresDosDialogos(), ATO_DA_HOMOLOGACAO, EnviosDaDecisao],
    });
    http = TestBed.inject(HttpTestingController);
    return criarDialogoDeIndeferimento({ id: 'i', numero: '', nome: '' });
  }
  function responderMotivos(vazio = false) {
    http
      .expectOne((r) => r.url.endsWith('/motivos-de-decisao'))
      .flush(
        vazio ? [] : [{ id: 'm', descricao: 'Desfavorável', sentido: { codigo: 'DESFAVORAVEL' } }],
      );
  }
  function elementos(fixture: ReturnType<typeof abrir>) {
    const raiz = fixture.nativeElement as HTMLElement;
    const confirmar = raiz.querySelector('button.btn--primary') as HTMLButtonElement;
    const cancelar = Array.from(raiz.querySelectorAll('button')).find(
      (botao) => botao.textContent?.trim() === 'Cancelar',
    ) as HTMLButtonElement;
    return {
      raiz,
      confirmar,
      cancelar,
      grupo: raiz.querySelector('fieldset') as HTMLFieldSetElement,
    };
  }
  async function enviar() {
    const fixture = abrir();
    responderMotivos();
    await assentar(fixture);
    await escolher(fixture, 'Motivo', 'm');
    elementos(fixture).confirmar.click();
    await assentar(fixture);
    const pedido = http.expectOne((r) => r.method === 'POST');
    return { fixture, pedido, ...elementos(fixture) };
  }
  async function doisDialogos() {
    const primeiro = abrir();
    responderMotivos();
    const segundo = criarDialogoDeIndeferimento({ id: 'j', numero: '', nome: '' });
    responderMotivos();
    await assentar(primeiro);
    await assentar(segundo);
    return [primeiro.nativeElement as HTMLElement, segundo.nativeElement as HTMLElement];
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

  it('mantém o botão de confirmação focável durante o carregamento', async () => {
    const fixture = abrir();
    const { confirmar } = elementos(fixture);
    expect(confirmar.hasAttribute('disabled')).toBe(false);
    expect(confirmar.getAttribute('aria-disabled')).toBe('true');
    confirmar.focus();
    expect(document.activeElement).toBe(confirmar);
    responderMotivos();
    await assentar(fixture);
  });

  it('explica o carregamento no botão e no grupo', async () => {
    const fixture = abrir();
    const { confirmar, grupo } = elementos(fixture);
    expect(descrito(confirmar)?.textContent).toContain(
      'Aguarde o carregamento dos motivos terminar.',
    );
    expect(grupo.getAttribute('aria-describedby')).toBe(confirmar.getAttribute('aria-describedby'));
    expect(grupo.disabled).toBe(true);
    expect(grupo.querySelector('textarea')?.matches(':disabled')).toBe(true);
    responderMotivos();
    await assentar(fixture);
  });

  it('impede o envio durante o carregamento', async () => {
    const fixture = abrir();
    elementos(fixture).confirmar.click();
    http.expectNone((r) => r.method === 'POST');
    responderMotivos();
    await assentar(fixture);
  });

  it('explica a ausência de motivo cadastrado', async () => {
    const fixture = abrir();
    responderMotivos(true);
    await assentar(fixture);
    expect(descrito(elementos(fixture).confirmar)?.textContent).toContain(
      'Não há motivo cadastrado',
    );
  });

  it('explica a indisponibilidade dos botões durante o envio', async () => {
    const { fixture, pedido, confirmar, cancelar, raiz } = await enviar();
    for (const botao of [confirmar, cancelar]) {
      expect(botao.getAttribute('aria-disabled')).toBe('true');
      expect(botao.getAttribute('aria-describedby')).toBe(
        raiz.querySelector('[aria-label="Fechar"]')?.getAttribute('aria-describedby'),
      );
      expect(descrito(botao)?.textContent).toContain(
        'Aguarde o indeferimento da inscrição terminar.',
      );
    }
    recusar(pedido, 503);
    await assentar(fixture);
  });

  it('impede novo envio e fechamento durante o envio', async () => {
    const { fixture, pedido, confirmar, cancelar } = await enviar();
    confirmar.click();
    cancelar.click();
    expect(fixture.componentInstance.aberto()).toBe(true);
    http.expectNone((r) => r.method === 'POST');
    recusar(pedido, 503);
    await assentar(fixture);
  });

  it('aponta o grupo para a recusa após resposta incerta', async () => {
    const { fixture, pedido, grupo } = await enviar();
    recusar(pedido, 503);
    await assentar(fixture);
    expect(descrito(grupo)?.tagName).toBe('UI-RECUSA-NO-DIALOGO');
  });

  it('mantém o nome do botão de confirmar durante o envio', async () => {
    const { confirmar } = await enviar();
    const indicador = confirmar.querySelector('ui-spinner span');
    expect(confirmar.textContent?.trim()).toBe('Indeferir inscrição');
    expect(indicador?.getAttribute('aria-hidden')).toBe('true');
    expect(indicador?.hasAttribute('role')).toBe(false);
  });

  it('permite repetir o envio após resposta incerta', async () => {
    const { fixture, pedido, confirmar } = await enviar();
    recusar(pedido, 503);
    await assentar(fixture);
    expect(confirmar.textContent).toContain('Repetir envio');
    expect(confirmar.hasAttribute('aria-disabled')).toBe(false);
  });

  it('prioriza o envio sobre o carregamento no botão', () => {
    expect(
      bloqueioDoMomento(razoesDoBotaoDoParecer(estado, identificadores, () => 'andamento')).motivo,
    ).toBe('andamento');
  });

  it('prioriza o envio sobre o carregamento no grupo', () => {
    expect(
      bloqueioDoMomento(razoesDoCampoDoParecer(estado, identificadores, () => 'andamento')).motivo,
    ).toBe('andamento');
  });

  it('nomeia o grupo de motivo e texto complementar', async () => {
    const [primeiro] = await doisDialogos();
    expect(primeiro.querySelector('fieldset legend')?.textContent).toBe(
      'Motivo e texto complementar do indeferimento',
    );
  });

  it('usa identificadores distintos entre diálogos', async () => {
    const raizes = await doisDialogos();
    const ids = raizes.flatMap((raiz) =>
      Array.from(raiz.querySelectorAll('[id]'), (item) => item.id),
    );
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('não desabilita botões dos diálogos abertos', async () => {
    const raizes = await doisDialogos();
    expect(
      raizes.flatMap((raiz) => Array.from(raiz.querySelectorAll('button[disabled]'))),
    ).toHaveLength(0);
  });
});
