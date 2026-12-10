import { Location } from '@angular/common';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { expect, it, vi } from 'vitest';
import { RascunhoAbertoService } from './rascunho-aberto.service';
import { RascunhoImportadoPage } from './rascunho-importado.page';
import { provedoresDaPagina } from './rascunho-importado.testing';

vi.mock('@uniplus/shared-data/selecao', async (original) => ({
  ...(await original<typeof import('@uniplus/shared-data/selecao')>()),
  carregarEsquemasDoDocumento: vi.fn().mockResolvedValue({ DocumentoDaConfiguracao: {} }),
}));

const diagnosticos = [{ field: '/nome', code: 'PENDENCIA', message: 'Pendência importada' }];
const estados = [
  { tipo: 'aberto', documento: { formato: 'exemplo', versaoFormato: 1 } },
  { tipo: 'falha', status: 404, problema: { title: 'Falha na leitura', code: 'falha' } },
];

function montar(estado: (typeof estados)[number]) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'exemplo' })) } },
      {
        provide: Location,
        useValue: { getState: () => ({ importacao: { rascunhoId: 'exemplo', diagnosticos } }) },
      },
    ],
  });
  substituirProvedores(estado);
  return TestBed.createComponent(RascunhoImportadoPage);
}

function substituirProvedores(estado: (typeof estados)[number]) {
  TestBed.overrideComponent(RascunhoImportadoPage, {
    set: {
      providers: [
        ...provedoresDaPagina(),
        {
          provide: RascunhoAbertoService,
          useValue: {
            estado: signal(estado),
            carregar: vi.fn(),
            revisaoDivergente: signal(false),
            atualizando: signal(false),
            registrarRecusa: vi.fn(),
          },
        },
      ],
    },
  });
}

it.each(estados)(
  'mostra o diagnóstico da navegação quando o rascunho está $tipo',
  async (estado) => {
    const fixture = montar(estado);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Pendência importada');
    expect(fixture.nativeElement.textContent).toContain('PENDENCIA');
  },
);
