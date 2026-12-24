import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { esperarBotaoDoRodapeEmOperacao, esperarOperacaoEmCurso } from '@uniplus/shared-testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  assentar,
  escolher,
  provedoresDosDialogos,
} from '../../acompanhamento/bancas/dialogos.testing';
import { criarDialogoDeDeferimentoEmConjunto } from './decisao-das-inscricoes.testing';
import { ParecerEmConjunto } from '../../parecer-da-banca/parecer-em-conjunto';
import { ATO_DA_HOMOLOGACAO } from './ato-da-homologacao';

const FRASE = 'Aguarde o deferimento das inscrições terminar.';

describe('Operação no deferimento em conjunto', () => {
  let http: HttpTestingController;
  function abrir() {
    TestBed.configureTestingModule({
      providers: [...provedoresDosDialogos(), ATO_DA_HOMOLOGACAO, ParecerEmConjunto],
    });
    http = TestBed.inject(HttpTestingController);
    return criarDialogoDeDeferimentoEmConjunto();
  }
  function responder() {
    http
      .expectOne((r) => r.url.endsWith('/motivos-de-decisao'))
      .flush([{ id: 'm', descricao: 'Favorável', sentido: { codigo: 'FAVORAVEL' } }]);
  }
  type Fixture = ReturnType<typeof abrir>;
  function elemento(fixture: Fixture, seletor: string): HTMLButtonElement {
    return fixture.nativeElement.querySelector(seletor) as HTMLButtonElement;
  }
  function principal(fixture: Fixture) {
    return elemento(fixture, 'button.btn--primary');
  }
  function cancelar(fixture: Fixture) {
    return elemento(fixture, 'button.btn--tertiary:not([aria-label])');
  }
  function grupo(fixture: Fixture) {
    return elemento(fixture, 'fieldset');
  }
  function fechar(fixture: Fixture) {
    return elemento(fixture, '[aria-label="Fechar"]');
  }
  async function pronto() {
    const fixture = abrir();
    responder();
    await assentar(fixture);
    return fixture;
  }
  async function ocupado(etapa: 'lendo' | 'enviando') {
    const fixture = abrir();
    TestBed.inject(ParecerEmConjunto).etapa.set(etapa);
    await assentar(fixture);
    responder();
    await assentar(fixture);
    return fixture;
  }
  async function incerto() {
    const fixture = await pronto();
    await escolher(fixture, 'Motivo', 'm');
    principal(fixture).click();
    http.expectOne((r) => r.method === 'POST').flush({}, { status: 503, statusText: 'Erro' });
    await assentar(fixture);
    return fixture;
  }
  function livre(fixture: Fixture) {
    for (const botao of [fechar(fixture), cancelar(fixture), principal(fixture)]) {
      expect(botao.hasAttribute('aria-disabled')).toBe(false);
      expect(botao.hasAttribute('aria-describedby')).toBe(false);
    }
    expect(fixture.nativeElement.querySelector('ui-dialog p[aria-live]')?.textContent).toBe('');
  }
  function verificarProgresso(fixture: Fixture, etapa: 'lendo' | 'enviando') {
    const raiz = fixture.nativeElement as HTMLElement;
    expect(raiz.textContent?.split(FRASE)).toHaveLength(2);
    const progresso = raiz.querySelector('p[role="status"][aria-live][id]');
    expect(progresso?.id).toMatch(/-progresso$/);
    expect(progresso?.textContent).toContain(etapa === 'lendo' ? 'Lendo as inscrições…' : '0 de 0');
  }
  function verificarParada(fixture: Fixture) {
    const parar = vi.spyOn(TestBed.inject(ParecerEmConjunto), 'parar');
    const botao = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button'),
    ).find((item) => item.textContent?.includes('Parar depois do pedido atual'));
    expect(botao?.hasAttribute('aria-disabled')).toBe(false);
    botao?.click();
    expect(parar).toHaveBeenCalledOnce();
  }
  function verificarRepeticao(fixture: Fixture) {
    esperarOperacaoEmCurso(fixture.nativeElement as HTMLElement, FRASE);
    esperarBotaoDoRodapeEmOperacao(principal(fixture));
    expect(principal(fixture).getAttribute('aria-describedby')).toBe(
      fechar(fixture).getAttribute('aria-describedby'),
    );
    principal(fixture).click();
    http.expectNone((r) => r.method === 'POST');
  }
  afterEach(() => http.verify());

  it.each(['lendo', 'enviando'] as const)('anuncia a operação ao estar %s', async (etapa) => {
    const fixture = await ocupado(etapa);
    const raiz = fixture.nativeElement as HTMLElement;
    esperarOperacaoEmCurso(raiz, FRASE);
    const id = fechar(fixture).getAttribute('aria-describedby');
    for (const botao of [cancelar(fixture), principal(fixture)]) {
      esperarBotaoDoRodapeEmOperacao(botao);
      expect(botao.getAttribute('aria-describedby')).toBe(id);
    }
    expect(principal(fixture).getAttribute('aria-busy')).toBe('true');
    expect(grupo(fixture).getAttribute('aria-describedby')).toBe(id);
    verificarProgresso(fixture, etapa);
  });

  it.each(['lendo', 'enviando'] as const)('impede fechar e reenviar ao estar %s', async (etapa) => {
    const fixture = await ocupado(etapa);
    const evento = new Event('cancel', { cancelable: true });
    fixture.nativeElement.querySelector('dialog')?.dispatchEvent(evento);
    expect(evento.defaultPrevented).toBe(true);
    fechar(fixture).click();
    cancelar(fixture).click();
    principal(fixture).click();
    expect(fixture.componentInstance.aberto()).toBe(true);
    http.expectNone((r) => r.method === 'POST');
    if (etapa === 'enviando') verificarParada(fixture);
  });

  it('deixa os controles livres sem operação', async () => {
    const fixture = await pronto();
    await escolher(fixture, 'Motivo', 'm');
    livre(fixture);
  });

  it('descreve Repetir durante uma nova tentativa', async () => {
    const fixture = await incerto();
    expect(principal(fixture).textContent).toContain('Repetir');
    livre(fixture);
    principal(fixture).click();
    const pedido = http.expectOne((r) => r.method === 'POST');
    await assentar(fixture);
    verificarRepeticao(fixture);
    pedido.flush({}, { status: 503, statusText: 'Erro' });
    await assentar(fixture);
  });

  it('remove o anúncio ao terminar a operação', async () => {
    const fixture = await ocupado('enviando');
    TestBed.inject(ParecerEmConjunto).etapa.set('ocioso');
    await assentar(fixture);
    await escolher(fixture, 'Motivo', 'm');
    livre(fixture);
    expect(fixture.nativeElement.textContent).not.toContain(FRASE);
  });
});
