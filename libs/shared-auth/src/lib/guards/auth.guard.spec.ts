import { SessaoEncerrada } from '@uniplus/shared-auth/bootstrap';
import { TestBed } from '@angular/core/testing';
import { RouterStateSnapshot, UrlTree } from '@angular/router';
import { signal } from '@angular/core';
import { authGuard } from './auth.guard';
import { AuthService } from '../services/auth.service';

function runGuard(url = '/'): boolean | UrlTree {
  return TestBed.runInInjectionContext(() => {
    const result = authGuard({} as never, { url } as RouterStateSnapshot);
    if (typeof result === 'object' && result !== null && 'subscribe' in (result as object)) {
      throw new Error('authGuard should be sync');
    }
    return result as boolean | UrlTree;
  });
}

describe('authGuard', () => {
  function setup(authenticated: boolean, encerrada = false) {
    const login = vi.fn();
    const authServiceMock = {
      authenticated: signal(authenticated).asReadonly(),
      login,
      sessaoEncerrada: signal(encerrada).asReadonly(),
    } as unknown as AuthService;

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: SessaoEncerrada, useValue: { reabrir: vi.fn() } },
        { provide: AuthService, useValue: authServiceMock },
      ],
    });
    return { login };
  }

  it('aguarda a decisão quando a sessão foi encerrada', async () => {
    const { login } = setup(false, true);
    const resultado = TestBed.runInInjectionContext(() =>
      authGuard({} as never, { url: '/pedida' } as RouterStateSnapshot),
    );
    const concluida = vi.fn();
    expect(resultado).toBeInstanceOf(Promise);
    void (resultado as Promise<unknown>).then(concluida);
    await Promise.resolve();
    expect(concluida).not.toHaveBeenCalled();
    expect(login).not.toHaveBeenCalled();
  });

  it('permite navegação quando o usuário está autenticado', () => {
    const { login } = setup(true);
    expect(runGuard()).toBe(true);
    expect(login).not.toHaveBeenCalled();
  });

  it('bloqueia e dispara login() quando o usuário NÃO está autenticado', () => {
    const { login } = setup(false);
    expect(runGuard()).toBe(false);
    expect(login).toHaveBeenCalledTimes(1);
  });

  it('o login volta à rota que o guard bloqueou, não à página de onde se partiu', () => {
    const { login } = setup(false);
    runGuard('/inscricao/processo-1');
    expect(login).toHaveBeenCalledWith('/inscricao/processo-1');
  });
});
