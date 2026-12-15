import { FERNANDA } from '../../inscricoes/inscricoes-do-processo.testing';
import { expect } from 'vitest';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PermissoesService, type EstadoDasPermissoes } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { InscricoesAindaSemLinhaComponent } from './inscricoes-ainda-sem-linha.component';
import { NotasDoEnemDoProcesso } from './notas-do-enem-do-processo.service';

export const ROTA =
  'http://localhost:5000/api/selecao/processos-seletivos/processo/etapas/etapa/edicoes-do-enem/2025/inscricoes-ainda-sem-linha';
export const estado = signal<EstadoDasPermissoes>('carregada');
export const concedida = signal(true);
export const escolhido = signal<{ processoId: string; etapaId: string; edicao: string } | null>({
  processoId: 'processo',
  etapaId: 'etapa',
  edicao: '2025',
});
export function configurar() {
  estado.set('carregada');
  concedida.set(true);
  escolhido.set({ processoId: 'processo', etapaId: 'etapa', edicao: '2025' });
  configurarProvedores();
  return {
    fixture: TestBed.createComponent(InscricoesAindaSemLinhaComponent),
    controller: TestBed.inject(HttpTestingController),
  };
}

function configurarProvedores(): void {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      { provide: SELECAO_BASE_PATH, useValue: 'http://localhost:5000' },
      { provide: PermissoesService, useValue: { estado, temAlguma: () => concedida() } },
      { provide: NotasDoEnemDoProcesso, useValue: { escolhidoDeRetorno: escolhido } },
    ],
  });
}
export async function atualizar(fixture: ReturnType<typeof configurar>['fixture']): Promise<void> {
  fixture.detectChanges();
  await new Promise((resolve) => setTimeout(resolve, 0));
  TestBed.tick();
  fixture.detectChanges();
}

export function conferirColunas(host: HTMLElement, cabecalhos: string[]): void {
  expect(Array.from(host.querySelectorAll('th'), (celula) => celula.textContent?.trim())).toEqual(
    cabecalhos,
  );
  conferirCelulas(host, cabecalhos.length);
  expect(host.textContent).not.toMatch(/oculto|omitido|não informado/i);
  expect(host.textContent).toContain('Total de inscrições: 1');
  if (cabecalhos.length === 0) {
    expect(host.querySelector('table')).toBeNull();
    expect(host.querySelector('ui-list-footer')).toBeNull();
  } else expect(host.querySelectorAll('tbody tr')).toHaveLength(1);
}

function conferirCelulas(host: HTMLElement, quantidadeDeColunas: number): void {
  for (const linha of host.querySelectorAll('tbody tr')) {
    const celulas = Array.from(linha.querySelectorAll('td'));
    expect(celulas).toHaveLength(quantidadeDeColunas);
    expect(celulas.every((celula) => celula.textContent?.trim())).toBe(true);
  }
}

export async function responderPrimeiraPagina(
  contexto: ReturnType<typeof configurar>,
): Promise<void> {
  await atualizar(contexto.fixture);
  const pedido = contexto.controller.expectOne((r) => r.url === ROTA);
  expect(pedido.request.params.get('limit')).toBe('50');
  pedido.flush([FERNANDA], {
    headers: {
      Link: '<http://localhost/?cursor=abc&direction=next>; rel="next"',
      'X-Total-Count': '2',
    },
  });
  await atualizar(contexto.fixture);
}

export async function avancarPagina(contexto: ReturnType<typeof configurar>): Promise<void> {
  contexto.fixture.componentInstance.lista.proximaPagina();
  await atualizar(contexto.fixture);
  contexto.controller
    .expectOne((r) => r.url === ROTA)
    .flush([FERNANDA], {
      headers: { Link: '<http://localhost/?cursor=def&direction=prev>; rel="prev"' },
    });
  await atualizar(contexto.fixture);
}

export async function conferirReinicio(contexto: ReturnType<typeof configurar>): Promise<void> {
  contexto.fixture.componentInstance.lista.recomecar();
  await atualizar(contexto.fixture);
  const pedido = contexto.controller.expectOne((r) => r.url === ROTA);
  expect(pedido.request.params.get('limit')).toBe('50');
  pedido.flush([]);
}
