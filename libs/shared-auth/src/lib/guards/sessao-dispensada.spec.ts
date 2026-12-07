import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, RouterStateSnapshot } from '@angular/router';
import { RELOGIO } from '@uniplus/shared-core/relogio';
import {
  AuthService,
  PermissoesService,
  SessaoEncerrada,
  IR_A_PAGINA_INICIAL_PUBLICA,
} from '@uniplus/shared-auth/bootstrap';
import { AtividadeDaPessoa } from '../services/atividade-da-pessoa.service';
import { authGuard } from './auth.guard';
import { aguardarPermissoesComSessao, permissaoGuard } from './permissao.guard';

describe('navegação após dispensar a sessão encerrada', () => {
  const encerrada = signal(false);
  const autenticada = signal(false);
  const login = vi.fn();
  const atividade = { instante: 0 };
  const garantir = vi.fn(() => Promise.resolve());

  beforeEach(() => {
    encerrada.set(false);
    autenticada.set(false);
    atividade.instante = 0;
    login.mockReset();
    garantir.mockReset();
    garantir.mockResolvedValue();
    TestBed.configureTestingModule({
      providers: [
        {
          provide: AuthService,
          useValue: { authenticated: autenticada, sessaoEncerrada: encerrada, login },
        },
        { provide: PermissoesService, useValue: { garantir, temAlguma: () => true } },
        {
          provide: Router,
          useValue: { lastSuccessfulNavigation: () => ({}), createUrlTree: vi.fn() },
        },
        { provide: IR_A_PAGINA_INICIAL_PUBLICA, useValue: vi.fn() },
        { provide: RELOGIO, useValue: () => new Date(1000) },
        {
          provide: AtividadeDaPessoa,
          useValue: { houveDesde: (instante: number) => atividade.instante >= instante },
        },
      ],
    });
    const sessao = TestBed.inject(SessaoEncerrada);
    encerrada.set(true);
    TestBed.tick();
    sessao.dispensar();
    atividade.instante = 2000;
  });

  it.each(['auth', 'permissao', 'consulta', 'durante consulta'])(
    'reabre após ação da pessoa na entrada %s, sem login',
    async (entrada) => {
      const sessao = TestBed.inject(SessaoEncerrada);
      const reabrir = vi.spyOn(sessao, 'reabrir');
      const concluiu = vi.fn();
      if (entrada === 'durante consulta') {
        autenticada.set(true);
        encerrada.set(false);
        garantir.mockImplementationOnce(async () => {
          encerrada.set(true);
        });
      }
      const resultado = TestBed.runInInjectionContext(() => {
        if (entrada === 'consulta')
          return aguardarPermissoesComSessao(
            TestBed.inject(PermissoesService),
            TestBed.inject(AuthService),
          );
        const guarda = entrada === 'auth' ? authGuard : permissaoGuard('configuracao:campi:manter');
        return guarda({} as never, { url: '/protegida' } as RouterStateSnapshot);
      }) as Promise<unknown>;
      void resultado.then(concluiu);
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
      expect(reabrir).toHaveBeenCalledOnce();
      expect(sessao.aberto()).toBe(true);
      expect(concluiu).not.toHaveBeenCalled();
      expect(login).not.toHaveBeenCalled();
    },
  );
});
