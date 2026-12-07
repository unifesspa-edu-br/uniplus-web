import { SessaoEncerrada } from '@uniplus/shared-auth/bootstrap';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RouterStateSnapshot } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { acessoNegadoGuard } from './acesso-negado.guard';

describe('acessoNegadoGuard', () => {
  function executar(autenticado: boolean, encerrada = false) {
    const login = vi.fn();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: SessaoEncerrada, useValue: { reabrir: vi.fn() } },
        {
          provide: AuthService,
          useValue: {
            authenticated: signal(autenticado).asReadonly(),
            sessaoEncerrada: signal(encerrada).asReadonly(),
            login,
          },
        },
      ],
    });
    const resultado = TestBed.runInInjectionContext(() =>
      acessoNegadoGuard({} as never, { url: '/acesso-negado' } as RouterStateSnapshot),
    );
    return { resultado, login };
  }

  it('aguarda a decisão quando a sessão foi encerrada', async () => {
    const { resultado, login } = executar(false, true);
    const concluida = vi.fn();
    expect(resultado).toBeInstanceOf(Promise);
    void (resultado as Promise<unknown>).then(concluida);
    await Promise.resolve();
    expect(concluida).not.toHaveBeenCalled();
    expect(login).not.toHaveBeenCalled();
  });

  it('mostra a página a quem está autenticado', () => {
    const { resultado, login } = executar(true);
    expect(resultado).toBe(true);
    expect(login).not.toHaveBeenCalled();
  });

  it('sem sessão, leva ao login de volta à raiz do app, e não à página de acesso negado', () => {
    const { resultado, login } = executar(false);
    expect(resultado).toBe(false);
    expect(login).toHaveBeenCalledWith('/');
  });
});
