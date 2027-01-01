import { HttpRequest, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH, VocabulariosDaComprovacaoApi } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ProcessoSeletivoPage } from './processo-seletivo.page';
import { PAGE_PROVIDERS } from './processo-seletivo.page.testing';
import { VocabulariosDaRegra } from './wizard/shared/deliberacao/vocabularios-da-regra.service';

const BASE = 'http://localhost:5000';
const SUBSTITUTOS = [VocabulariosDaRegra, VocabulariosDaComprovacaoApi];
const CAMINHO_FORMATOS = '/api/selecao/vocabularios/formatos-permitidos';
const CAMINHO_MODOS = '/api/selecao/vocabularios/modos-deliberacao';

function semOsSubstitutosDosVocabularios() {
  return PAGE_PROVIDERS.filter(
    (provedor) =>
      !SUBSTITUTOS.includes((provedor as unknown as { provide?: unknown }).provide as never),
  );
}

describe('ProcessoSeletivoPage: catálogos recriados com a página', () => {
  let controller: HttpTestingController;
  let fixture: ComponentFixture<ProcessoSeletivoPage>;
  let formatosPedidos: number;
  let modosPedidos: number;

  function contar(pedido: HttpRequest<unknown>): void {
    const caminho = new URL(pedido.url).pathname;
    if (caminho === CAMINHO_FORMATOS) formatosPedidos += 1;
    if (caminho === CAMINHO_MODOS) modosPedidos += 1;
  }

  function drenar(): void {
    for (const pedido of controller.match(() => true)) {
      contar(pedido.request);
      pedido.flush([]);
    }
  }

  beforeEach(async () => {
    formatosPedidos = 0;
    modosPedidos = 0;
    await TestBed.configureTestingModule({
      imports: [ProcessoSeletivoPage],
      providers: [
        ...semOsSubstitutosDosVocabularios(),
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
      ],
    }).compileComponents();
    controller = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ProcessoSeletivoPage);
    fixture.detectChanges();
  });

  afterEach(() => controller.verify());

  it('destruir e recriar a página pede formatos e modos de deliberação de novo', () => {
    drenar();
    expect(formatosPedidos).toBe(1);
    expect(modosPedidos).toBe(1);

    fixture.destroy();
    const outraPagina = TestBed.createComponent(ProcessoSeletivoPage);
    outraPagina.detectChanges();
    drenar();

    expect({ formatosPedidos, modosPedidos }).toEqual({ formatosPedidos: 2, modosPedidos: 2 });
    outraPagina.destroy();
  });
});
