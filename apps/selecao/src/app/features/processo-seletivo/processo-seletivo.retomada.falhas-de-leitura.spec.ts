import { errorResult, mockProblemDetails, okResult } from '@uniplus/shared-testing';
import { AnuncioDaConclusao } from '@uniplus/shared-ui/components';
import { ErrorHandler } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BehaviorSubject, Subject, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { exigenciaDaApi } from './wizard/shared/exigencias/exigencias.testing';
import {
  PROCESSO_ID,
  OUTRO_ID,
  MONTAGEM_LENTA,
  detalhe,
  montar,
  propagar,
} from './processo-seletivo.retomada.testing';

describe('ProcessoSeletivoPage — falhas de leitura', MONTAGEM_LENTA, () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('mostra falha ao receber conteúdo ilegível e comunica o erro original', async () => {
    const regra = exigenciaDaApi({ requisitos: { formatosPermitidos: [{ formato: {} }] } });
    const cenario = montar({
      obter: vi.fn(() => of(okResult(detalhe({ regrasDeComprovacao: [regra] })))),
    });
    const tratar = vi
      .spyOn(TestBed.inject(ErrorHandler), 'handleError')
      .mockImplementation(() => undefined);
    await propagar();
    cenario.fixture.detectChanges();
    expect(cenario.store.hidratando()).toBe(false);
    expect(cenario.store.falhaDeLeitura()?.motivo).toBe('falhaTemporaria');
    expect(cenario.host.textContent).toContain(
      'O servidor devolveu o processo seletivo, mas esta tela não conseguiu ler o conteúdo.',
    );
    expect(cenario.host.textContent).not.toContain('Carregando o processo seletivo');
    expect(cenario.host.textContent).toContain('Tentar novamente');
    expect(tratar).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Formato de arquivo inválido.' }),
    );
  });

  it('registra falha de leitura superada sem exibi-la na tela', async () => {
    const paramMap = new BehaviorSubject<{ get: (k: string) => string | null }>({
      get: () => PROCESSO_ID,
    });
    const pendente = new Subject<never>();
    const erro = new Error('Falha anterior');
    const obter = vi.fn((id: string) =>
      id === PROCESSO_ID ? pendente : of(okResult(detalhe({ id }))),
    );
    const cenario = montar({ paramMap, obter });
    const tratar = vi
      .spyOn(TestBed.inject(ErrorHandler), 'handleError')
      .mockImplementation(() => undefined);
    paramMap.next({ get: () => OUTRO_ID });
    await propagar();
    pendente.error(erro);
    await propagar();
    expect(cenario.store.processoSeletivoId()).toBe(OUTRO_ID);
    expect(cenario.store.hidratando()).toBe(false);
    expect(cenario.store.falhaDeLeitura()).toBeNull();
    expect(tratar).toHaveBeenCalledWith(erro);
  });

  /**
   * Um id inexistente não pode virar cadastro novo — o operador
   * preencheria tudo de novo e criaria uma duplicata no passo 2.
   */
  it('404 informa o não encontrado sem inicializar rascunho', async () => {
    const cenario = montar({
      obter: vi.fn(() =>
        of(errorResult(mockProblemDetails({ status: 404, title: 'Processo não encontrado' }))),
      ),
    });
    await propagar();
    cenario.fixture.detectChanges();

    expect(cenario.store.falhaDeLeitura()?.motivo).toBe('naoEncontrado');
    expect(cenario.store.processoSeletivoId()).toBeNull();
    expect(cenario.store.remoteSnapshot()).toBeNull();
    expect(cenario.host.textContent).toContain('não encontrado');
  });

  it('403 distingue a falta de permissão', async () => {
    const cenario = montar({
      obter: vi.fn(() => of(errorResult(mockProblemDetails({ status: 403 })))),
    });
    await propagar();

    expect(cenario.store.falhaDeLeitura()?.motivo).toBe('semPermissao');
  });

  /** Falha temporária é a única que oferece repetir a leitura. */
  it('5xx oferece nova tentativa', async () => {
    const cenario = montar({
      obter: vi.fn(() => of(errorResult(mockProblemDetails({ status: 503 })))),
    });
    await propagar();
    cenario.fixture.detectChanges();

    expect(cenario.store.falhaDeLeitura()?.motivo).toBe('falhaTemporaria');
    const botao = Array.from(
      cenario.host.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Tentar novamente'));
    expect(botao).toBeDefined();
  });

  it('não oferece nova tentativa quando o processo não existe', async () => {
    const cenario = montar({
      obter: vi.fn(() => of(errorResult(mockProblemDetails({ status: 404 })))),
    });
    await propagar();
    cenario.fixture.detectChanges();

    const botao = Array.from(
      cenario.host.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Tentar novamente'));
    expect(botao).toBeUndefined();
  });

  it('sempre oferece o caminho de volta à listagem', async () => {
    const cenario = montar({
      obter: vi.fn(() => of(errorResult(mockProblemDetails({ status: 404 })))),
    });
    await propagar();
    cenario.fixture.detectChanges();

    const voltar = Array.from(
      cenario.host.querySelectorAll('a') as NodeListOf<HTMLAnchorElement>,
    ).find((a) => a.textContent?.includes('Voltar à listagem'));
    expect(voltar?.getAttribute('href')).toBe('/processo-seletivo');
  });

  /** Endereço malformado é recusado antes de gastar uma ida ao servidor. */
  it('id fora do formato UUID não chega à API', async () => {
    const cenario = montar({ id: 'nao-e-uuid' });
    await propagar();

    expect(cenario.obter).not.toHaveBeenCalled();
    expect(cenario.store.falhaDeLeitura()?.motivo).toBe('idInvalido');
  });

  it('repete a leitura pelo botão de nova tentativa', async () => {
    const obter = vi
      .fn()
      .mockReturnValueOnce(of(errorResult(mockProblemDetails({ status: 503 }))))
      .mockReturnValueOnce(of(okResult(detalhe())));
    const cenario = montar({ obter });
    await propagar();
    cenario.fixture.detectChanges();

    const botao = Array.from(
      cenario.host.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Tentar novamente')) as HTMLButtonElement;
    botao.click();
    await propagar();

    expect(obter).toHaveBeenCalledTimes(2);
    expect(cenario.store.falhaDeLeitura()).toBeNull();
    expect(cenario.store.processoSeletivoId()).toBe(PROCESSO_ID);
  });
});

describe('ProcessoSeletivoPage — recusa na nova tentativa', MONTAGEM_LENTA, () => {
  beforeEach(() => TestBed.resetTestingModule());

  it.each([
    ['404', 404],
    ['403', 403],
  ])('503 seguido de %s fica na tela da recusa, sem anunciar a conclusão', async (_, status) => {
    const obter = vi
      .fn()
      .mockReturnValueOnce(of(errorResult(mockProblemDetails({ status: 503 }))))
      .mockReturnValueOnce(of(errorResult(mockProblemDetails({ status }))));
    const cenario = montar({ obter });
    const anunciar = vi.spyOn(TestBed.inject(AnuncioDaConclusao), 'anunciar');
    await propagar();
    cenario.fixture.detectChanges();

    const botao = Array.from(
      cenario.host.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Tentar novamente')) as HTMLButtonElement;
    botao.click();
    cenario.fixture.detectChanges();
    await propagar();
    cenario.fixture.detectChanges();
    await propagar();
    cenario.fixture.detectChanges();

    expect(cenario.store.falhaDeLeitura()?.motivo).not.toBe('falhaTemporaria');
    expect(anunciar).not.toHaveBeenCalled();
  });
});
