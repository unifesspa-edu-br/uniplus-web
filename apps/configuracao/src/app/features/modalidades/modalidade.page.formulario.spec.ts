import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { CONFIGURACAO_BASE_PATH } from '@uniplus/shared-data/configuracao';
import { beforeEach, describe, expect, it } from 'vitest';
import { ModalidadePage } from './modalidade.page';
import { abrirModalidade } from './modalidade.page.testing';
import { AC, BASE, URL_ADMIN } from './modalidades-de-teste.testing';

describe('Formulário na página da modalidade', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ModalidadePage],
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        provideRouter([{ path: 'modalidades', children: [] }]),
        { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
        { provide: PermissoesService, useValue: { tem: () => true } },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: AC.id }) } },
        },
      ],
    });
  });

  function conferirVoltarFocavel(raiz: HTMLElement) {
    const voltar = raiz.querySelector('a.cfg-voltar') as HTMLAnchorElement;
    expect(voltar.getAttribute('aria-disabled')).toBe('true');
    voltar.focus();
    expect(document.activeElement).toBe(voltar);
  }

  it.each([
    ['nome', 'Nome', 200],
    ['descricao', 'Descrição', 300],
    ['base-legal', 'Base legal', 500],
  ])('associa o rótulo e apresenta limite e contador de %s', async (id, rotulo, limite) => {
    const fixture = await abrirModalidade();
    const raiz = fixture.nativeElement as HTMLElement;
    const campo = raiz.querySelector<HTMLInputElement>(`#cfg-mod-${id}`);
    expect(raiz.querySelector(`label[for="cfg-mod-${id}"]`)?.textContent?.trim()).toBe(rotulo);
    expect(campo?.maxLength).toBe(limite);
    expect(raiz.querySelector(`#cfg-mod-${id}-ajuda`)?.textContent).toContain(
      `/${limite} caracteres`,
    );
    expect(campo?.getAttribute('aria-describedby')).toContain(`cfg-mod-${id}-ajuda`);
  });

  it('impede envio de nome só com espaços e foca o campo inválido', async () => {
    const fixture = await abrirModalidade();
    const campo = fixture.nativeElement.querySelector('#cfg-mod-nome') as HTMLInputElement;
    campo.value = '   ';
    campo.dispatchEvent(new Event('input'));
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    TestBed.tick();
    fixture.detectChanges();
    expect(TestBed.inject(HttpTestingController).match(`${URL_ADMIN}/${AC.id}`)).toHaveLength(0);
    expect(campo.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(campo);
  });

  it('envia o nome sem espaços nas extremidades', async () => {
    const fixture = await abrirModalidade();
    const campo = fixture.nativeElement.querySelector('#cfg-mod-nome') as HTMLInputElement;
    campo.value = '  Nome de exemplo  ';
    campo.dispatchEvent(new Event('input'));
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    const pedido = TestBed.inject(HttpTestingController).expectOne(`${URL_ADMIN}/${AC.id}`);
    expect(pedido.request.body.nome).toBe('Nome de exemplo');
    pedido.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('bloqueia novo envio e mantém Voltar focável durante a gravação', async () => {
    const fixture = await abrirModalidade();
    const formulario = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    formulario.dispatchEvent(new Event('submit'));
    const servidor = TestBed.inject(HttpTestingController);
    const pedido = servidor.expectOne(`${URL_ADMIN}/${AC.id}`);
    TestBed.tick();
    fixture.detectChanges();
    const salvar = formulario.querySelector('button') as HTMLButtonElement;
    expect(salvar.getAttribute('aria-disabled')).toBe('true');
    conferirVoltarFocavel(fixture.nativeElement);
    formulario.dispatchEvent(new Event('submit'));
    servidor.expectNone(`${URL_ADMIN}/${AC.id}`);
    pedido.flush(null, { status: 204, statusText: 'No Content' });
  });
});
