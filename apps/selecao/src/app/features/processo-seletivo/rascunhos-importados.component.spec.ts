import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UnidadesApi } from '@uniplus/shared-data/organizacao';
import { RascunhosDeProcessosSeletivosApi } from '@uniplus/shared-data/selecao';
import { RascunhosImportadosComponent } from './rascunhos-importados.component';

const item = {
  id: 'rascunho-1',
  nome: null,
  unidadeAdministradoraOrigemId: 'unidade-1',
  revisao: 1,
  atualizadoEm: '2026-12-10T03:00:00Z',
  _links: { self: '/rascunho-1', conformidade: '/conformidade', conformidade_legal: '/legal' },
};
const sucesso = (data: readonly (typeof item)[], link = '') => ({
  ok: true as const,
  data,
  status: 200,
  headers: new HttpHeaders({ Link: link }),
});
const falha = (status: number, code: string) => ({
  ok: false as const,
  status,
  headers: new HttpHeaders(),
  problem: {
    title: 'Falha na leitura',
    detail: 'Detalhe completo',
    status,
    code,
    type: `https://api.example/${code}`,
    traceId: '',
  },
});
const listar = vi.fn();
const obter = vi.fn();

function montar() {
  const fixture = TestBed.createComponent(RascunhosImportadosComponent);
  fixture.detectChanges();
  return fixture;
}

function prepararFalhasEmPaginasDiferentes(): void {
  const outro = { ...item, id: 'rascunho-2', unidadeAdministradoraOrigemId: 'unidade-2' };
  listar
    .mockReturnValueOnce(of(sucesso([item], '</colecao?cursor=proximo>; rel="next"')))
    .mockReturnValue(of(sucesso([outro])));
  obter.mockImplementation((id: string) =>
    of(id === 'unidade-1' ? falha(503, 'unidade.indisponivel') : falha(403, 'unidade.negada')),
  );
}

function recuperarUnidades(): void {
  obter.mockImplementation((id: string) =>
    of({ ok: true, data: { id, sigla: 'UNI', nome: 'Unidade' }, headers: new HttpHeaders() }),
  );
}

function tentarNovamente(tela: HTMLElement): void {
  Array.from(tela.querySelectorAll('button'))
    .find((botao) => botao.textContent?.includes('Tentar de novo'))
    ?.click();
}

describe('RascunhosImportadosComponent', () => {
  beforeEach(() => {
    listar.mockReset().mockReturnValue(of(sucesso([])));
    obter.mockReset().mockReturnValue(
      of({
        ok: true,
        data: { id: 'unidade-1', sigla: 'UNI', nome: 'Unidade' },
        headers: new HttpHeaders(),
        status: 200,
      }),
    );
    TestBed.configureTestingModule({
      imports: [RascunhosImportadosComponent],
      providers: [
        provideRouter([]),
        { provide: RascunhosDeProcessosSeletivosApi, useValue: { listar } },
        { provide: UnidadesApi, useValue: { obter } },
      ],
    });
  });

  it('oculta a seção vazia', () => {
    expect(montar().nativeElement.querySelector('section')).toBeNull();
  });

  it('mostra nome ausente, unidade, data, selo e link', () => {
    listar.mockReturnValue(of(sucesso([item])));
    const tela = montar().nativeElement as HTMLElement;
    expect(tela.textContent).toContain('Sem nome');
    expect(tela.textContent).toContain('UNI — Unidade');
    expect(tela.textContent).toContain('10/12/2026 às 00:00');
    expect(tela.querySelector('.tag')?.textContent?.trim()).toBe('Rascunho');
    expect(tela.querySelector('.tag')?.classList.contains('tag--warning')).toBe(false);
    expect(tela.querySelector('tbody a')?.getAttribute('href')).toBe(
      '/processo-seletivo/rascunhos/rascunho-1',
    );
  });

  it('navega usando o cursor retornado', () => {
    listar
      .mockReturnValueOnce(of(sucesso([item], '</colecao?cursor=proximo>; rel="next"')))
      .mockReturnValue(of(sucesso([item])));
    const fixture = montar();
    (fixture.nativeElement.querySelector('[data-pager="next"]') as HTMLButtonElement).click();
    expect(listar).toHaveBeenLastCalledWith({
      cursor: 'proximo',
      direction: 'next',
      limit: undefined,
    });
  });

  it('retorna ao início e avisa quando a próxima página fica vazia', () => {
    listar
      .mockReturnValueOnce(of(sucesso([item], '</colecao?cursor=proximo>; rel="next"')))
      .mockReturnValueOnce(of(sucesso([])))
      .mockReturnValue(of(sucesso([item])));
    const fixture = montar();
    (fixture.nativeElement.querySelector('[data-pager="next"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(listar).toHaveBeenLastCalledWith({ cursor: undefined, direction: undefined, limit: 50 });
    expect(fixture.nativeElement.textContent).toContain('A lista mudou');
    expect(fixture.nativeElement.querySelector('tbody tr')).not.toBeNull();
  });

  it('mostra a falha e permite tentar de novo', () => {
    listar
      .mockReturnValueOnce(of(falha(503, 'uniplus.indisponivel')))
      .mockReturnValue(of(sucesso([])));
    const fixture = montar();
    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.textContent).toContain('Detalhe completo');
    expect(tela.textContent).toContain('uniplus.indisponivel');
    expect(tela.querySelector('a')?.getAttribute('href')).toBe(
      'https://api.example/uniplus.indisponivel',
    );
    tela.querySelector('button')?.click();
    fixture.detectChanges();
    expect(tela.querySelector('section')).toBeNull();
  });

  it('mantém falhas de unidades de outra página e tenta cada leitura novamente', () => {
    prepararFalhasEmPaginasDiferentes();
    const fixture = montar();
    (fixture.nativeElement.querySelector('[data-pager="next"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.textContent).toContain('unidade.indisponivel');
    expect(tela.textContent).toContain('unidade.negada');
    recuperarUnidades();
    tentarNovamente(tela);
    fixture.detectChanges();
    expect(obter).toHaveBeenCalledWith('unidade-1');
    expect(obter.mock.calls.filter(([id]) => id === 'unidade-1')).toHaveLength(2);
    expect(tela.textContent).not.toContain('unidade.indisponivel');
    expect(tela.textContent).not.toContain('unidade.negada');
  });

  it.each([
    [410, 'uniplus.cursor.expirado'],
    [400, 'uniplus.paginacao.cursor_invalido'],
  ])('retorna ao início após erro %s e mantém a recusa', (status, codigo) => {
    listar
      .mockReturnValueOnce(of(sucesso([item], '</colecao?cursor=proximo>; rel="next"')))
      .mockReturnValueOnce(of(falha(status, codigo)))
      .mockReturnValue(of(sucesso([item])));
    const fixture = montar();
    (fixture.nativeElement.querySelector('[data-pager="next"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(listar).toHaveBeenLastCalledWith({ cursor: undefined, direction: undefined, limit: 50 });
    expect(fixture.nativeElement.textContent).toContain(codigo);
  });
});
