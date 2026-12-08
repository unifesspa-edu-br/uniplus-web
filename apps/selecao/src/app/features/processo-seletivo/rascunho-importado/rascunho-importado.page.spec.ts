import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { RascunhoAbertoService } from './rascunho-aberto.service';
import { RascunhoImportadoPage } from './rascunho-importado.page';

it('apresenta título e situação do rascunho', async () => {
  const estado = signal({
    tipo: 'aberto',
    documento: {
      formato: 'uniplus.selecao.configuracao',
      versaoFormato: 1,
      identificacao: { nome: 'Seleção de exemplo' },
    },
    etag: '"1"',
  });
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'exemplo' })) } },
    ],
  });
  TestBed.overrideComponent(RascunhoImportadoPage, {
    set: {
      providers: [{ provide: RascunhoAbertoService, useValue: { estado, carregar: vi.fn() } }],
    },
  });
  const tela = TestBed.createComponent(RascunhoImportadoPage);
  tela.detectChanges();
  await tela.whenStable();
  tela.detectChanges();
  const elemento = tela.nativeElement as HTMLElement;
  expect(elemento.querySelector('h1')?.textContent).toContain('Seleção de exemplo');
  expect(elemento.textContent).toContain('Rascunho');
  expect(elemento.querySelector('h2')?.textContent).toContain('Configuração');
});

describe('falhas de leitura', () => {
  it.each([404, 403, 500, 0])('apresenta a recusa %s', (status) => {
    const problema = {
      type: 'https://exemplo.test/codigo',
      title: 'Leitura recusada',
      detail: 'Detalhe completo',
      code: 'codigo',
      status,
      traceId: '',
    };
    const estado = signal({ tipo: 'falha', status, problema });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ id: 'exemplo' })) },
        },
      ],
    });
    TestBed.overrideComponent(RascunhoImportadoPage, {
      set: {
        providers: [{ provide: RascunhoAbertoService, useValue: { estado, carregar: vi.fn() } }],
      },
    });
    const tela = TestBed.createComponent(RascunhoImportadoPage);
    tela.detectChanges();
    const elemento = tela.nativeElement as HTMLElement;
    expect(elemento.textContent).toContain('Detalhe completo');
    expect(elemento.textContent).toContain('codigo');
    expect(elemento.querySelector('a[href="https://exemplo.test/codigo"]')).not.toBeNull();
    if (status === 404) expect(elemento.textContent).toContain('Rascunho não encontrado');
    if (status !== 403 && status !== 404)
      expect(elemento.querySelector('button')?.textContent).toContain('Tentar de novo');
    else expect(elemento.querySelector('button')).toBeNull();
  });
});
