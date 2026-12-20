import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  TelaDePublicarDocumento,
  ROTA_ATOS,
  DOCUMENTO_PRINCIPAL,
  PRINCIPAL,
  tick,
  problema,
  ATO_AVISO,
  ROTA_PRODUTO,
  POLITICA,
  item,
} from './publicar-documento.component.testing';

describe('espera da publicação', () => {
  let tela: TelaDePublicarDocumento;
  beforeEach(async () => {
    tela = new TelaDePublicarDocumento();
    await tela.abrir({ tipo: 'avulso' });
  });
  afterEach(() => tela.controller.verify());

  it('explica a espera e mantém os botões focáveis até a recusa', async () => {
    const status = tela.host.querySelector('[role="status"]') as HTMLElement;
    expect(status.textContent?.trim()).toBe('');
    verificarBotoes(tela.host, false);
    verificarSecoes(tela.host, false);
    verificarControles(tela.host, false);
    tela.preencher({ tipoAtoCodigo: 'AVISO', assinante: 'Pró-reitoria de Ensino' });
    await tela.enviar(PRINCIPAL, 'aviso.pdf', DOCUMENTO_PRINCIPAL, 'application/pdf');
    const publicar = tela.host.querySelector('button[type="submit"]') as HTMLButtonElement;
    publicar.focus();
    tela.clicar('button[type="submit"]');
    await tick();
    tela.fixture.detectChanges();
    tela.clicar('[data-testid="confirm-dialog-confirm"]');
    await tick();
    tela.fixture.detectChanges();
    expect(document.activeElement).toBe(publicar);
    const requisicao = tela.controller.expectOne(ROTA_ATOS);
    const id = 'pub-form-espera-da-publicacao';
    expect(status.querySelectorAll(`#${id}`)).toHaveLength(1);
    expect(status.textContent).toContain('Aguarde a publicação do documento terminar.');
    expect(status.querySelector(`#${id}`)?.closest('.sr-only')).toBeNull();
    for (const seletor of [
      '[aria-labelledby="pub-identificacao"]',
      '[aria-labelledby="pub-principal-titulo"]',
      'sel-anexos-da-publicacao',
    ]) {
      expect(tela.host.querySelector(seletor)?.getAttribute('aria-describedby')).toBe(id);
    }
    verificarSecoes(tela.host, true);
    verificarBotoes(tela.host, true);
    verificarControles(tela.host, true);
    verificarDescricoes(tela.host);
    expect((tela.host.querySelector('#pub-numero') as HTMLInputElement).disabled).toBe(true);
    tela.clicar('button[type="submit"]');
    expect(tela.confirmando()).toBe(false);
    tela.controller.expectNone(ROTA_ATOS);
    tela.clicar('.form-drawer__footer button');
    expect(tela.aberto()).toBe(true);
    const recusa = problema(422, 'uniplus.validation.failed', 'Dados inválidos');
    requisicao.flush(recusa.body, recusa.opts);
    await tick();
    tela.fixture.detectChanges();
    expect(status.textContent?.trim()).toBe('');
    expect((tela.host.querySelector('#pub-numero') as HTMLInputElement).disabled).toBe(false);
    await tick();
    expect(document.activeElement).toBe(tela.host.querySelector('.pub__resumo'));
    verificarBotoes(tela.host, false);
    verificarSecoes(tela.host, false);
    verificarControles(tela.host, false);
  });
});

function verificarSecoes(host: HTMLElement, esperando: boolean): void {
  const seletor = [
    '[aria-labelledby="pub-identificacao"]',
    '[aria-labelledby="pub-correcao"]',
    '[aria-labelledby="pub-principal-titulo"]',
    '[aria-labelledby="pub-politica-titulo"]',
    'sel-anexos-da-publicacao',
  ].join(',');
  for (const secao of host.querySelectorAll(seletor)) {
    expect(secao.getAttribute('aria-describedby')).toBe(
      esperando ? 'pub-form-espera-da-publicacao' : null,
    );
  }
}

