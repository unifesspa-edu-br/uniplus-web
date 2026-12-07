import { HttpHeaders } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AppConfigService } from '@uniplus/shared-data/config';
import {
  ModelosDeDocumentoPublicosApi,
  type ModeloPublicoDeDocumento,
} from '@uniplus/shared-data/configuracao';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { ModeloAtivoComponent } from './modelo-ativo.component';

const MODELO: ModeloPublicoDeDocumento = {
  nome: 'Declaração de residência',
  codigoDoTipoDeDocumento: 'RESIDENCIA',
  formatos: ['PDF', 'DOCX'],
};

function renderizar(modelos: readonly ModeloPublicoDeDocumento[], codigo?: string, falha = false) {
  const resposta = { ok: true as const, data: modelos, status: 200, headers: new HttpHeaders() };
  const listar = vi.fn(() => (falha ? throwError(() => new Error()) : of(resposta)));
  configurarTeste(listar);
  const fixture = TestBed.createComponent(ModeloAtivoComponent);
  fixture.componentRef.setInput('codigoDoTipo', codigo);
  fixture.detectChanges();
  return { tela: fixture.nativeElement as HTMLElement, listar };
}

function configurarTeste(listar: () => unknown): void {
  TestBed.configureTestingModule({
    imports: [ModeloAtivoComponent],
    providers: [
      { provide: ModelosDeDocumentoPublicosApi, useValue: { listar } },
      {
        provide: AppConfigService,
        useValue: { config: signal({ portalWebUrl: 'https://portal.exemplo/' }) },
      },
    ],
  });
}

describe('ModeloAtivoComponent', () => {
  it('mostra o modelo, os formatos, a explicação e o link público do portal', () => {
    const { tela } = renderizar([MODELO], 'RESIDENCIA');
    expect(tela.textContent).toContain('Declaração de residência');
    expect(tela.textContent).toContain('PDF, DOCX');
    expect(tela.textContent).toContain('publicação ou da retificação');
    expect(tela.querySelector('a')?.getAttribute('href')).toBe(
      'https://portal.exemplo/modelos-de-documentos',
    );
  });

  it('escolhe pelo código quando os tipos têm o mesmo nome', () => {
    const modelos = [
      {
        ...MODELO,
        nome: 'Modelo de outro tipo',
        codigoDoTipoDeDocumento: 'OUTRO',
        tipoDocumento: { nome: 'Comprovante' },
      },
      { ...MODELO, tipoDocumento: { nome: 'Comprovante' } },
    ];
    const { tela } = renderizar(modelos, 'RESIDENCIA');
    expect(tela.textContent).toContain('Declaração de residência');
    expect(tela.textContent).not.toContain('Modelo de outro tipo');
  });

  it('informa quando o tipo não tem modelo ativo', () => {
    const { tela } = renderizar([], 'RESIDENCIA');
    expect(tela.textContent).toContain('Não há modelo ativo');
    expect(tela.textContent).toContain('Configuração');
  });

  it('não consulta quando o código está ausente', () => {
    const { tela, listar } = renderizar([MODELO]);
    expect(listar).not.toHaveBeenCalled();
    expect(tela.textContent).toContain('Não há modelo ativo');
  });

  it('informa o erro da consulta sem dizer que não há modelo', () => {
    const { tela } = renderizar([], 'RESIDENCIA', true);
    expect(tela.textContent).toContain('Não foi possível consultar o modelo ativo');
    expect(tela.textContent).not.toContain('Não há modelo ativo');
  });
});
