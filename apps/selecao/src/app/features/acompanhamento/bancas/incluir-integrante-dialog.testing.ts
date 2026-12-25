import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import axe from 'axe-core';
import { AuthService } from '@uniplus/shared-auth/bootstrap';
import { authErrorInterceptor } from '@uniplus/shared-auth/interceptors';

import {
  LOCAL_DA_FASE,
  assentar,
  escolher,
  escrever,
  provedoresDosDialogos,
} from './dialogos.testing';
import { IncluirIntegranteDialogComponent } from './incluir-integrante-dialog.component';
import { PESSOA_ESCOLHIVEL, portariasDaAnaliseDeTeste } from './portaria/portaria.testing';

export type DialogoDeInclusao = ComponentFixture<IncluirIntegranteDialogComponent>;

export interface DialogoAberto {
  readonly fixture: DialogoDeInclusao;
  readonly http: HttpTestingController;
}

/** Cria a janela de inclusão na banca da fase, já aberta. */
export async function criarInclusao(): Promise<DialogoDeInclusao> {
  const fixture = TestBed.createComponent(IncluirIntegranteDialogComponent);
  fixture.componentRef.setInput('local', LOCAL_DA_FASE);
  fixture.componentRef.setInput('analiseId', 'a1');
  fixture.componentInstance.aberto.set(true);
  fixture.detectChanges();
  await assentar(fixture);
  return fixture;
}

export function configurarInclusao(): void {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([authErrorInterceptor])),
      ...provedoresDosDialogos(undefined, [portariasDaAnaliseDeTeste]),
      { provide: AuthService, useValue: {} },
    ],
  });
}

export async function abrirDialogoDeInclusao(): Promise<DialogoAberto> {
  configurarInclusao();
  const fixture = await criarInclusao();
  return { fixture, http: TestBed.inject(HttpTestingController) };
}

/** Escolhe a pessoa da portaria e preenche o resto do formulário. */
export async function preencherInclusao(fixture: DialogoDeInclusao): Promise<void> {
  await assentar(fixture);
  await escolher(fixture, 'Pessoa', PESSOA_ESCOLHIVEL.id);
  await escolher(fixture, 'Titularidade', 'TITULAR');
  await escolher(fixture, 'Função na banca', 'PRESIDENCIA');
  await escrever(fixture, 'Início da vigência', '2027-01-10T08:00');
}

export async function violacoesDeAcessibilidade(
  fixture: ComponentFixture<unknown>,
): Promise<unknown[]> {
  const resultado = await axe.run(fixture.nativeElement as HTMLElement, {
    rules: { region: { enabled: false }, 'color-contrast': { enabled: false } },
  });
  return resultado.violations;
}
