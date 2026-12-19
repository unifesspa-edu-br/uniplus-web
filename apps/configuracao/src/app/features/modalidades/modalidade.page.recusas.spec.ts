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

describe('Recusas na página da modalidade', () => {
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

  function recusar(status: number, corpo: Record<string, unknown>) {
    TestBed.inject(HttpTestingController)
      .expectOne(`${URL_ADMIN}/${AC.id}`)
      .flush(JSON.stringify({ type: 'about:blank', status, traceId: 'teste', ...corpo }), {
        status,
        statusText: 'Recusa',
        headers: { 'content-type': 'application/problem+json' },
      });
  }

  const recusaDeNome = {
    title: 'Dados inválidos',
    code: 'uniplus.validacao',
    errors: [
      {
        field: 'Nome',
        code: 'uniplus.configuracao.modalidade.nome_tamanho',
        message: 'Tamanho do nome da modalidade inválido',
      },
    ],
  };

  it('associa a recusa de nome ao campo nome', async () => {
    const fixture = await abrirModalidade();
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    recusar(422, recusaDeNome);
    TestBed.tick();
    fixture.detectChanges();
    const campo = fixture.nativeElement.querySelector('#cfg-mod-nome') as HTMLInputElement;
    expect(campo.getAttribute('aria-describedby')).toContain('cfg-mod-nome-erro');
    expect(fixture.nativeElement.querySelector('#cfg-mod-nome-erro').textContent).toContain(
      'Tamanho do nome da modalidade inválido',
    );
  });

  it('apresenta o conflito de nome ocupado no campo nome', async () => {
    const fixture = await abrirModalidade();
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    recusar(409, {
      title: 'Já existe uma modalidade ativa com este nome',
      code: 'uniplus.configuracao.modalidade.nome_ja_existe',
    });
    TestBed.tick();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#cfg-mod-nome-erro').textContent).toContain(
      'Já existe uma modalidade ativa com este nome',
    );
  });

  it('apresenta a recusa de estrutura no alerta geral', async () => {
    const fixture = await abrirModalidade();
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    recusar(422, {
      title: 'Estrutura protegida',
      code: 'uniplus.configuracao.modalidade.estrutura_protegida_nao_editavel',
    });
    TestBed.tick();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Não foi possível salvar');
  });
});
