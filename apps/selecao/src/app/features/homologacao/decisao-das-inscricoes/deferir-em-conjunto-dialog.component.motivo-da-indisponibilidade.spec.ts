import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { esperarFecharIndisponivel } from '@uniplus/shared-testing';
import { afterEach, describe, expect, it } from 'vitest';
import {
  assentar,
  escolher,
  provedoresDosDialogos,
} from '../../acompanhamento/bancas/dialogos.testing';
import { bloqueioDoMomento } from '../../processo-seletivo/wizard/shared/bloqueio-com-motivo';
import { criarDialogoDeDeferimentoEmConjunto, descrito } from './decisao-das-inscricoes.testing';
import { ParecerEmConjunto } from '../../parecer-da-banca/parecer-em-conjunto';
import {
  razoesDoBotaoEmConjunto,
  razoesDoCampoEmConjunto,
} from '../../parecer-da-banca/razoes-do-parecer-em-conjunto';
import { ATO_DA_HOMOLOGACAO } from './ato-da-homologacao';

describe('motivos da indisponibilidade do deferimento em conjunto', () => {
  let http: HttpTestingController;
  function abrir() {
    TestBed.configureTestingModule({
      providers: [...provedoresDosDialogos(), ATO_DA_HOMOLOGACAO, ParecerEmConjunto],
    });
    http = TestBed.inject(HttpTestingController);
    return criarDialogoDeDeferimentoEmConjunto();
  }
  function responder(vazio = false) {
    http
      .expectOne((r) => r.url.endsWith('/motivos-de-decisao'))
      .flush(vazio ? [] : [{ id: 'm', descricao: 'Favorável', sentido: { codigo: 'FAVORAVEL' } }]);
  }
  type Fixture = ReturnType<typeof abrir>;
  function elemento(fixture: Fixture, seletor: string): HTMLButtonElement {
    return fixture.nativeElement.querySelector(seletor) as HTMLButtonElement;
  }
  function verificarFraseVisivelDaOperacao(frase: Element | null) {
    expect(frase?.matches('.uni-dialog__operacao[aria-live="polite"]')).toBe(true);
    expect(frase?.matches('.sr-only')).toBe(false);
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
  async function pronto() {
    const fixture = abrir();
    responder();
    await assentar(fixture);
    return fixture;
  }
  async function interrompido() {
    const fixture = await pronto();
    TestBed.inject(ParecerEmConjunto).etapa.set('interrompido');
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
  async function ocupado(etapa: 'lendo' | 'enviando') {
    const fixture = abrir();
    TestBed.inject(ParecerEmConjunto).etapa.set(etapa);
    await assentar(fixture);
    responder();
    return fixture;
  }
  function estado() {
    return {
      ocupado: () => false,
      incerta: () => false,
      interrompidoSemIncerteza: () => false,
      carregando: () => false,
      falhaNaLeitura: () => false,
      semMotivo: () => false,
      motivoVazio: () => false,
    };
  }
  const ids = {
    progresso: 'progresso',
    aviso: 'aviso',
    carregando: 'carregando',
    semMotivo: 'semMotivo',
    falha: 'falha',
    escolhaOMotivo: 'escolha',
    interrompido: 'interrompido',
  };
  afterEach(() => http.verify());

  it('não indica falha quando ela não foi informada', () => {
    abrir();
    responder();
    expect(
      bloqueioDoMomento(razoesDoBotaoEmConjunto(estado(), ids, () => 'operacao')).motivo,
    ).toBeNull();
  });
  it('indica falha no botão quando informada', () => {
    abrir();
    responder();
    expect(
      bloqueioDoMomento(
        razoesDoBotaoEmConjunto({ ...estado(), falhaNaLeitura: () => true }, ids, () => 'operacao'),
      ).motivo,
    ).toBe('falha');
  });
  it('não bloqueia o campo por falha na leitura', () => {
    abrir();
    responder();
    expect(
      bloqueioDoMomento(
        razoesDoCampoEmConjunto({ ...estado(), falhaNaLeitura: () => true }, ids, () => 'operacao'),
      ).motivo,
    ).toBeNull();
  });
  it('explica o carregamento e mantém o botão focável', async () => {
    const fixture = abrir();
    const botao = principal(fixture);
    expect(botao.disabled).toBe(false);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    botao.focus();
    expect(document.activeElement).toBe(botao);
    expect(descrito(botao)?.textContent).toContain('Aguarde o carregamento dos motivos terminar.');
    expect(grupo(fixture).getAttribute('aria-describedby')).toBe(
      botao.getAttribute('aria-describedby'),
    );
    responder();
    await assentar(fixture);
  });
  it('impede o envio durante o carregamento', () => {
    const fixture = abrir();
    principal(fixture).click();
    http.expectNone((r) => r.method === 'POST');
    responder();
  });
  it('explica a escolha pendente e impede o envio', async () => {
    const fixture = await pronto();
    expect(descrito(principal(fixture))?.textContent).toContain(
      'Escolha o motivo para deferir as inscrições.',
    );
    principal(fixture).click();
    http.expectNone((r) => r.method === 'POST');
  });
  it('libera a confirmação e remove a explicação ao escolher', async () => {
    const fixture = await pronto();
    await escolher(fixture, 'Motivo', 'm');
    expect(principal(fixture).hasAttribute('aria-disabled')).toBe(false);
    expect(fixture.nativeElement.textContent).not.toContain(
      'Escolha o motivo para deferir as inscrições.',
    );
  });
  it('aponta para o alerta quando não há motivo', async () => {
    const fixture = abrir();
    responder(true);
    await assentar(fixture);
    expect(descrito(principal(fixture))?.textContent).toContain('Não há motivo cadastrado');
  });
  it('aponta para a falha ao carregar e impede o envio', async () => {
    const fixture = abrir();
    http
      .expectOne((r) => r.url.endsWith('/motivos-de-decisao'))
      .flush({}, { status: 500, statusText: 'Erro' });
    await assentar(fixture);
    const botao = principal(fixture);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(descrito(botao)?.textContent).toContain('Não foi possível carregar os motivos');
    expect(fixture.nativeElement.textContent).not.toContain(
      'Escolha o motivo para deferir as inscrições.',
    );
    botao.click();
    http.expectNone((r) => r.method === 'POST');
  });
  it.each(['lendo', 'enviando'] as const)('prioriza o andamento ao estar %s', async (etapa) => {
    const fixture = await ocupado(etapa);
    const andamento = descrito(principal(fixture));
    verificarFraseVisivelDaOperacao(andamento);
    expect(andamento?.textContent).toContain('Aguarde o deferimento das inscrições terminar.');
    expect(andamento?.id).toBe(
      elemento(fixture, 'button[aria-label="Fechar"]').getAttribute('aria-describedby'),
    );
    expect(descrito(cancelar(fixture))).toBe(andamento);
    expect(descrito(grupo(fixture))).toBe(andamento);
    esperarFecharIndisponivel(elemento(fixture, 'dialog'));
    expect(
      [principal(fixture), cancelar(fixture)].every((botao) => !botao.hasAttribute('disabled')),
    ).toBe(true);
  });
  it.each(['lendo', 'enviando'] as const)('impede ações ao estar %s', async (etapa) => {
    const fixture = await ocupado(etapa);
    cancelar(fixture).click();
    principal(fixture).click();
    expect(fixture.componentInstance.aberto()).toBe(true);
    http.expectNone((r) => r.method === 'POST');
  });
  it('explica a interrupção sem incerteza', async () => {
    const fixture = await interrompido();
    expect(descrito(grupo(fixture))?.textContent).toContain(
      'O pedido foi interrompido; feche e abra de novo para deferir outro grupo.',
    );
  });
  it('permite fechar após interrupção sem incerteza', async () => {
    const fixture = await interrompido();
    const fechar = cancelar(fixture);
    expect(fechar.textContent).toContain('Fechar');
    expect(fechar.hasAttribute('aria-disabled')).toBe(false);
    expect(fechar.hasAttribute('disabled')).toBe(false);
    fechar.click();
    expect(fixture.componentInstance.aberto()).toBe(false);
  });
  it('explica a incerteza sem exibir o texto de interrupção', async () => {
    const fixture = await incerto();
    expect(descrito(grupo(fixture))?.textContent).toContain(
      'Este é o envio anterior, sem confirmação',
    );
    expect(fixture.nativeElement.textContent).not.toContain(
      'O pedido foi interrompido; feche e abra de novo',
    );
  });
  it('disponibiliza a repetição após envio incerto', async () => {
    const fixture = await incerto();
    const repetir = principal(fixture);
    expect(repetir.textContent).toContain('Repetir');
    expect(repetir.hasAttribute('aria-disabled')).toBe(false);
    expect(repetir.hasAttribute('disabled')).toBe(false);
  });
  it('impede nova repetição durante o envio', async () => {
    const fixture = await incerto();
    const repetir = principal(fixture);
    repetir.click();
    const pedido = http.expectOne((r) => r.method === 'POST');
    await assentar(fixture);
    expect(repetir.getAttribute('aria-disabled')).toBe('true');
    verificarFraseVisivelDaOperacao(descrito(repetir));
    expect(descrito(repetir)?.textContent).toContain(
      'Aguarde o deferimento das inscrições terminar.',
    );
    expect(descrito(repetir)?.id).toBe(
      elemento(fixture, 'button[aria-label="Fechar"]').getAttribute('aria-describedby'),
    );
    repetir.click();
    http.expectNone((r) => r.method === 'POST');
    pedido.flush({}, { status: 503, statusText: 'Erro' });
    await assentar(fixture);
  });
  it('nomeia o grupo de motivos', async () => {
    const fixture = await pronto();
    expect(fixture.nativeElement.querySelector('fieldset legend')?.textContent).toBe(
      'Motivo do deferimento das inscrições escolhidas',
    );
  });
  it('distingue identificadores de dois diálogos', async () => {
    const primeiro = await pronto();
    const segundo = criarDialogoDeDeferimentoEmConjunto();
    responder();
    await assentar(segundo);
    const raizes = [primeiro.nativeElement as HTMLElement, segundo.nativeElement as HTMLElement];
    const identificadores = raizes.flatMap((raiz) =>
      Array.from(raiz.querySelectorAll('[id]'), (item) => item.id),
    );
    expect(new Set(identificadores).size).toBe(identificadores.length);
    expect(
      raizes.flatMap((raiz) => Array.from(raiz.querySelectorAll('button[disabled]'))),
    ).toHaveLength(0);
  });
});
