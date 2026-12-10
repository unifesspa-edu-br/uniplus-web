import { MENSAGEM_SEM_RESPOSTA } from '@uniplus/shared-core/http';
import { HttpHeaders } from '@angular/common/http';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, Subject } from 'rxjs';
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
    of(
      id === 'unidade-1'
        ? falha(503, 'uniplus.unidade.indisponivel')
        : falha(403, 'uniplus.unidade.negada'),
    ),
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

  it.each([
    ['uniplus.client.unexpected_response', MENSAGEM_SEM_RESPOSTA],
    ['uniplus.selecao.erro', 'Falha na leitura'],
  ])('escolhe o texto da lista: %s', (code, esperado) => {
    listar.mockReturnValue(of(falha(503, code)));
    expect(montar().nativeElement.textContent).toContain(esperado);
  });

  it('mostra a falha e permite tentar de novo', async () => {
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
    TestBed.inject(ApplicationRef).tick();
    await new Promise((resolver) => setTimeout(resolver, 0));
    TestBed.inject(ApplicationRef).tick();
    expect(tela.querySelector('section')).toBeNull();
  });

  it('mantém falhas de unidades de outra página e tenta cada leitura novamente', () => {
    prepararFalhasEmPaginasDiferentes();
    const fixture = montar();
    (fixture.nativeElement.querySelector('[data-pager="next"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.textContent).toContain('uniplus.unidade.indisponivel');
    expect(tela.textContent).toContain('uniplus.unidade.negada');
    recuperarUnidades();
    tentarNovamente(tela);
    fixture.detectChanges();
    expect(obter).toHaveBeenCalledWith('unidade-1');
    expect(obter.mock.calls.filter(([id]) => id === 'unidade-1')).toHaveLength(2);
    expect(tela.textContent).not.toContain('uniplus.unidade.indisponivel');
    expect(tela.textContent).not.toContain('uniplus.unidade.negada');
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
  it('não repete a mesma recusa após três novas tentativas', () => {
    listar.mockReturnValue(of(falha(503, 'uniplus.selecao.indisponivel')));
    const fixture = montar();
    const tela = fixture.nativeElement as HTMLElement;
    for (let indice = 0; indice < 3; indice++) {
      tentarNovamente(tela);
      fixture.detectChanges();
    }
    expect(tela.querySelectorAll('[role="alert"]')).toHaveLength(1);
  });

  it('não repete a mesma recusa de unidade após três novas tentativas', () => {
    listar.mockReturnValue(of(sucesso([item])));
    obter.mockReturnValue(of(falha(503, 'uniplus.selecao.indisponivel')));
    const fixture = montar();
    const tela = fixture.nativeElement as HTMLElement;
    for (let indice = 0; indice < 3; indice++) {
      tentarNovamente(tela);
      fixture.detectChanges();
    }
    expect(tela.querySelectorAll('[role="alert"]')).toHaveLength(1);
  });

  it('reúne recusas iguais de unidades e preserva detalhes diferentes', () => {
    const outro = { ...item, id: 'outro', unidadeAdministradoraOrigemId: 'unidade-2' };
    listar.mockReturnValue(of(sucesso([item, outro])));
    obter.mockReturnValue(of(falha(503, 'uniplus.selecao.indisponivel')));
    const fixture = montar();
    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.querySelectorAll('[role="alert"]')).toHaveLength(1);
  });

  it('reúne falhas externas diferentes de duas unidades em um aviso', () => {
    const outro = { ...item, id: 'outro', unidadeAdministradoraOrigemId: 'unidade-2' };
    listar.mockReturnValue(of(sucesso([item, outro])));
    obter.mockImplementation((id: string) => of(falha(500, `externo.${id}`)));
    const tela = montar().nativeElement as HTMLElement;
    expect(tela.querySelectorAll('[role="alert"]')).toHaveLength(1);
    expect(tela.textContent?.split(MENSAGEM_SEM_RESPOSTA)).toHaveLength(2);
    expect(tela.textContent).not.toContain('Falha na leitura');
  });

  it('preserva recusas com detalhes diferentes de duas unidades', () => {
    const outro = { ...item, id: 'outro', unidadeAdministradoraOrigemId: 'unidade-2' };
    listar.mockReturnValue(of(sucesso([item, outro])));
    obter.mockImplementation((id: string) => {
      const resultado = falha(503, 'uniplus.selecao.indisponivel');
      return of({ ...resultado, problem: { ...resultado.problem, detail: id } });
    });
    const tela = montar().nativeElement as HTMLElement;
    expect(tela.querySelectorAll('[role="alert"]')).toHaveLength(2);
  });

  it('a falha já avisada oculta apenas a lista e preserva a unidade', () => {
    listar.mockReturnValue(of(sucesso([item])));
    obter.mockReturnValue(of(falha(503, 'uniplus.selecao.indisponivel')));
    const fixture = montar();
    fixture.componentRef.setInput(
      'falhaJaAvisada',
      falha(503, 'uniplus.selecao.indisponivel').problem,
    );
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('[role="alert"]')).toHaveLength(1);
  });

  it('anuncia o assunto dos rascunhos durante a nova tentativa', () => {
    const pendente = new Subject<ReturnType<typeof falha>>();
    listar
      .mockReturnValueOnce(of(falha(503, 'uniplus.selecao.indisponivel')))
      .mockReturnValue(pendente);
    const fixture = montar();
    tentarNovamente(fixture.nativeElement as HTMLElement);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Recarregando processos importados…');
  });

  it('mantém o botão focável durante a leitura e anuncia outra falha', async () => {
    const resposta = new Subject<ReturnType<typeof falha>>();
    listar
      .mockReturnValueOnce(of(falha(503, 'uniplus.selecao.indisponivel')))
      .mockReturnValue(resposta);
    const fixture = montar();
    const tela = fixture.nativeElement as HTMLElement;
    const botao = tela.querySelector('button') as HTMLButtonElement;
    botao.click();
    fixture.detectChanges();
    expect(botao.disabled).toBe(false);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    resposta.next(falha(503, 'uniplus.selecao.indisponivel'));
    fixture.detectChanges();
    await new Promise((resolver) => setTimeout(resolver, 0));
    fixture.detectChanges();
    expect(tela.querySelector('[role="status"]')?.textContent).toContain('também falhou');
  });
  it('leva o foco para fora do corpo quando a seção desaparece', async () => {
    listar
      .mockReturnValueOnce(of(falha(503, 'uniplus.selecao.indisponivel')))
      .mockReturnValue(of(sucesso([])));
    const principal = document.createElement('main');
    principal.tabIndex = -1;
    document.body.append(principal);
    const fixture = montar();
    principal.append(fixture.nativeElement as HTMLElement);
    const botao = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    botao.focus();
    botao.click();
    fixture.detectChanges();
    await new Promise((resolver) => setTimeout(resolver, 0));
    fixture.detectChanges();
    expect(document.activeElement).not.toBe(document.body);
    fixture.destroy();
    principal.remove();
  });

  it('mantém o botão até a unidade concluir e leva o foco ao título', async () => {
    const unidade = new Subject<
      | ReturnType<typeof falha>
      | {
          ok: true;
          data: { id: string; sigla: string; nome: string };
          status: number;
          headers: HttpHeaders;
        }
    >();
    listar
      .mockReturnValueOnce(of(falha(503, 'uniplus.selecao.indisponivel')))
      .mockReturnValue(of(sucesso([item])));
    obter.mockReturnValue(unidade);
    const fixture = montar();
    document.body.append(fixture.nativeElement as HTMLElement);
    const botao = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    botao.focus();
    botao.click();
    TestBed.inject(ApplicationRef).tick();
    expect(fixture.nativeElement.querySelector('button')).toBe(botao);
    unidade.next({
      ok: true,
      data: { id: 'unidade-1', sigla: 'UNI', nome: 'Unidade' },
      status: 200,
      headers: new HttpHeaders(),
    });
    TestBed.inject(ApplicationRef).tick();
    await new Promise((resolver) => setTimeout(resolver, 0));
    TestBed.inject(ApplicationRef).tick();
    expect(document.activeElement).toBe(fixture.nativeElement.querySelector('h2'));
    fixture.destroy();
    (fixture.nativeElement as HTMLElement).remove();
  });
  it('oculta a falha da lista já avisada sem ocultar a falha igual da unidade', () => {
    const recusa = falha(503, 'uniplus.selecao.indisponivel');
    listar
      .mockReturnValueOnce(of(sucesso([item], '</colecao?cursor=proximo>; rel="next"')))
      .mockReturnValue(of(recusa));
    obter.mockReturnValue(of(recusa));
    const fixture = montar();
    (fixture.nativeElement.querySelector('[data-pager="next"]') as HTMLButtonElement).click();
    fixture.componentRef.setInput('falhaJaAvisada', recusa.problem);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('[role="alert"]')).toHaveLength(1);
    expect(fixture.nativeElement.textContent).toContain('uniplus.selecao.indisponivel');
  });
});