function verificarBotoes(host: HTMLElement, esperando: boolean): void {
  for (const botao of host.querySelectorAll<HTMLButtonElement>('.form-drawer__footer button')) {
    expect(botao.disabled).toBe(false);
    expect(botao.getAttribute('aria-disabled')).toBe(esperando ? 'true' : null);
    expect(botao.getAttribute('aria-describedby')).toBe(
      esperando ? 'pub-form-espera-da-publicacao' : null,
    );
    botao.focus();
    expect(document.activeElement).toBe(botao);
  }
}

function verificarControles(host: HTMLElement, esperando: boolean): void {
  for (const controle of host.querySelectorAll<
    HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
  >('[formcontrolname]')) {
    expect(controle.disabled).toBe(esperando);
  }
}

function verificarDescricoes(host: HTMLElement): void {
  const identificadores = Array.from(host.querySelectorAll<HTMLElement>('[id]'));
  for (const elemento of identificadores) {
    expect(identificadores.filter((outro) => outro.id === elemento.id)).toHaveLength(1);
  }
  for (const elemento of host.querySelectorAll('[aria-describedby]')) {
    for (const referencia of (elemento.getAttribute('aria-describedby') ?? '').split(' ')) {
      expect(
        document.getElementById(referencia) ?? host.querySelector(`#${referencia}`),
      ).not.toBeNull();
    }
  }
}

describe('espera nas seções condicionais', () => {
  let tela: TelaDePublicarDocumento;
  beforeEach(() => {
    tela = new TelaDePublicarDocumento();
  });
  afterEach(() => tela.controller.verify());

  it('descreve a correção durante o envio', async () => {
    await tela.abrir({ tipo: 'avulso' });
    tela.preencher({
      tipoAtoCodigo: 'ERRATA',
      assinante: 'Pró-reitoria de Ensino',
      atoCorrigidoId: ATO_AVISO,
      motivoDaCorrecao: 'Corrige a data.',
    });
    await tela.enviar(PRINCIPAL, 'errata.pdf', DOCUMENTO_PRINCIPAL, 'application/pdf');
    verificarSecoes(tela.host, false);
    verificarControles(tela.host, false);
    tela.clicar('button[type="submit"]');
    tela.clicar('[data-testid="confirm-dialog-confirm"]');
    const requisicao = tela.controller.expectOne(ROTA_ATOS);
    expect(
      tela.host.querySelector('[aria-labelledby="pub-correcao"]')?.getAttribute('aria-describedby'),
    ).toBe('pub-form-espera-da-publicacao');
    verificarDescricoes(tela.host);
    verificarSecoes(tela.host, true);
    verificarControles(tela.host, true);
    requisicao.flush({ atoId: ATO_AVISO }, { status: 201, statusText: 'Created' });
    await tick();
    tela.fixture.detectChanges();
    expect(tela.host.querySelector('[role="status"]')?.textContent?.trim()).toBe('');
    verificarSecoes(tela.host, false);
    verificarControles(tela.host, false);
  });

  it('descreve a política durante o envio', async () => {
    await tela.abrir({ tipo: 'previsto', item: item(), politica: POLITICA, corrigido: null });
    tela.preencher({ assinante: 'Pró-reitoria de Ensino' });
    await tela.enviar(PRINCIPAL, 'lista.pdf', DOCUMENTO_PRINCIPAL, 'application/pdf');
    tela.clicar('#pub-politica');
    verificarSecoes(tela.host, false);
    verificarControles(tela.host, false);
    tela.clicar('button[type="submit"]');
    tela.clicar('[data-testid="confirm-dialog-confirm"]');
    const requisicao = tela.controller.expectOne(ROTA_PRODUTO);
    expect(
      tela.host
        .querySelector('[aria-labelledby="pub-politica-titulo"]')
        ?.getAttribute('aria-describedby'),
    ).toBe('pub-form-espera-da-publicacao');
    verificarDescricoes(tela.host);
    verificarSecoes(tela.host, true);
    verificarControles(tela.host, true);
    requisicao.flush({ atoId: ATO_AVISO }, { status: 201, statusText: 'Created' });
    await tick();
    tela.fixture.detectChanges();
    expect(tela.host.querySelector('[role="status"]')?.textContent?.trim()).toBe('');
    verificarSecoes(tela.host, false);
    verificarControles(tela.host, false);
  });
});
