import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor, type ProblemValidationError } from '@uniplus/shared-core/http';
import { CONFIGURACAO_BASE_PATH } from '@uniplus/shared-data/configuracao';
import {
  CAUSAS_SEM_LUGAR_NA_TELA,
  MENSAGENS_DO_CAMPO,
  TEXTO_DAS_CAUSAS_SEM_LUGAR,
  TITULO_DA_RECUSA_COM_CAUSAS,
  duasCausasDoCampo,
  mensagensDoControle,
  recusaComCausas,
} from '../../shared/formulario/recusas.testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EdicaoDosModelosFormulario } from './edicao-dos-modelos-formulario';
import { ModelosFormularioPage } from './modelos-formulario.page';
import { modelo } from './modelos-formulario.escritas.testing';

const BASE = 'http://localhost:5000';
const URL = `${BASE}/api/configuracao/admin/modelos-formulario`;
const PROBLEMA = { 'content-type': 'application/problem+json' };
const CAUSA_GERAL = { code: 'uniplus.configuracao.bloqueado', message: 'O modelo está bloqueado.' };

function recusa(
  status: number,
  code: string,
  errors: readonly ProblemValidationError[],
): [string, object] {
  const corpo = JSON.stringify({
    type: 'about:blank',
    title: TITULO_DA_RECUSA_COM_CAUSAS,
    status,
    code,
    traceId: 'trace',
    errors,
  });
  return [corpo, { status, statusText: 'Erro', headers: PROBLEMA }];
}

const CONFLITO_COM_CAUSAS = recusaComCausas('Nome');

describe('ModelosFormularioPage — causa geral na recusa da criação', () => {
  let fixture: ComponentFixture<ModelosFormularioPage>;
  let controller: HttpTestingController;
  let appRef: ApplicationRef;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [ModelosFormularioPage],
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: PermissoesService, useValue: { tem: () => true } },
        { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
      ],
    });
    fixture = TestBed.createComponent(ModelosFormularioPage);
    controller = TestBed.inject(HttpTestingController);
    appRef = TestBed.inject(ApplicationRef);
    fixture.detectChanges();
    controller.expectOne((r) => r.url === URL).flush([modelo]);
    controller.expectOne((r) => r.url === `${BASE}/api/configuracao/tipos-processo`).flush([]);
    await propagar();
  });
  afterEach(() => controller.verify());

  const edicao = () => fixture.debugElement.injector.get(EdicaoDosModelosFormulario);

  async function propagar(): Promise<void> {
    await Promise.resolve();
    appRef.tick();
    fixture.detectChanges();
  }

  function elemento<T extends HTMLElement>(seletor: string): T {
    const el = (fixture.nativeElement as HTMLElement).querySelector<T>(seletor);
    expect(el, seletor).not.toBeNull();
    return el as T;
  }

  async function enviarERecusar(
    status: number,
    code: string,
    errors: readonly ProblemValidationError[] = [CAUSA_GERAL],
  ): Promise<void> {
    elemento<HTMLButtonElement>('.panel-head .btn--primary').click();
    await propagar();
    const nome = elemento<HTMLInputElement>('input[formcontrolname="nome"]');
    nome.value = 'Inscrição';
    nome.dispatchEvent(new Event('input'));
    elemento<HTMLFormElement>('#cfg-modelo-criacao').dispatchEvent(
      new Event('submit', { cancelable: true }),
    );
    await propagar();
    controller.expectOne(URL).flush(...recusa(status, code, errors));
    await propagar();
  }

  it('o código repetido com causa geral mostra só a causa, sem marcar o código nem dar o título', async () => {
    await enviarERecusar(409, 'uniplus.configuracao.modelo_formulario.codigo_ja_existe');

    const codigo = elemento<HTMLInputElement>('input[formcontrolname="codigo"]');
    expect(codigo.getAttribute('aria-invalid')).toBeNull();
    expect(edicao().erroDaCriacao()).toBe('O modelo está bloqueado.');
    const alerta = elemento('ui-alert[variant="danger"]').textContent;
    expect(alerta).toContain('O modelo está bloqueado.');
    expect(alerta).not.toContain(TITULO_DA_RECUSA_COM_CAUSAS);
  });

  it('a recusa só de causa geral mostra a causa no lugar do título, sem marcar campo', async () => {
    await enviarERecusar(422, 'uniplus.validacao');

    expect(elemento('ui-alert[variant="danger"]').textContent).toContain(
      'O modelo está bloqueado.',
    );
    expect(document.querySelector('[aria-invalid="true"]')).toBeNull();
  });

  it('marca todas as recusas do campo e mostra no alerta as que a tela não tem onde marcar', async () => {
    const errors = [...duasCausasDoCampo('Nome'), ...CAUSAS_SEM_LUGAR_NA_TELA];
    await enviarERecusar(422, 'uniplus.validacao', errors);

    const doNome = elemento('input[formcontrolname="nome"]').closest('.field');
    for (const mensagem of MENSAGENS_DO_CAMPO) expect(doNome?.textContent).toContain(mensagem);
    const alerta = elemento('ui-alert[variant="danger"]').textContent;
    for (const causa of CAUSAS_SEM_LUGAR_NA_TELA) expect(alerta).toContain(causa.message);
  });

  it('o 409 com causas mostra cada causa no seu lugar, sem o título', async () => {
    const { code, errors } = CONFLITO_COM_CAUSAS;
    await enviarERecusar(409, code, errors);

    expect(mensagensDoControle(edicao().form.controls.nome)).toEqual(MENSAGENS_DO_CAMPO);
    expect(edicao().erroDaCriacao()).toBe(TEXTO_DAS_CAUSAS_SEM_LUGAR);
  });
});
