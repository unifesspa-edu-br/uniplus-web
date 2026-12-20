import { HttpHeaders } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { apiFailure, apiOk } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { RascunhosDeProcessosSeletivosApi } from '@uniplus/shared-data/selecao';
import { of, Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { aguardar } from './apoio-da-tela-de-publicacao.testing';
import { DocumentoCorrigidoGuardado } from './documento-corrigido-guardado';
import { ExclusaoDoRascunhoComponent } from './exclusao-do-rascunho.component';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';
import { RascunhoAbertoService } from './rascunho-aberto.service';

const headers = new HttpHeaders();
const problema = (status: number, code: string) => ({
  status,
  code,
  title: 'Título da API',
  detail: 'Detalhe da API',
  type: 'about:blank',
  traceId: '',
});
describe('Exclusão do processo importado', () => {
  const excluir = vi.fn();
  const success = vi.fn();
  const salvando = signal(false);
  const divergente = signal(false);
  const aguarda = signal(false);
  const operacao = signal(false);
  const draft = signal({
    identificacao: { uploads: [] as { fase: string }[] },
    publicacao: { anexos: [] as { fase: string; retirando?: boolean }[] },
  });
  function provedorDoStore() {
    return {
      provide: ProcessoSeletivoStore,
      useValue: {
        processoSeletivoId: signal('id'),
        geracao: signal(0),
        salvando,
        operacaoEmAndamento: operacao,
        draft,
      },
    };
  }
  function provedorDaLeitura() {
    return {
      provide: RascunhoAbertoService,
      useValue: {
        estado: signal({ tipo: 'aberto', etag: '"1"' }),
        revisaoDivergente: divergente,
        atualizando: signal(false),
        registrarRecusa: (status: number) => {
          if (status === 412) divergente.set(true);
        },
      },
    };
  }
  function configurarExclusao() {
    TestBed.configureTestingModule({
      providers: [
        DocumentoCorrigidoGuardado,
        provideRouter([]),
        provedorDoStore(),
        provedorDaLeitura(),
        {
          provide: OperacoesDePublicacaoDoRascunho,
          useValue: { aguardaConfirmacao: aguarda, envio: signal({ tipo: 'nao-enviada' }) },
        },
        { provide: RascunhosDeProcessosSeletivosApi, useValue: { excluir } },
        { provide: NotificationService, useValue: { success } },
      ],
    });
  }
  beforeEach(() => {
    excluir.mockReset();
    success.mockReset();
    salvando.set(false);
    divergente.set(false);
    aguarda.set(false);
    operacao.set(false);
    draft.set({ identificacao: { uploads: [] }, publicacao: { anexos: [] } });
    configurarExclusao();
  });
  function montar() {
    const fixture = TestBed.createComponent(ExclusaoDoRascunhoComponent);
    document.body.append(fixture.nativeElement);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const botao = root.querySelector<HTMLButtonElement>('button');
    if (!botao) throw new Error('Botão ausente');
    return { fixture, root, botao };
  }
  function abrir(tela: ReturnType<typeof montar>) {
    tela.botao.focus();
    tela.botao.click();
    tela.fixture.detectChanges();
  }
  function confirmar(tela: ReturnType<typeof montar>) {
    tela.root.querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.click();
    tela.fixture.detectChanges();
  }
  async function abrirConfirmarEAguardar(tela: ReturnType<typeof montar>) {
    abrir(tela);
    confirmar(tela);
    await aguardar();
    tela.fixture.detectChanges();
  }
  function impedirPor(causa: string) {
    if (causa === 'operação') operacao.set(true);
    if (causa === 'publicação') aguarda.set(true);
    if (causa === 'revisão') divergente.set(true);
    if (causa === 'edital')
      draft.update((d) => ({ ...d, identificacao: { uploads: [{ fase: 'verificando' }] } }));
    if (causa === 'anexo' || causa === 'retirada') impedirPorAnexo(causa);
  }
  function impedirPorAnexo(causa: string) {
    const anexo = {
      fase: causa === 'anexo' ? 'enviando' : 'confirmado',
      retirando: causa === 'retirada',
    };
    draft.update((d) => ({ ...d, publicacao: { anexos: [anexo] } }));
  }
  it('cancelar devolve o foco sem enviar', async () => {
    const tela = montar();
    abrir(tela);
    await Promise.resolve();
    tela.root.querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-cancel"]')?.click();
    tela.fixture.detectChanges();
    await aguardar();
    tela.root.querySelector('dialog')?.dispatchEvent(new Event('close'));
    expect(excluir).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(tela.botao);
  });
  it('exclui a revisão vista e navega sem publicar', async () => {
    const resposta = new Subject<ReturnType<typeof apiOk<void>>>();
    excluir.mockReturnValue(resposta);
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const tela = montar();
    abrir(tela);
    confirmar(tela);
    expect(excluir).toHaveBeenCalledOnce();
    expect(excluir.mock.calls[0].slice(0, 2)).toEqual(['id', '"1"']);
    expect(salvando()).toBe(true);
    resposta.next(apiOk(undefined, 204, headers));
    await aguardar();
    expect(success).toHaveBeenCalledWith('Processo importado excluído.');
    expect(navegar).toHaveBeenCalledWith(['/processo-seletivo']);
  });
  it.each([
    [404, 'uniplus.inexistente'],
    [403, 'uniplus.permissao'],
    [401, 'uniplus.autenticacao'],
    [400, 'uniplus.pedido'],
    [409, 'uniplus.concorrencia.conflito'],
    [0, 'uniplus.client.network_error'],
  ])('mostra a recusa %s da API', async (status, code) => {
    excluir.mockReturnValue(of(apiFailure(problema(status, code), status, headers)));
    const tela = montar();
    await abrirConfirmarEAguardar(tela);
    if (status === 0) expect(tela.root.textContent).toContain('servidor');
    else {
      expect(tela.root.textContent).toContain('Título da API');
      expect(tela.root.textContent).toContain('Detalhe da API');
    }
  });
  it.each([
    [428, 'uniplus.selecao.precondicao_requerida', 'Recarregar o processo importado'],
    [503, 'uniplus.concorrencia.espera_esgotada', 'Repetir a exclusão'],
    [409, 'uniplus.selecao.rascunho_de_processo_seletivo.ja_publicado', 'Ver processo seletivo'],
  ])('oferece ação para recusa %s', async (status, code, texto) => {
    excluir.mockReturnValue(of(apiFailure(problema(status, code), status, headers)));
    const tela = montar();
    await abrirConfirmarEAguardar(tela);
    for (const esperado of ['Título da API', 'Detalhe da API', texto])
      expect(tela.root.textContent).toContain(esperado);
    if (status === 503) {
      repetirExclusao(tela);
      expect(excluir).toHaveBeenCalledTimes(2);
    }
  });
  it('pede a recarga do processo importado após a recusa 428', async () => {
    const recusa = problema(428, 'uniplus.selecao.precondicao_requerida');
    excluir.mockReturnValue(of(apiFailure(recusa, 428, headers)));
    const tela = montar();
    const recarregar = vi.fn();
    tela.fixture.componentInstance.recarregar.subscribe(recarregar);
    await abrirConfirmarEAguardar(tela);
    [...tela.root.querySelectorAll('button')]
      .find((botao) => botao.textContent?.includes('Recarregar'))
      ?.click();
    expect(recarregar).toHaveBeenCalledOnce();
  });
  function recusaDeEspera() {
    return apiFailure(problema(503, 'uniplus.concorrencia.espera_esgotada'), 503, headers);
  }
  function repetirExclusao(tela: ReturnType<typeof montar>) {
    const repetir = [...tela.root.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Repetir'),
    );
    repetir?.focus();
    repetir?.click();
    tela.fixture.detectChanges();
  }
  function statusDaExclusao(tela: ReturnType<typeof montar>) {
    return tela.root.querySelector('[role="status"]')?.textContent;
  }
  it('mantém foco em Excluir ao repetir uma recusa e anuncia o envio', async () => {
    const resposta = new Subject<ReturnType<typeof apiFailure>>();
    excluir.mockReturnValueOnce(of(recusaDeEspera())).mockReturnValueOnce(resposta);
    const tela = montar();
    await abrirConfirmarEAguardar(tela);
    repetirExclusao(tela);
    expect(document.activeElement).toBe(tela.botao);
    expect(statusDaExclusao(tela)).toContain('Excluindo o processo importado…');
    resposta.next(recusaDeEspera());
    await aguardar();
    tela.fixture.detectChanges();
    expect(document.activeElement).toBe(tela.botao);
    expect(statusDaExclusao(tela)?.trim()).toBe('');
  });
  it.each(['uniplus.selecao.precondicao_falhou', 'uniplus.selecao.outro_codigo'])(
    'marca revisão divergente em 412 com o código %s',
    async (code) => {
      excluir.mockReturnValue(of(apiFailure(problema(412, code), 412, headers)));
      const tela = montar();
      await abrirConfirmarEAguardar(tela);
      expect(divergente()).toBe(true);
      tela.fixture.detectChanges();
      expect(tela.root.textContent).toContain('Título da API');
      expect(tela.root.textContent).toContain('Detalhe da API');
    },
  );
  it.each(['operação', 'publicação', 'revisão', 'edital', 'anexo', 'retirada'])(
    'impede exclusão durante %s',
    (causa) => {
      impedirPor(causa);
      const tela = montar();
      abrir(tela);
      expect(tela.botao.getAttribute('aria-disabled')).toBe('true');
      expect(excluir).not.toHaveBeenCalled();
      expect(tela.root.querySelector('dialog')?.open).toBe(false);
    },
  );
  it('impede excluir enquanto o arquivo é lido', () => {
    const guardado = TestBed.inject(DocumentoCorrigidoGuardado);
    guardado.iniciarLeitura();
    const tela = montar();
    abrir(tela);
    expect(tela.botao.getAttribute('aria-disabled')).toBe('true');
    expect(excluir).not.toHaveBeenCalled();
    expect(tela.root.querySelector('dialog')?.open).toBe(false);
  });
  function conferirMotivoRetirado(tela: ReturnType<typeof montar>) {
    expect(tela.root.querySelector('#exclusao-outra-acao')).toBeNull();
    expect(tela.botao.hasAttribute('aria-describedby')).toBe(false);
  }
  function conferirBotaoIndisponivelComMotivo(tela: ReturnType<typeof montar>, texto: string) {
    expect(tela.botao.getAttribute('aria-describedby')).toBe('exclusao-outra-acao');
    expect(tela.root.querySelector('#exclusao-outra-acao')?.textContent).toBe(texto);
    expect(tela.botao.getAttribute('aria-disabled')).toBe('true');
    abrir(tela);
    expect(excluir).not.toHaveBeenCalled();
  }
  it('descreve a exclusão enquanto outra ação ocorre', () => {
    const tela = montar();
    conferirMotivoRetirado(tela);
    operacao.set(true);
    tela.fixture.detectChanges();
    conferirBotaoIndisponivelComMotivo(tela, 'Aguarde a ação em andamento terminar.');
    operacao.set(false);
    tela.fixture.detectChanges();
    conferirMotivoRetirado(tela);
  });
  it.each([
    ['publicação', 'A publicação aguarda confirmação: use «Conferir publicação».'],
    ['revisão', 'O processo importado mudou: use «Recarregar o processo importado».'],
  ])('explica a indisponibilidade por %s e retira o aviso', (causa, texto) => {
    impedirPor(causa);
    const tela = montar();
    conferirBotaoIndisponivelComMotivo(tela, texto);
    aguarda.set(false);
    divergente.set(false);
    tela.fixture.detectChanges();
    conferirMotivoRetirado(tela);
  });
});
