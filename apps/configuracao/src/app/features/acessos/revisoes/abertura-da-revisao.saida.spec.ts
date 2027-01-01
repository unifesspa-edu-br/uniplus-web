import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Subject, of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ok, recusa } from '../testes';
import {
  CONDUZIR,
  api,
  assentar,
  botao,
  leituras,
  notificacoes,
  provedores,
} from './revisao.testing';
import { RevisoesPage } from './revisoes.page';

async function montarLista() {
  leituras.mockReturnValue(of(ok([])));
  TestBed.configureTestingModule({ providers: provedores([CONDUZIR]) });
  const fixture = TestBed.createComponent(RevisoesPage);
  const host = fixture.nativeElement as HTMLElement;
  document.body.appendChild(host);
  fixture.detectChanges();
  await assentar();
  const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  return { fixture, host, navegar };
}

describe('RevisoesPage: abertura da revisão depois da saída', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.resetTestingModule();
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('saída durante a abertura com sucesso não avisa nem navega', async () => {
    const resposta = new Subject<unknown>();
    api.abrir.mockReturnValue(resposta);
    const { fixture, host, navegar } = await montarLista();

    botao(host, 'Abrir revisão').click();
    expect(api.abrir).toHaveBeenCalledTimes(1);
    fixture.destroy();
    resposta.next(ok({ id: 'r2' }));
    resposta.complete();
    await assentar();

    expect(notificacoes.success).not.toHaveBeenCalled();
    expect(notificacoes.errorFromProblem).not.toHaveBeenCalled();
    expect(navegar).not.toHaveBeenCalled();
  });

  it('saída durante a abertura com erro do servidor não avisa', async () => {
    const resposta = new Subject<unknown>();
    api.abrir.mockReturnValue(resposta);
    const { fixture, host, navegar } = await montarLista();

    botao(host, 'Abrir revisão').click();
    expect(api.abrir).toHaveBeenCalledTimes(1);
    fixture.destroy();
    resposta.next(recusa('uniplus.indisponivel', 503, 'Servidor indisponível'));
    resposta.complete();
    await assentar();

    expect(notificacoes.errorFromProblem).not.toHaveBeenCalled();
    expect(notificacoes.success).not.toHaveBeenCalled();
    expect(navegar).not.toHaveBeenCalled();
  });

  it('sem saída, a abertura avisa e navega ao detalhe', async () => {
    api.abrir.mockReturnValue(of(ok({ id: 'r2' })));
    const { host, navegar } = await montarLista();

    botao(host, 'Abrir revisão').click();
    await assentar();

    expect(notificacoes.success).toHaveBeenCalledWith('Revisão de acessos aberta');
    expect(navegar).toHaveBeenCalledWith(['/acessos/revisoes', 'r2']);
    expect(notificacoes.errorFromProblem).not.toHaveBeenCalled();
  });
});
