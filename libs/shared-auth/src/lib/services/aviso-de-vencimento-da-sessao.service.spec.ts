import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import type { LimiteDaSessao, PrazoDaCredencial } from '../models/prazo-da-credencial';
import { AuthService } from './auth.service';
import { AvisoDeVencimentoDaSessao } from './aviso-de-vencimento-da-sessao.service';

const INICIO = new Date('2026-11-27T12:00:00Z').getTime();
const SEGUNDO = 1000;

function sessaoQueVenceEm(segundos: number, limite: LimiteDaSessao = 'inatividade') {
  return {
    venceEm: INICIO + segundos * SEGUNDO,
    limite,
  } satisfies PrazoDaCredencial;
}

function preparar(segundos = 1800, limite: LimiteDaSessao = 'inatividade') {
  const prazoDaCredencial = signal<PrazoDaCredencial | null>(sessaoQueVenceEm(segundos, limite));
  const refreshToken = vi.fn(async () => 'renovado');
  const login = vi.fn(async () => undefined);
  const encerrarParaEntrarDeNovo = vi.fn(async () => undefined);
  const sessaoEncerrada = vi.fn(() => false);
  const currentNavigation = vi.fn<() => { finalUrl: { toString: () => string } } | null>(
    () => null,
  );
  TestBed.configureTestingModule({
    providers: [
      {
        provide: AuthService,
        useValue: {
          prazoDaCredencial,
          refreshToken,
          login,
          encerrarParaEntrarDeNovo,
          sessaoEncerrada,
        },
      },
      { provide: Router, useValue: { url: '/processo-seletivo/novo', currentNavigation } },
    ],
  });
  const aviso = TestBed.inject(AvisoDeVencimentoDaSessao);
  TestBed.tick();
  return {
    aviso,
    prazoDaCredencial,
    refreshToken,
    login,
    encerrarParaEntrarDeNovo,
    sessaoEncerrada,
    currentNavigation,
  };
}

function passar(segundos: number): void {
  vi.advanceTimersByTime(segundos * SEGUNDO);
  TestBed.tick();
}

