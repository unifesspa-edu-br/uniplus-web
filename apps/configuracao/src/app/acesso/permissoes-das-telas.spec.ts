import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { AuthService, PermissoesService, SessaoEncerrada } from '@uniplus/shared-auth/bootstrap';
import { entradaPelaPermissao } from './permissoes-das-telas';

it('mantém a entrada pendente se a sessão terminar durante a consulta', async () => {
  const encerrada = signal(false);
  const login = vi.fn();
  const criarArvore = vi.fn();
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
      { provide: AuthService, useValue: { sessaoEncerrada: encerrada, login } },
      { provide: PermissoesService, useValue: { garantir, temAlguma: () => false } },
      { provide: Router, useValue: { createUrlTree: criarArvore } },
    ],
  });
  const concluiu = vi.fn();
  const resultado = TestBed.runInInjectionContext(() =>
    entradaPelaPermissao({} as never, {} as never),
  ) as Promise<unknown>;
  void resultado.then(concluiu);
  encerrada.set(true);
  liberar();
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  expect(concluiu).not.toHaveBeenCalled();
  expect(criarArvore).not.toHaveBeenCalled();
  expect(login).not.toHaveBeenCalled();
});
