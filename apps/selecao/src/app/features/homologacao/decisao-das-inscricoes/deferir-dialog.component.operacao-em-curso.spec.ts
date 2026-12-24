import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { esperarBotaoDoRodapeEmOperacao, esperarOperacaoEmCurso } from '@uniplus/shared-testing';
import { describe, expect, it } from 'vitest';
import {
  assentar,
  escolher,
  provedoresDosDialogos,
  recusar,
} from '../../acompanhamento/bancas/dialogos.testing';
import { criarDialogoDeDeferimento, descrito } from './decisao-das-inscricoes.testing';
import { EnviosDaDecisao } from './envios-da-decisao';
import { ATO_DA_HOMOLOGACAO } from './ato-da-homologacao';

const FRASE = 'Aguarde o deferimento da inscrição terminar.';

function abrir() {
  TestBed.configureTestingModule({
    providers: [...provedoresDosDialogos(), ATO_DA_HOMOLOGACAO, EnviosDaDecisao],
  });
  const http = TestBed.inject(HttpTestingController);
  const fixture = criarDialogoDeDeferimento({ id: 'i', numero: '', nome: '' });
  return { http, fixture, raiz: fixture.nativeElement as HTMLElement };
}

function botao(raiz: HTMLElement, nome: string): HTMLButtonElement {
  const item = Array.from(raiz.querySelectorAll('button')).find((b) =>
    b.textContent?.trim().includes(nome),
  );
  if (!item) throw new Error(`Botão ausente: ${nome}`);
  return item;
}

function fechar(raiz: HTMLElement): HTMLButtonElement {
  const item = raiz.querySelector<HTMLButtonElement>('[aria-label="Fechar"]');
  if (!item) throw new Error('Botão de fechar ausente');
  return item;
}

async function carregar(ctx: ReturnType<typeof abrir>) {
  ctx.http
    .expectOne((r) => r.url.endsWith('/motivos-de-decisao'))
    .flush([{ id: 'm', descricao: 'Favorável', sentido: { codigo: 'FAVORAVEL' } }]);
  await assentar(ctx.fixture);
}

async function enviar() {
  const ctx = abrir();
  await carregar(ctx);
  await escolher(ctx.fixture, 'Motivo', 'm');
  botao(ctx.raiz, 'Deferir inscrição').click();
  await assentar(ctx.fixture);
  const pedido = ctx.http.expectOne((r) => r.method === 'POST');
  return { ...ctx, pedido };
}

function esperarLivre(raiz: HTMLElement) {
  for (const item of [fechar(raiz), botao(raiz, 'Cancelar'), botao(raiz, 'Deferir inscrição')]) {
    expect(item.hasAttribute('aria-disabled')).toBe(false);
    expect(item.hasAttribute('aria-describedby')).toBe(false);
  }
  expect(raiz.querySelector('ui-dialog p[aria-live]')?.textContent).toBe('');
}

describe('Operação no deferimento', () => {
  it('anuncia a operação nos controles', async () => {
    const { raiz } = await enviar();
    esperarOperacaoEmCurso(raiz, FRASE);
    const id = fechar(raiz).getAttribute('aria-describedby');
    for (const nome of ['Cancelar', 'Deferir inscrição']) {
      const item = botao(raiz, nome);
      esperarBotaoDoRodapeEmOperacao(item);
      expect(item.getAttribute('aria-describedby')).toBe(id);
    }
    expect(botao(raiz, 'Deferir inscrição').getAttribute('aria-busy')).toBe('true');
    expect(raiz.querySelector('fieldset')?.getAttribute('aria-describedby')).toBe(id);
    expect(raiz.textContent?.split(FRASE)).toHaveLength(2);
    expect(raiz.textContent).not.toContain('Registrando o parecer…');
  });

  it('impede fechar e repetir durante o envio', async () => {
    const { fixture, http, raiz } = await enviar();
    const evento = new Event('cancel', { cancelable: true });
    raiz.querySelector('dialog')?.dispatchEvent(evento);
    expect(evento.defaultPrevented).toBe(true);
    fechar(raiz).click();
    botao(raiz, 'Cancelar').click();
    botao(raiz, 'Deferir inscrição').click();
    expect(fixture.componentInstance.aberto()).toBe(true);
    http.expectNone((r) => r.method === 'POST');
  });

  it('deixa os controles livres sem envio', async () => {
    const ctx = abrir();
    await carregar(ctx);
    esperarLivre(ctx.raiz);
  });

  it('explica o carregamento sem bloquear o fechamento', async () => {
    const ctx = abrir();
    expect(fechar(ctx.raiz).hasAttribute('aria-disabled')).toBe(false);
    expect(fechar(ctx.raiz).hasAttribute('aria-describedby')).toBe(false);
    expect(ctx.raiz.querySelector('ui-dialog p[aria-live]')?.textContent).toBe('');
    expect(descrito(botao(ctx.raiz, 'Deferir inscrição'))?.textContent).toContain(
      'Aguarde o carregamento dos motivos terminar.',
    );
    await carregar(ctx);
  });

  it('remove o anúncio após recusa', async () => {
    const { fixture, pedido, raiz } = await enviar();
    recusar(pedido, 409);
    await assentar(fixture);
    esperarLivre(raiz);
    expect(raiz.textContent).not.toContain(FRASE);
  });
});