describe('AvisoDeVencimentoDaSessao', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    vi.setSystemTime(INICIO);
  });
  afterEach(() => vi.useRealTimers());

  it('abre faltando dois minutos para o vencimento, e não antes', () => {
    const { aviso } = preparar(600);

    passar(600 - 121);
    expect(aviso.aberto()).toBe(false);

    passar(1);
    expect(aviso.aberto()).toBe(true);
    expect(aviso.restanteEmSegundos()).toBe(120);
  });

  it('abre aos 120 s do fim quando a credencial dura 1800 s, em passos de um minuto', () => {
    const { aviso } = preparar(1800);

    for (let minuto = 0; minuto < 27; minuto += 1) passar(60);
    expect(aviso.aberto()).toBe(false);

    passar(60);
    expect(aviso.aberto()).toBe(true);
  });

  it('atualiza o tempo que falta enquanto está aberto', () => {
    const { aviso } = preparar(100);

    passar(30);

    expect(aviso.restanteEmSegundos()).toBe(70);
  });

  it('fecha quando o prazo se vence ou a sessão acaba', () => {
    const { aviso, prazoDaCredencial } = preparar(100);
    expect(aviso.aberto()).toBe(true);

    prazoDaCredencial.set(null);
    TestBed.tick();

    expect(aviso.aberto()).toBe(false);
  });

  it('oferece continuar quando o limite é a inatividade', () => {
    const { aviso } = preparar(100, 'inatividade');

    expect(aviso.situacao()).toBe('podeContinuar');
  });

  it('só oferece entrar de novo quando o limite é o período máximo', () => {
    const { aviso } = preparar(100, 'periodoMaximo');

    expect(aviso.situacao()).toBe('soEntrandoDeNovo');
  });

  it('com o período máximo a menos de dois minutos, ao carregar a página, abre sem pedir renovação', () => {
    const { aviso, refreshToken } = preparar(90, 'periodoMaximo');

    expect(aviso.aberto()).toBe(true);
    expect(aviso.situacao()).toBe('soEntrandoDeNovo');
    expect(refreshToken).not.toHaveBeenCalled();
  });

  it('com o período máximo longe do fim, ao carregar a página, o aviso fica fechado', () => {
    const { aviso } = preparar(1800, 'periodoMaximo');

    expect(aviso.aberto()).toBe(false);
  });

  it('com a inatividade a menos de dois minutos, ao carregar a página, oferece continuar', () => {
    const { aviso } = preparar(90, 'inatividade');

    expect(aviso.aberto()).toBe(true);
    expect(aviso.situacao()).toBe('podeContinuar');
  });

  it('continuar com prazo novo fecha o aviso', async () => {
    const { aviso, prazoDaCredencial, refreshToken } = preparar(100);
    refreshToken.mockImplementationOnce(async () => {
      prazoDaCredencial.set(sessaoQueVenceEm(1900));
      return 'renovado';
    });

    await aviso.continuar();
    TestBed.tick();

    expect(refreshToken).toHaveBeenCalledWith(-1);
    expect(aviso.aberto()).toBe(false);
  });

  it('continuar sem prazo novo passa a oferecer só entrar de novo', async () => {
    const { aviso } = preparar(100);

    await aviso.continuar();

    expect(aviso.aberto()).toBe(true);
    expect(aviso.situacao()).toBe('soEntrandoDeNovo');
  });

  it('continuar que falha, sem renovar, continua oferecendo tentar de novo', async () => {
    const { aviso, refreshToken } = preparar(100);
    refreshToken.mockResolvedValueOnce('nao-renovado');

    await aviso.continuar();

    expect(aviso.situacao()).toBe('podeContinuar');
  });

  it('continuar sem resposta do login mantém o aviso aberto e expõe a mensagem', async () => {
    const { aviso, refreshToken, login, encerrarParaEntrarDeNovo } = preparar(100);
    refreshToken.mockResolvedValueOnce('sem-resposta');

    await aviso.continuar();

    expect(aviso.aberto()).toBe(true);
    expect(aviso.situacao()).toBe('podeContinuar');
    expect(login).not.toHaveBeenCalled();
    expect(encerrarParaEntrarDeNovo).not.toHaveBeenCalled();
    expect(aviso.mensagemSemResposta()).toBe(
      'O servidor de login não respondeu. A sessão não foi renovada e continua ativa. ' +
        'Tente de novo em instantes.',
    );
  });

  it('entrar de novo sem resposta do login não navega, mantém o aviso aberto e expõe a mensagem', async () => {
    const { aviso, refreshToken, login, encerrarParaEntrarDeNovo } = preparar(100);
    refreshToken.mockResolvedValueOnce('sem-resposta');

    await aviso.entrarDeNovo();

    expect(aviso.aberto()).toBe(true);
    expect(login).not.toHaveBeenCalled();
    expect(encerrarParaEntrarDeNovo).not.toHaveBeenCalled();
    expect(aviso.mensagemSemResposta()).toBe(
      'O servidor de login não respondeu. A sessão não foi reiniciada, e o que você preencheu não ' +
        'se perdeu. Tente de novo em instantes.',
    );
  });

  it('limpa a mensagem a cada nova tentativa', async () => {
    const { aviso, refreshToken } = preparar(100);
    refreshToken.mockResolvedValueOnce('sem-resposta');
    await aviso.continuar();
    expect(aviso.mensagemSemResposta()).not.toBeNull();

    refreshToken.mockResolvedValueOnce('nao-renovado');
    await aviso.continuar();

    expect(aviso.mensagemSemResposta()).toBeNull();
  });

  it('limpa a mensagem ao fechar ou dispensar o aviso', async () => {
    const { aviso, refreshToken, prazoDaCredencial } = preparar(100);
    refreshToken.mockResolvedValueOnce('sem-resposta');
    await aviso.continuar();

    prazoDaCredencial.set(null);
    TestBed.tick();
    expect(aviso.mensagemSemResposta()).toBeNull();

    prazoDaCredencial.set(sessaoQueVenceEm(100));
    TestBed.tick();
    refreshToken.mockResolvedValueOnce('sem-resposta');
    await aviso.continuar();
    aviso.dispensar();
    expect(aviso.mensagemSemResposta()).toBeNull();
  });

  it('entrar de novo, com a sessão ainda viva, a encerra para começar outra e volta à rota', async () => {
    const { aviso, login, encerrarParaEntrarDeNovo, refreshToken } = preparar(100);

    await aviso.entrarDeNovo();

    expect(refreshToken).toHaveBeenCalledWith(-1);
    expect(encerrarParaEntrarDeNovo).toHaveBeenCalledWith('/processo-seletivo/novo');
    expect(login).not.toHaveBeenCalled();
  });

  it('entrar de novo, com a sessão já encerrada por outra aba, só entra, sem encerrar a nova', async () => {
    const { aviso, login, encerrarParaEntrarDeNovo, sessaoEncerrada } = preparar(100);
    sessaoEncerrada.mockReturnValue(true);

    await aviso.entrarDeNovo();

    expect(login).toHaveBeenCalledWith('/processo-seletivo/novo');
    expect(encerrarParaEntrarDeNovo).not.toHaveBeenCalled();
  });

  it.each([false, true])(
    'usa a rota pendente ao entrar de novo (sessão encerrada: %s)',
    async (encerrada) => {
      const { aviso, login, encerrarParaEntrarDeNovo, sessaoEncerrada, currentNavigation } =
        preparar(100);
      sessaoEncerrada.mockReturnValue(encerrada);
      currentNavigation.mockReturnValue({ finalUrl: { toString: () => '/pedida?passo=4' } });
      await aviso.entrarDeNovo();
      expect(encerrada ? login : encerrarParaEntrarDeNovo).toHaveBeenCalledWith('/pedida?passo=4');
    },
  );

  it('dispensado, não reabre para o mesmo vencimento', () => {
    const { aviso } = preparar(100);

    aviso.dispensar();
    passar(60);

    expect(aviso.aberto()).toBe(false);
  });

  it('um vencimento novo depois de dispensar volta a avisar', () => {
    const { aviso, prazoDaCredencial } = preparar(100);
    aviso.dispensar();

    prazoDaCredencial.set(sessaoQueVenceEm(200));
    passar(100);

    expect(aviso.aberto()).toBe(true);
  });
});
