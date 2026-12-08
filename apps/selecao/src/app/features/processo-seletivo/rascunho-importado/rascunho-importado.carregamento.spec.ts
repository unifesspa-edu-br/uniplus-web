import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { expect, it, vi } from 'vitest';
import { RascunhoAbertoService } from './rascunho-aberto.service';
import { RascunhoImportadoPage } from './rascunho-importado.page';
import { provedoresDaPagina } from './rascunho-importado.testing';

const carregador = vi.hoisted(() => vi.fn());
vi.mock('@uniplus/shared-data/selecao', async (original) => ({
  ...(await original<typeof import('@uniplus/shared-data/selecao')>()),
  carregarEsquemasDoDocumento: carregador,
}));

it('permite tentar novamente o carregamento dos rótulos', async () => {
  carregador
    .mockRejectedValueOnce(new Error('Falha'))
    .mockResolvedValueOnce({ DocumentoDaConfiguracao: {} });
  const estado = signal({ tipo: 'aberto', documento: { formato: 'exemplo', versaoFormato: 1 } });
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
      providers: [
        ...provedoresDaPagina(),
        {
          provide: RascunhoAbertoService,
          useValue: { estado, carregar: vi.fn(), revisaoDivergente: signal(false) },
        },
      ],
    },
  });
  const tela = TestBed.createComponent(RascunhoImportadoPage);
  await tela.whenStable();
  tela.detectChanges();
  expect(
    (tela.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent,
  ).toContain('Não foi possível');
  (tela.nativeElement as HTMLElement).querySelector('button')?.click();
  await tela.whenStable();
  tela.detectChanges();
  expect(carregador).toHaveBeenCalledTimes(2);
  expect(
    (tela.nativeElement as HTMLElement).querySelector('sel-visualizacao-do-documento'),
  ).not.toBeNull();
});
