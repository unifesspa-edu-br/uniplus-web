import { By } from '@angular/platform-browser';
import { DrawerComponent, FileUploadComponent } from '@uniplus/shared-ui/components';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  TelaDePublicarDocumento,
  ROTA_ATOS,
  DOCUMENTO_PRINCIPAL,
  DOCUMENTO_ANEXO,
  ANEXOS,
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

  it('explica a espera e mantém os botões focáveis', async () => {
    verificarFormularioInicial(tela);
    await iniciarPublicacao(tela);
    const requisicao = tela.controller.expectOne(ROTA_ATOS);
    verificarFormularioEmEspera(tela);
    verificarAcoesDuranteEspera(tela);
    const recusa = problema(422, 'uniplus.validation.failed', 'Dados inválidos');
    requisicao.flush(recusa.body, recusa.opts);
    await tick();
  });

  it('preserva o anexo durante a publicação e restaura a retirada após recusa', async () => {
    await tela.enviar(ANEXOS, 'anexo.pdf', DOCUMENTO_ANEXO, 'application/pdf');
    await iniciarPublicacao(tela);
    const requisicao = tela.controller.expectOne(ROTA_ATOS);
    const itens = verificarAnexoDurantePublicacao(tela);
    const recusa = problema(422, 'uniplus.validation.failed', 'Dados inválidos');
    requisicao.flush(recusa.body, recusa.opts);
    await tick();
    tela.fixture.detectChanges();
    verificarAnexoAposPublicacao(tela, itens[0].id);
  });

  it('fecha após publicar com o anexo preservado', async () => {
    await tela.enviar(ANEXOS, 'anexo.pdf', DOCUMENTO_ANEXO, 'application/pdf');
    await iniciarPublicacao(tela);
    verificarAnexoDurantePublicacao(tela);
    await concluirPublicacao(tela, ROTA_ATOS);
  });

  it('restaura os controles e o foco depois da recusa', async () => {
    await iniciarPublicacao(tela);
    const requisicao = tela.controller.expectOne(ROTA_ATOS);
    const recusa = problema(422, 'uniplus.validation.failed', 'Dados inválidos');
    requisicao.flush(recusa.body, recusa.opts);
    await tick();
    tela.fixture.detectChanges();
    await verificarFormularioAposRecusa(tela);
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
    await prepararCorrecao(tela);
    await iniciarConfirmacao(tela);
    verificarSecaoEmEspera(tela, '[aria-labelledby="pub-correcao"]');
    await concluirPublicacao(tela, ROTA_ATOS);
  });

  it('descreve a política durante o envio', async () => {
    await prepararPolitica(tela);
    await iniciarConfirmacao(tela, true);
    verificarSecaoEmEspera(tela, '[aria-labelledby="pub-politica-titulo"]');
    await concluirPublicacao(tela, ROTA_PRODUTO);
  });

  it('trava a confirmação da política durante o envio e a libera na recusa', async () => {
    await prepararPolitica(tela);
    const caixa = tela.host.querySelector<HTMLInputElement>('#pub-politica');
    await iniciarConfirmacao(tela, true);
    expect(caixa?.disabled).toBe(true);

    await recusarPublicacao(tela, ROTA_PRODUTO);
    expect(caixa?.disabled).toBe(false);
  });
});

function verificarDescricoesDosEnvios(tela: TelaDePublicarDocumento, esperando: boolean): void {
  const envios = tela.fixture.debugElement.queryAll(By.directive(FileUploadComponent));
  expect(envios).toHaveLength(2);
  const sufixo = esperando ? ' pub-form-espera-da-publicacao' : '';
  expect(envios[0].componentInstance.descritoPor()).toBe(
    'pub-principal-titulo pub-principal-dica' + sufixo,
  );
  expect(envios[1].componentInstance.descritoPor()).toBe(
    'pub-anexos-titulo pub-anexos-dica' + sufixo,
  );
}

function verificarPainelDuranteEnvio(tela: TelaDePublicarDocumento): void {
  const painel = tela.fixture.debugElement.query(By.directive(DrawerComponent));
  expect(painel.componentInstance.closable()).toBe(false);
  const dialogo = tela.host.querySelector('dialog') as HTMLDialogElement;
  const cancelamento = new Event('cancel', { cancelable: true });
  dialogo.dispatchEvent(cancelamento);
  expect(cancelamento.defaultPrevented).toBe(true);
  expect(tela.aberto()).toBe(true);
}

function verificarFormularioInicial(tela: TelaDePublicarDocumento): void {
  expect(tela.host.querySelector('[role="status"]')?.textContent?.trim()).toBe('');
  verificarDescricoesDosEnvios(tela, false);
  verificarBotoes(tela.host, false);
  verificarSecoes(tela.host, false);
  verificarControles(tela.host, false);
}

async function iniciarPublicacao(tela: TelaDePublicarDocumento): Promise<void> {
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
}

function verificarFormularioEmEspera(tela: TelaDePublicarDocumento): void {
  const status = tela.host.querySelector('[role="status"]') as HTMLElement;
  const id = 'pub-form-espera-da-publicacao';
  expect(status.querySelectorAll(`#${id}`)).toHaveLength(1);
  expect(status.textContent).toContain('Aguarde a publicação do documento terminar.');
  expect(status.querySelector(`#${id}`)?.closest('.sr-only')).toBeNull();
  verificarElementosDuranteEspera(tela);
}

