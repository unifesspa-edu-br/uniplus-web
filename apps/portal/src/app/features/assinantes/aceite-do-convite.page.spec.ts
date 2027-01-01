import { HttpHeaders } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject, of, type Observable } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiOk, type ApiResult } from '@uniplus/shared-core/http';
import {
  ConvitesDeAssinanteApi,
  type ConviteDeAssinanteDto,
} from '@uniplus/shared-data/configuracao';
import {
  errorResult,
  ligarRelogioControlado,
  mockProblemDetails,
  passarOTempo,
} from '@uniplus/shared-testing';
import { situacaoDaNovaTentativa } from '../nova-tentativa.testing';
import { AceiteDoConvitePage } from './aceite-do-convite.page';
import {
  EVENTO_DE_CONVITE_RECEBIDO,
  esquecerReferencia,
  referenciaDoConvite,
  retirarReferenciaDoEndereco,
} from './referencia-do-convite';

const REFERENCIA = '01960000-0000-7000-8000-0000000000a1';
const OUTRA_REFERENCIA = '01960000-0000-7000-8000-0000000000a2';
const BOTAO = 'Aceitar o papel de assinante';
const INDISPONIVEL = 'Este convite não está disponível.';
const MUDOU = 'Os dados do convite mudaram. Confira a unidade e aceite de novo.';

function convite(nomeDaUnidade = 'CGA', eTag = '"1"'): ApiResult<ConviteDeAssinanteDto> {
  const dados = { nome: 'Betina Teste', nomeDaUnidade, revisaoDoAceite: 1 };
  return apiOk(dados, 200, new HttpHeaders({ ETag: eTag }));
}

const aceito = (): ApiResult<void> => apiOk(undefined, 204, new HttpHeaders());

function recusa(status: number): ApiResult<never> {
  return errorResult(mockProblemDetails({ status }), status);
}

function receber(referencia: string): void {
  window.history.replaceState(null, '', `/assinantes/aceite#referencia=${referencia}`);
  retirarReferenciaDoEndereco(window);
}

