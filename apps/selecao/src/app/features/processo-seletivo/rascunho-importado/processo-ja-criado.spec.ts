import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { ProblemDetails } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';
import { AcoesDaRecusaNoRascunhoComponent } from './acoes-da-recusa-no-rascunho.component';
import { processoJaCriado } from './link-do-processo-ja-criado.component';

const JA_PUBLICADO = 'uniplus.selecao.rascunho_de_processo_seletivo.ja_publicado';
const JA_CADASTRADO = 'uniplus.selecao.rascunho_de_processo_seletivo.ja_cadastrado';

const recusa = (status: number, code: string): ProblemDetails => ({
  status,
  code,
  title: 'Recusa fictícia',
  type: 'about:blank',
  traceId: '',
  errors: [],
});

describe('Processo importado que já virou processo', () => {
  it.each([JA_PUBLICADO, JA_CADASTRADO])('reconhece o conflito %s', (code) => {
    expect(processoJaCriado(recusa(409, code))).toBe(true);
  });

  it.each([
    [409, 'uniplus.selecao.precondicao_requerida'],
    [412, 'uniplus.selecao.revisao_desatualizada'],
    [400, JA_CADASTRADO],
  ])('não reconhece a recusa %s com o código %s', (status, code) => {
    expect(processoJaCriado(recusa(status, code))).toBe(false);
  });

  it.each([JA_PUBLICADO, JA_CADASTRADO])('oferece o link do processo no conflito %s', (code) => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const tela = TestBed.createComponent(AcoesDaRecusaNoRascunhoComponent);
    tela.componentRef.setInput('problema', recusa(409, code));
    tela.componentRef.setInput('indisponivel', false);
    tela.componentRef.setInput('rotuloDeRepetir', 'Repetir');
    tela.componentRef.setInput('id', 'processo');
    tela.detectChanges();
    const link = tela.nativeElement.querySelector('a[href="/processo-seletivo/processo"]');
    expect(link?.textContent).toContain('Ver processo seletivo');
  });
});