function verificarElementosDuranteEspera(tela: TelaDePublicarDocumento): void {
  verificarPresencaDasSecoes(tela.host);
  verificarDescricoesDosEnvios(tela, true);
  verificarPainelDuranteEnvio(tela);
  verificarSecoes(tela.host, true);
  verificarBotoes(tela.host, true);
  verificarControles(tela.host, true);
  verificarDescricoes(tela.host);
  expect((tela.host.querySelector('#pub-numero') as HTMLInputElement).disabled).toBe(true);
}

function verificarAcoesDuranteEspera(tela: TelaDePublicarDocumento): void {
  tela.clicar('button[type="submit"]');
  expect(tela.confirmando()).toBe(false);
  tela.controller.expectNone(ROTA_ATOS);
  tela.clicar('.form-drawer__footer button');
  expect(tela.aberto()).toBe(true);
}

async function verificarFormularioAposRecusa(tela: TelaDePublicarDocumento): Promise<void> {
  expect(tela.aberto()).toBe(true);
  verificarDescricoesDosEnvios(tela, false);
  expect(tela.host.querySelector('[role="status"]')?.textContent?.trim()).toBe('');
  expect((tela.host.querySelector('#pub-numero') as HTMLInputElement).disabled).toBe(false);
  await tick();
  expect(document.activeElement).toBe(tela.host.querySelector('.pub__resumo'));
  verificarBotoes(tela.host, false);
  verificarSecoes(tela.host, false);
  verificarControles(tela.host, false);
}

function verificarPresencaDasSecoes(host: HTMLElement): void {
  for (const seletor of [
    '[aria-labelledby="pub-identificacao"]',
    '[aria-labelledby="pub-principal-titulo"]',
    'sel-anexos-da-publicacao',
  ]) {
    expect(host.querySelector(seletor)?.getAttribute('aria-describedby')).toBe(
      'pub-form-espera-da-publicacao',
    );
  }
}

async function prepararCorrecao(tela: TelaDePublicarDocumento): Promise<void> {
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
}

async function prepararPolitica(tela: TelaDePublicarDocumento): Promise<void> {
  await tela.abrir({
    tipo: 'previsto',
    item: item(),
    faseId: 'fase-1',
    politica: POLITICA,
    corrigido: null,
  });
  tela.preencher({ assinante: 'Pró-reitoria de Ensino' });
  await tela.enviar(PRINCIPAL, 'lista.pdf', DOCUMENTO_PRINCIPAL, 'application/pdf');
  tela.clicar('#pub-politica');
  verificarSecoes(tela.host, false);
  verificarControles(tela.host, false);
}

async function iniciarConfirmacao(
  tela: TelaDePublicarDocumento,
  lerPrevistos = false,
): Promise<void> {
  tela.clicar('button[type="submit"]');
  if (lerPrevistos) await tela.responderPrevistos();
  tela.clicar('[data-testid="confirm-dialog-confirm"]');
}

function verificarSecaoEmEspera(tela: TelaDePublicarDocumento, seletor: string): void {
  expect(tela.host.querySelector(seletor)?.getAttribute('aria-describedby')).toBe(
    'pub-form-espera-da-publicacao',
  );
  verificarDescricoes(tela.host);
  verificarSecoes(tela.host, true);
  verificarControles(tela.host, true);
}

async function recusarPublicacao(tela: TelaDePublicarDocumento, rota: string): Promise<void> {
  const recusa = problema(422, 'uniplus.validation.failed', 'Dados inválidos');
  tela.controller.expectOne(rota).flush(recusa.body, recusa.opts);
  await tick();
  tela.fixture.detectChanges();
}

async function concluirPublicacao(tela: TelaDePublicarDocumento, rota: string): Promise<void> {
  const requisicao = tela.controller.expectOne(rota);
  requisicao.flush({ atoId: ATO_AVISO }, { status: 201, statusText: 'Created' });
  await tick();
  tela.fixture.detectChanges();
  expect(tela.aberto()).toBe(false);
  expect(tela.publicados).toBe(1);
}

function verificarAnexoDurantePublicacao(tela: TelaDePublicarDocumento) {
  const anexo = tela.fixture.debugElement.queryAll(By.directive(FileUploadComponent))[1];
  const itens = anexo.componentInstance.itens();
  expect(itens).toHaveLength(1);
  expect(itens[0]).toMatchObject({ podeRetirar: false, podeTentarDeNovo: false });
  verificarAusenciaDeAcoes(tela);
  anexo.triggerEventHandler('itemRetirado', itens[0].id);
  expect(anexo.componentInstance.itens()).toEqual(itens);
  return itens;
}

function verificarAnexoAposPublicacao(tela: TelaDePublicarDocumento, id: string): void {
  const anexo = tela.fixture.debugElement.queryAll(By.directive(FileUploadComponent))[1];
  expect(anexo.componentInstance.itens()).toHaveLength(1);
  expect(anexo.componentInstance.itens()[0]).toMatchObject({ id, podeRetirar: true });
  expect(tela.host.querySelector('sel-anexos-da-publicacao')?.textContent).toContain('Remover');
}

function verificarAusenciaDeAcoes(tela: TelaDePublicarDocumento): void {
  const botoes = tela.host.querySelector('sel-anexos-da-publicacao')?.querySelectorAll('button');
  expect(
    Array.from(botoes ?? []).some((botao) =>
      /Remover|Tentar novamente/u.test(botao.textContent ?? ''),
    ),
  ).toBe(false);
}