describe('AceiteDoConvitePage', () => {
  const api = {
    consultar: vi.fn<(referencia: string) => Observable<ApiResult<ConviteDeAssinanteDto>>>(),
    aceitar: vi.fn<(referencia: string, eTag: string) => Observable<ApiResult<void>>>(),
  };
  let fixture: ComponentFixture<AceiteDoConvitePage>;
  let tela: HTMLElement;

  const texto = (): string => (tela.textContent ?? '').replace(/\s+/g, ' ');
  const botao = (rotulo: string): HTMLButtonElement | undefined =>
    Array.from(tela.querySelectorAll('button')).find((b) => b.textContent?.trim() === rotulo);

  async function estabilizar(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  async function abrir(): Promise<void> {
    fixture = TestBed.createComponent(AceiteDoConvitePage);
    tela = fixture.nativeElement;
    document.body.append(tela);
    await estabilizar();
  }

  async function clicar(rotulo = BOTAO): Promise<void> {
    botao(rotulo)?.click();
    await estabilizar();
  }

  beforeEach(() => {
    window.sessionStorage.clear();
    api.consultar.mockReset().mockReturnValue(of(convite()));
    api.aceitar.mockReset().mockReturnValue(of(aceito()));
    TestBed.configureTestingModule({
      providers: [{ provide: ConvitesDeAssinanteApi, useValue: api }],
    });
    receber(REFERENCIA);
  });

  afterEach(() => {
    tela?.remove();
    vi.restoreAllMocks();
  });

  it('mostra o nome e a unidade e não mostra a referência', async () => {
    await abrir();

    expect(texto()).toContain(
      'A unidade CGA cadastrou você para assinar documentos dos processos.',
    );
    expect(texto()).toContain('Betina Teste');
    expect(tela.innerHTML).not.toContain(REFERENCIA);
    expect(api.consultar).toHaveBeenCalledWith(REFERENCIA);
  });

  it('aceita com o ETag lido, confirma, apaga a referência e leva o foco ao título', async () => {
    await abrir();

    await clicar();

    expect(api.aceitar).toHaveBeenCalledWith(REFERENCIA, '"1"');
    expect(texto()).toContain(
      'Aceite registrado. Você já pode ser escolhido como assinante pela unidade CGA.',
    );
    expect(referenciaDoConvite(window)).toBeNull();
    expect(document.activeElement).toBe(tela.querySelector('h1'));
  });

  it('um segundo clique durante o envio não manda outro pedido, e o botão continua focável', async () => {
    api.aceitar.mockReturnValue(new Subject<ApiResult<void>>());
    await abrir();

    await clicar();
    await clicar();

    expect(api.aceitar).toHaveBeenCalledTimes(1);
    expect(botao(BOTAO)?.getAttribute('aria-disabled')).toBe('true');
    expect(botao(BOTAO)?.disabled).toBe(false);
    expect(texto()).toContain('Enviando o aceite');
  });

  it.each(['na leitura', 'no aceite'])(
    'o convite indisponível %s mostra o mesmo texto e apaga a referência',
    async (quando) => {
      if (quando === 'na leitura') api.consultar.mockReturnValue(of(recusa(404)));
      api.aceitar.mockReturnValue(of(recusa(404)));
      await abrir();

      await clicar();

      expect(texto()).toContain(INDISPONIVEL);
      expect(texto()).not.toContain('Betina Teste');
      expect(referenciaDoConvite(window)).toBeNull();
      expect(document.activeElement).toBe(tela.querySelector('h1'));
    },
  );

  it.each(['', 'fora-do-formato'])(
    'com a referência "%s", mostra o indisponível sem chamar a API',
    async (referencia) => {
      esquecerReferencia(window, REFERENCIA);
      if (referencia) receber(referencia);

      await abrir();

      expect(texto()).toContain(INDISPONIVEL);
      expect(api.consultar).not.toHaveBeenCalled();
    },
  );

  it('no 412, lê de novo, mostra a unidade atual, avisa e não reenvia', async () => {
    api.consultar.mockReturnValueOnce(of(convite())).mockReturnValue(of(convite('CEPS', '"2"')));
    api.aceitar.mockReturnValueOnce(of(recusa(412))).mockReturnValue(of(aceito()));
    await abrir();

    await clicar();

    expect(texto()).toContain(MUDOU);
    expect(texto()).toContain('A unidade CEPS cadastrou você');
    expect(api.aceitar).toHaveBeenCalledTimes(1);
    await clicar();
    expect(api.aceitar).toHaveBeenLastCalledWith(REFERENCIA, '"2"');
  });

  it.each([
    [0, 'Sem resposta do servidor'],
    [409, 'Não foi possível concluir'],
    [500, 'Não foi possível concluir'],
  ])(
    'no aceite com falha %s, conserva a referência e lê de novo antes de outro envio',
    async (status, titulo) => {
      api.aceitar.mockReturnValueOnce(of(recusa(status)));
      await abrir();

      await clicar();

      expect(texto()).toContain(titulo);
      expect(botao(BOTAO)).toBeUndefined();
      expect(referenciaDoConvite(window)).toBe(REFERENCIA);
      expect(document.activeElement).toBe(tela.querySelector('h1'));
      await clicar('Tentar novamente');
      expect(api.consultar).toHaveBeenCalledTimes(2);
      expect(api.aceitar).toHaveBeenCalledTimes(1);
      expect(botao(BOTAO)).toBeDefined();
    },
  );

  it('o mesmo link de novo durante o envio não libera um segundo aceite', async () => {
    const resposta = new Subject<ApiResult<void>>();
    api.aceitar.mockReturnValue(resposta);
    await abrir();
    await clicar();

    receber(REFERENCIA);
    window.dispatchEvent(new Event(EVENTO_DE_CONVITE_RECEBIDO));
    await estabilizar();
    await clicar();
    resposta.next(aceito());
    await estabilizar();

    expect(api.aceitar).toHaveBeenCalledTimes(1);
    expect(api.consultar).toHaveBeenCalledTimes(1);
    expect(texto()).toContain('Aceite registrado.');
  });

  it('a primeira falha do convite novo não é anunciada como nova tentativa repetida', async () => {
    ligarRelogioControlado();
    try {
      const retryDoAnterior = new Subject<ApiResult<ConviteDeAssinanteDto>>();
      api.consultar
        .mockReset()
        .mockReturnValueOnce(of(recusa(500)))
        .mockReturnValueOnce(retryDoAnterior)
        .mockReturnValueOnce(of(recusa(500)))
        .mockReturnValue(of(convite('CEPS')));
      fixture = TestBed.createComponent(AceiteDoConvitePage);
      tela = fixture.nativeElement;
      document.body.append(tela);
      fixture.detectChanges();
      await passarOTempo(0);
      fixture.detectChanges();

      botao('Tentar novamente')?.click();
      await passarOTempo(0);
      fixture.detectChanges();

      receber(OUTRA_REFERENCIA);
      window.dispatchEvent(new Event(EVENTO_DE_CONVITE_RECEBIDO));
      fixture.detectChanges();
      await passarOTempo(0);
      fixture.detectChanges();

      expect(texto()).not.toContain('também falhou');
      expect(situacaoDaNovaTentativa(tela)).toBe('');

      botao('Tentar novamente')?.click();
      await passarOTempo(0);
      fixture.detectChanges();
      await passarOTempo(0);
      fixture.detectChanges();
      expect(texto()).toContain('A unidade CEPS cadastrou você');
      retryDoAnterior.complete();
    } finally {
      vi.useRealTimers();
    }
  });

  it('um link novo na mesma aba troca o convite, e a resposta do anterior é ignorada', async () => {
    const respostaDoAnterior = new Subject<ApiResult<void>>();
    api.aceitar.mockReturnValueOnce(respostaDoAnterior);
    await abrir();
    await clicar();

    api.consultar.mockReturnValue(of(convite('CEPS')));
    receber(OUTRA_REFERENCIA);
    window.dispatchEvent(new Event(EVENTO_DE_CONVITE_RECEBIDO));
    respostaDoAnterior.next(aceito());
    await estabilizar();

    expect(api.consultar).toHaveBeenLastCalledWith(OUTRA_REFERENCIA);
    expect(texto()).toContain('A unidade CEPS cadastrou você');
    expect(texto()).not.toContain('Aceite registrado');
    expect(referenciaDoConvite(window)).toBe(OUTRA_REFERENCIA);
  });
});
