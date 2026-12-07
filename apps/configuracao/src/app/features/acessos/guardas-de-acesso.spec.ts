import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService, PermissoesService, SessaoEncerrada } from '@uniplus/shared-auth/bootstrap';
import { aguardarPermissoes } from './guardas-de-acesso';

it('mantém a navegação pendente se a sessão terminar durante a consulta', async () => {
  const encerrada = signal(false);
  let liberar!: () => void;
  const garantir = vi.fn(
    () =>
      new Promise<void>((resolve) => {
        liberar = resolve;
      }),
  );
  TestBed.configureTestingModule({
    providers: [
      { provide: SessaoEncerrada, useValue: { reabrir: vi.fn() } },
      { provide: AuthService, useValue: { sessaoEncerrada: encerrada } },
      { provide: PermissoesService, useValue: { garantir } },
    ],
  });
  const concluiu = vi.fn();
  const resultado = TestBed.runInInjectionContext(() =>
    aguardarPermissoes({} as never, {} as never),
  ) as Promise<unknown>;
  void resultado.then(concluiu);
  encerrada.set(true);
  liberar();
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  expect(concluiu).not.toHaveBeenCalled();
});

it('libera a navegação só depois de a consulta das permissões terminar', async () => {
  let liberar!: () => void;
  const garantir = () =>
    new Promise<void>((resolve) => {
      liberar = resolve;
    });
  TestBed.configureTestingModule({
    providers: [
      { provide: SessaoEncerrada, useValue: { reabrir: vi.fn() } },
      { provide: AuthService, useValue: { sessaoEncerrada: signal(false) } },
      { provide: PermissoesService, useValue: { garantir } },
    ],
  });
  const concluiu = vi.fn();
  const resultado = TestBed.runInInjectionContext(() =>
    aguardarPermissoes({} as never, {} as never),
  ) as Promise<unknown>;
  void resultado.then(concluiu);

  await new Promise((resolve) => setTimeout(resolve));
  expect(concluiu).not.toHaveBeenCalled();

  liberar();
  expect(await resultado).toBe(true);
});
