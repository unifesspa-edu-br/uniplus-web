import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ProblemDetails } from '@uniplus/shared-core/http';
import type { LeituraAcompanhada } from '@uniplus/shared-ui/components';
import { describe, expect, it } from 'vitest';

import { DocumentosGeradosComponent } from './documentos-gerados.component';

const LEITURA = { visivel: signal(false) } as unknown as LeituraAcompanhada;

describe('DocumentosGeradosComponent — título do aviso da geração', () => {
  it.each([
    ['sem resposta', 0, 'uniplus.client.network_error', 'Sem resposta do servidor'],
    ['com recusa da API', 422, 'uniplus.selecao.recusa', 'Não foi possível gerar o documento'],
  ])('%s', (_caso, status, code, titulo) => {
    const recusa: ProblemDetails = { type: '', title: 'Recusa.', status, code, traceId: '' };
    const fixture = TestBed.createComponent(DocumentosGeradosComponent);
    fixture.componentRef.setInput('leitura', LEITURA);
    fixture.componentRef.setInput('recusa', recusa);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('.alert__title')?.textContent?.trim()).toBe(titulo);
  });
});
