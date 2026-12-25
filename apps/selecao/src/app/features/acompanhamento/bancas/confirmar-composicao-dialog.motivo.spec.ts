import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ROTA_DA_BANCA_DA_FASE } from './bancas.testing';
import {
  LOCAL_DA_FASE,
  assentar,
  clicar,
  provedoresDosDialogos,
  recusar,
  textoDe,
} from './dialogos.testing';
import { ConfirmarComposicaoDialogComponent } from './confirmar-composicao-dialog.component';

type Dialogo = ComponentFixture<ConfirmarComposicaoDialogComponent>;
const ROTA = `${ROTA_DA_BANCA_DA_FASE}/designacoes/confirmacao`;

async function criar(): Promise<Dialogo> {
  const fixture = TestBed.createComponent(ConfirmarComposicaoDialogComponent);
  fixture.componentRef.setInput('local', LOCAL_DA_FASE);
  fixture.componentRef.setInput('emMontagem', 2);
  fixture.componentInstance.aberto.set(true);
  fixture.detectChanges();
  await assentar(fixture);
  return fixture;
}

async function abrir() {
  TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
  return { fixture: await criar(), http: TestBed.inject(HttpTestingController) };
}

function elemento<T extends Element>(fixture: Dialogo, seletor: string): T {
  const el = (fixture.nativeElement as HTMLElement).querySelector<T>(seletor);
  if (!el) throw new Error(`Elemento não encontrado: ${seletor}`);
  return el;
}

function botao(fixture: Dialogo, texto: string): HTMLButtonElement {
  const el = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button')).find(
    (item) => item.textContent?.includes(texto),
  );
  if (!el) throw new Error(`Botão não encontrado: ${texto}`);
  return el;
}

function descricao(el: Element): string | null | undefined {
  return document.getElementById(el.getAttribute('aria-describedby') ?? '')?.textContent?.trim();
}

async function enviar(fixture: Dialogo, http: HttpTestingController) {
  await clicar(fixture, 'Confirmar composição');
  return http.expectOne(ROTA);
}

async function enviando() {
  const contexto = await abrir();
  const req = await enviar(contexto.fixture, contexto.http);
  return { ...contexto, req };
}

describe('Motivos de indisponibilidade na confirmação', () => {
  it('oculta o spinner e preserva o nome do botão', async () => {
    const { fixture } = await enviando();
    const principal = botao(fixture, 'Confirmar composição');
    expect(principal.querySelector('ui-spinner [aria-hidden="true"]')).not.toBeNull();
    expect(principal.querySelector('ui-spinner [role=status], ui-spinner [aria-label]')).toBeNull();
    expect(principal.textContent?.trim()).toBe('Confirmar composição');
  });

  it('impede cancelar durante o envio e explica o motivo', async () => {
    const { fixture } = await enviando();
    const cancelar = botao(fixture, 'Cancelar');
    expect(cancelar.disabled).toBe(false);
    expect(cancelar.getAttribute('aria-disabled')).toBe('true');
    expect(descricao(cancelar)).toBe('Aguarde a confirmação da composição terminar.');
    expect(cancelar.getAttribute('aria-describedby')).toBe(
      elemento(fixture, '[aria-label="Fechar"]').getAttribute('aria-describedby'),
    );
    cancelar.click();
    expect(fixture.componentInstance.aberto()).toBe(true);
  });

  it('permite cancelar fora do envio', async () => {
    const { fixture } = await abrir();
    const cancelar = botao(fixture, 'Cancelar');
    expect(cancelar.hasAttribute('aria-disabled')).toBe(false);
    expect(cancelar.hasAttribute('aria-describedby')).toBe(false);
    cancelar.click();
    expect(fixture.componentInstance.aberto()).toBe(false);
  });

  it('descreve o botão principal somente durante o envio', async () => {
    const { fixture, http } = await abrir();
    const principal = botao(fixture, 'Confirmar composição');
    expect(principal.hasAttribute('aria-describedby')).toBe(false);
    await enviar(fixture, http);
    expect(descricao(principal)).toBe('Aguarde a confirmação da composição terminar.');
    expect(principal.getAttribute('aria-describedby')).toBe(
      elemento(fixture, '[aria-label="Fechar"]').getAttribute('aria-describedby'),
    );
  });

  it('explica a resposta incerta no diálogo', async () => {
    const { fixture, req } = await enviando();
    recusar(req, 503);
    await assentar(fixture);
    expect(textoDe(fixture)).toContain(
      'Não houve resposta ao envio anterior. Use «Repetir envio».',
    );
  });

  it('permite cancelar ou repetir após resposta incerta', async () => {
    const { fixture, req } = await enviando();
    recusar(req, 503);
    await assentar(fixture);
    const cancelar = botao(fixture, 'Cancelar');
    const repetir = botao(fixture, 'Repetir envio');
    expect(cancelar.disabled || cancelar.hasAttribute('aria-disabled')).toBe(false);
    expect(repetir.disabled || repetir.hasAttribute('aria-disabled')).toBe(false);
    cancelar.click();
    expect(fixture.componentInstance.aberto()).toBe(false);
  });

  it('repete o pedido e descreve o envio em andamento', async () => {
    const { fixture, http, req } = await enviando();
    recusar(req, 503);
    await assentar(fixture);
    await clicar(fixture, 'Repetir envio');
    const repetido = http.expectOne(ROTA);
    expect(repetido.request.body).toEqual(req.request.body);
    const principal = botao(fixture, 'Confirmar composição');
    expect(principal.getAttribute('aria-disabled')).toBe('true');
    expect(descricao(principal)).toBe('Aguarde a confirmação da composição terminar.');
    expect(principal.getAttribute('aria-describedby')).toBe(
      elemento(fixture, '[aria-label="Fechar"]').getAttribute('aria-describedby'),
    );
  });

  it('leva o foco ao aviso geral após recusa', async () => {
    const { fixture, req } = await enviando();
    recusar(req, 503);
    await assentar(fixture);
    expect(document.activeElement).toBe(elemento(fixture, '[data-recusa-geral]'));
  });

  it('preserva o botão principal durante o envio', async () => {
    const { fixture, http } = await abrir();
    const principal = botao(fixture, 'Confirmar composição');
    await enviar(fixture, http);
    expect(botao(fixture, 'Confirmar composição')).toBe(principal);
  });

  it('não repete ids com dois diálogos', async () => {
    await abrir();
    await criar();
    const ids = Array.from(document.querySelectorAll('[id]'), (item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
