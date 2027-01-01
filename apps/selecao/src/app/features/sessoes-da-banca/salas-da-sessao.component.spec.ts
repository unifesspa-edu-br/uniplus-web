import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { HttpHeaders } from '@angular/common/http';
import { apiFailure, apiOk, type ApiResult } from '@uniplus/shared-core/http';
import { SessoesDaBancaApi, type LinksDaSessaoDto } from '@uniplus/shared-data/selecao';
import { esperarUmTurno } from '@uniplus/shared-testing';
import { Subject, of, type Observable } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { linhaDaSessao } from './linha-da-sessao';
import { SalasDaSessaoComponent } from './salas-da-sessao.component';
import { sessaoPorVideo } from './sessoes-da-banca.testing';

const LOCAL = { processoId: 'p', faseId: 'f', etapaId: 'e', bancaId: 'b' };
const SALA = 'https://sala.exemplo.invalid/entrevista';

const links = vi.fn<() => Observable<ApiResult<LinksDaSessaoDto>>>();
const aba = { opener: window as Window | null, location: { href: '' }, close: vi.fn() };
let abrirJanela: ReturnType<typeof vi.spyOn>;

function comLinks(dados: LinksDaSessaoDto): void {
  links.mockReturnValue(of(apiOk(dados, 200, new HttpHeaders())));
}

function montar(sessao = sessaoPorVideo()): ComponentFixture<SalasDaSessaoComponent> {
  const fixture = TestBed.createComponent(SalasDaSessaoComponent);
  fixture.componentRef.setInput('local', LOCAL);
  fixture.componentRef.setInput('linha', linhaDaSessao(sessao, []));
  fixture.detectChanges();
  document.body.appendChild(fixture.nativeElement);
  return fixture;
}

function botoes(fixture: ComponentFixture<unknown>): HTMLButtonElement[] {
  return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button'));
}

async function abrir(fixture: ComponentFixture<unknown>): Promise<string> {
  botoes(fixture)[0].click();
  await esperarUmTurno();
  fixture.detectChanges();
  return (fixture.nativeElement as HTMLElement).textContent ?? '';
}

beforeEach(() => {
  aba.opener = window;
  aba.location.href = '';
  aba.close.mockClear();
  links.mockReset();
  abrirJanela = vi.spyOn(window, 'open').mockReturnValue(aba as unknown as Window);
  TestBed.configureTestingModule({
    providers: [{ provide: SessoesDaBancaApi, useValue: { links } }],
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('salas da sessão: os botões', () => {
  it('oferece só a sala cujo link foi informado, citando a sessão no nome', () => {
    const fixture = montar();

    expect(botoes(fixture).map((botao) => botao.textContent?.trim())).toEqual([
      'Abrir a sala da entrevista, sessão de 04/02/2027, das 09:00 às 09:30, inscrição 20270000789, Pessoa de Exemplo, abre em nova aba',
    ]);
  });

  it('não oferece botão na sessão sem link informado', () => {
    const fixture = montar(sessaoPorVideo({ linkDaEntrevistaInformado: false }));

    expect(botoes(fixture)).toEqual([]);
  });

  it('pede o endereço no clique, leva a nova aba até ele e não o escreve na tela', async () => {
    comLinks({ linkDaEntrevista: SALA });
    const fixture = montar();
    expect(links).not.toHaveBeenCalled();

    await abrir(fixture);

    expect(links).toHaveBeenCalledWith(LOCAL, 's2');
    expect([aba.location.href, aba.opener]).toEqual([SALA, null]);
    expect((fixture.nativeElement as HTMLElement).outerHTML).not.toContain('sala.exemplo');
  });
});

describe('salas da sessão: enquanto uma abre', () => {
  it('diz aos botões por que esperam, e recusa o segundo clique', async () => {
    links.mockReturnValue(new Subject());
    const fixture = montar(sessaoPorVideo({ linkDaDiscussaoInformado: true }));
    expect(botoes(fixture).map((botao) => botao.getAttribute('aria-describedby'))).toEqual([
      null,
      null,
    ]);

    await abrir(fixture);
    botoes(fixture)[1].click();

    for (const botao of botoes(fixture)) {
      expect(botao.getAttribute('aria-disabled')).toBe('true');
      const id = botao.getAttribute('aria-describedby') ?? '';
      expect(document.getElementById(id)?.textContent).toBe('Aguarde a sala abrir.');
    }
    expect(links).toHaveBeenCalledTimes(1);
  });
});

describe('salas da sessão: quando não abre', () => {
  it('avisa quando o navegador bloqueia a aba, sem pedir o endereço', async () => {
    abrirJanela.mockReturnValue(null);

    const texto = await abrir(montar());

    expect(texto).toContain('O navegador bloqueou a nova aba.');
    expect(links).not.toHaveBeenCalled();
  });

  it.each([
    [{}, 'O link não está mais informado nesta sessão.'],
    [{ linkDaEntrevista: 'javascript:alert(1)' }, 'não é um endereço seguro'],
  ])('fecha a aba quando o endereço %o não serve', async (dados, mensagem) => {
    comLinks(dados);

    const texto = await abrir(montar());

    expect(texto).toContain(mensagem);
    expect(aba.close).toHaveBeenCalled();
    expect(aba.location.href).toBe('');
  });

  async function recusada(status: number, title: string) {
    const problema = { type: '', title, status, code: 'x', traceId: '' };
    links.mockReturnValue(of(apiFailure(problema, status, new HttpHeaders())));
    const fixture = montar();
    const semSessao = vi.fn();
    fixture.componentInstance.sessaoNaoEncontrada.subscribe(semSessao);
    return { texto: await abrir(fixture), semSessao };
  }

  it('sem a sessão, avisa quem mostra a lista e não escreve na linha', async () => {
    const { texto, semSessao } = await recusada(404, 'Sessão não encontrada.');

    expect(texto).not.toContain('Sessão não encontrada.');
    expect(semSessao).toHaveBeenCalledTimes(1);
    expect(aba.close).toHaveBeenCalled();
  });

  it('nas demais recusas, diz o motivo na linha e não avisa que falta a sessão', async () => {
    const { texto, semSessao } = await recusada(409, 'A sessão não admite a abertura.');

    expect(texto).toContain('A sessão não admite a abertura.');
    expect(semSessao).not.toHaveBeenCalled();
  });
});
