import { HttpHeaders } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { apiFailure, apiOk } from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { RascunhosDeProcessosSeletivosApi } from '@uniplus/shared-data/selecao';
import { of, Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { aguardar } from './apoio-da-tela-de-publicacao.testing';
import { CadastroDoProcessoDoRascunhoComponent } from './cadastro-do-processo-do-rascunho.component';
import { DocumentoCorrigidoGuardado } from './documento-corrigido-guardado';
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
describe('Cadastro do processo importado', () => {
  const cadastrarProcesso = vi.fn();
  const success = vi.fn();
  const salvando = signal(false);
  const divergente = signal(false);
  const operacao = signal(false);
  const aguarda = signal(false);
  beforeEach(() => {
    cadastrarProcesso.mockReset();
    success.mockReset();
    salvando.set(false);
    divergente.set(false);
    operacao.set(false);
    aguarda.set(false);
    TestBed.configureTestingModule({
      providers: [
        DocumentoCorrigidoGuardado,
        provideRouter([]),
        {
          provide: ProcessoSeletivoStore,
          useValue: {
            processoSeletivoId: signal('id'),
            geracao: signal(0),
            salvando,
            operacaoEmAndamento: operacao,
            processoForaDeRascunho: signal(false),
            draft: signal({ identificacao: { uploads: [] }, publicacao: { ato: {}, anexos: [] } }),
          },
        },
        {
          provide: RascunhoAbertoService,
          useValue: {
            estado: signal({ tipo: 'aberto', etag: '"1"' }),
            revisaoDivergente: divergente,
            atualizando: signal(false),
            registrarRecusa: (status: number) => {
              if (status === 412) divergente.set(true);
            },
          },
        },
        {
          provide: OperacoesDePublicacaoDoRascunho,
          useValue: { aguardaConfirmacao: aguarda, envio: signal({ tipo: 'nao-enviada' }) },
        },
        { provide: RascunhosDeProcessosSeletivosApi, useValue: { cadastrarProcesso } },
        { provide: NotificationService, useValue: { success } },
      ],
    });
  });
  function montar() {
    const fixture = TestBed.createComponent(CadastroDoProcessoDoRascunhoComponent);
    document.body.append(fixture.nativeElement);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const botao = [...root.querySelectorAll('button')].find((item) =>
      item.textContent?.includes('Cadastrar processo'),
    );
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
  async function enviar(tela: ReturnType<typeof montar>) {
    abrir(tela);
    confirmar(tela);
    await aguardar();
    tela.fixture.detectChanges();
  }
  it('cancela sem enviar e devolve o foco', async () => {
    const tela = montar();
    abrir(tela);
    await Promise.resolve();
    tela.root.querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-cancel"]')?.click();
    tela.fixture.detectChanges();
    await aguardar();
    tela.root.querySelector('dialog')?.dispatchEvent(new Event('close'));
    expect(cadastrarProcesso).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(tela.botao);
  });
  it('envia uma vez a revisão aberta e abre o processo cadastrado', async () => {
    const resposta = new Subject<ReturnType<typeof apiOk<{ id: string }>>>();
    cadastrarProcesso.mockReturnValue(resposta);
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const tela = montar();
    abrir(tela);
    confirmar(tela);
    confirmar(tela);
    expect(tela.root.querySelector('[role=status]')?.getAttribute('aria-busy')).toBe('true');
    expect(cadastrarProcesso).toHaveBeenCalledOnce();
    expect(cadastrarProcesso.mock.calls[0].slice(0, 2)).toEqual(['id', '"1"']);
    resposta.next(apiOk({ id: '01960000-0000-7000-0000-000000000515' }, 201, headers));
    await aguardar();
    expect(tela.fixture.componentInstance.cadastrado()).toBe(true);
    expect(navegar).toHaveBeenCalledWith([
      '/processo-seletivo',
      '01960000-0000-7000-0000-000000000515',
    ]);
    expect(success).toHaveBeenCalledWith('Processo cadastrado. Ele ainda não foi publicado.');
  });
  it.each([
    [404, 'uniplus.inexistente', 'Lista de processos'],
    [403, 'uniplus.permissao', 'Detalhe da API'],
    [428, 'uniplus.selecao.precondicao_requerida', 'Recarregar o processo importado'],
    [503, 'uniplus.concorrencia.espera_esgotada', 'Repetir o cadastro'],
  ])('exibe a recusa %s e sua ação', async (status, code, texto) => {
    cadastrarProcesso.mockReturnValue(of(apiFailure(problema(status, code), status, headers)));
    const tela = montar();
    await enviar(tela);
    expect(tela.root.textContent).toContain('Título da API');
    expect(tela.root.textContent).toContain(texto);
  });
  it('exibe a ação para o processo já publicado', async () => {
    const code = 'uniplus.selecao.rascunho_de_processo_seletivo.ja_publicado';
    cadastrarProcesso.mockReturnValue(of(apiFailure(problema(409, code), 409, headers)));
    const tela = montar();
    await enviar(tela);
    expect(tela.root.textContent).toContain('Título da API');
    expect(tela.root.textContent).toContain('Ver processo seletivo');
  });
  it('exibe um link para o processo já cadastrado', async () => {
    const code = 'uniplus.selecao.rascunho_de_processo_seletivo.ja_cadastrado';
    cadastrarProcesso.mockReturnValue(of(apiFailure(problema(409, code), 409, headers)));
    const tela = montar();
    await enviar(tela);
    expect(tela.root.textContent).toContain('Título da API');
    const links = [...tela.root.querySelectorAll('a')].filter(
      (link) => link.textContent?.trim() === 'Ver processo seletivo',
    );
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute('href')).toBe('/processo-seletivo/id');
  });
  it('marca a página desatualizada quando a revisão diverge', async () => {
    cadastrarProcesso.mockReturnValue(
      of(apiFailure(problema(412, 'uniplus.revisao'), 412, headers)),
    );
    const tela = montar();
    await enviar(tela);
    expect(divergente()).toBe(true);
  });
  it('mostra todas as causas da recusa na ordem recebida', async () => {
    const errors = ['localidade_ausente', 'motivo_desativado', 'terceira', 'quarta'].map(
      (code) => ({ code, field: '/' + code, message: code }),
    );
    cadastrarProcesso.mockReturnValue(
      of(apiFailure({ ...problema(422, 'uniplus.recusado'), errors }, 422, headers)),
    );
    const tela = montar();
    await enviar(tela);
    const texto = tela.root.textContent ?? '';
    expect(errors.map((causa) => texto.indexOf(causa.message))).toEqual(
      [...errors.map((causa) => texto.indexOf(causa.message))].sort((a, b) => a - b),
    );
    for (const causa of errors) expect(texto).toContain(causa.message);
  });
  it('impede a ação enquanto outra operação ocorre', () => {
    operacao.set(true);
    const tela = montar();
    abrir(tela);
    expect(tela.botao.getAttribute('aria-disabled')).toBe('true');
    expect(tela.root.textContent).toContain('Aguarde a ação em andamento terminar.');
    expect(cadastrarProcesso).not.toHaveBeenCalled();
  });
  it('retira a descrição do cadastro ao terminar outra ação', () => {
    operacao.set(true);
    const tela = montar();
    expect(tela.botao.getAttribute('aria-describedby')).toBe('cadastro-outra-acao');
    operacao.set(false);
    tela.fixture.detectChanges();
    expect(tela.botao.hasAttribute('aria-describedby')).toBe(false);
  });
  function conferirMotivoRetirado(tela: ReturnType<typeof montar>, botao: HTMLButtonElement) {
    expect(tela.root.querySelector('#cadastro-outra-acao')).toBeNull();
    expect(botao.hasAttribute('aria-describedby')).toBe(false);
  }
  function conferirBotaoIndisponivelComMotivo(
    tela: ReturnType<typeof montar>,
    botao: HTMLButtonElement,
  ) {
    expect(botao.getAttribute('aria-describedby')).toBe('cadastro-outra-acao');
    expect(tela.root.querySelector('#cadastro-outra-acao')?.textContent).toBe(
      'Aguarde a ação em andamento terminar.',
    );
    expect(botao.getAttribute('aria-disabled')).toBe('true');
  }
  it('explica a publicação a conferir e retira o aviso quando liberado', () => {
    aguarda.set(true);
    const tela = montar();
    expect(tela.root.querySelector('#cadastro-outra-acao')?.textContent).toBe(
      'A publicação aguarda confirmação: use «Conferir publicação».',
    );
    expect(tela.botao.getAttribute('aria-describedby')).toBe('cadastro-outra-acao');
    expect(tela.botao.getAttribute('aria-disabled')).toBe('true');
    abrir(tela);
    expect(cadastrarProcesso).not.toHaveBeenCalled();
    aguarda.set(false);
    tela.fixture.detectChanges();
    conferirMotivoRetirado(tela, tela.botao);
  });
  async function prepararRepeticaoAposRecusa(status: number, code: string) {
    cadastrarProcesso.mockReturnValue(of(apiFailure(problema(status, code), status, headers)));
    const tela = montar();
    await enviar(tela);
    const repetir = [...tela.root.querySelectorAll('button')].find((item) =>
      item.textContent?.includes('Repetir o cadastro'),
    ) as HTMLButtonElement;
    conferirMotivoRetirado(tela, repetir);
    return { tela, repetir };
  }
  it.each([
    [0, 'uniplus.client.network_error'],
    [503, 'uniplus.concorrencia.espera_esgotada'],
  ])('descreve a repetição indisponível após recusa %s', async (status, code) => {
    const { tela, repetir } = await prepararRepeticaoAposRecusa(status, code);
    operacao.set(true);
    tela.fixture.detectChanges();
    conferirBotaoIndisponivelComMotivo(tela, repetir);
    repetir.click();
    expect(cadastrarProcesso).toHaveBeenCalledOnce();
    operacao.set(false);
    tela.fixture.detectChanges();
    conferirMotivoRetirado(tela, repetir);
  });
  it.each([
    [0, 'uniplus.client.network_error', true],
    [503, 'uniplus.concorrencia.espera_esgotada', false],
    [409, 'uniplus.idempotency.processing_conflict', true],
  ])('conserva ou troca a chave conforme a recusa %s', async (status, code, conserva) => {
    cadastrarProcesso.mockReturnValue(of(apiFailure(problema(status, code), status, headers)));
    const tela = montar();
    await enviar(tela);
    const primeira = cadastrarProcesso.mock.calls[0][2].get(IDEMPOTENCY_KEY_TOKEN);
    const repetir = [...tela.root.querySelectorAll('button')].find((botao) =>
      botao.textContent?.includes('Repetir o cadastro'),
    );
    expect(repetir).toBeDefined();
    repetir?.click();
    await aguardar();
    const segunda = cadastrarProcesso.mock.calls[1][2].get(IDEMPOTENCY_KEY_TOKEN);
    expect(segunda === primeira).toBe(conserva);
  });
  it('preserva o aviso de desfecho incerto ao cancelar o diálogo', async () => {
    cadastrarProcesso.mockReturnValue(
      of(apiFailure(problema(0, 'uniplus.client.network_error'), 0, headers)),
    );
    const tela = montar();
    await enviar(tela);
    abrir(tela);
    tela.root.querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-cancel"]')?.click();
    tela.fixture.detectChanges();
    expect(tela.root.textContent).toContain('O cadastro não foi confirmado');
    expect(tela.root.textContent).toContain('Repetir o cadastro');
  });
  it.each([
    ['sem corpo', null],
    ['com identificador que não é texto', { id: ['01960000-0000-7000-0000-000000000515'] }],
  ])('oferece repetição e conferência para sucesso fora do contrato %s', async (_, corpo) => {
    cadastrarProcesso.mockReturnValue(of(apiOk(corpo, 201, headers)));
    const tela = montar();
    await enviar(tela);
    expect(tela.root.textContent).toContain('O cadastro não foi confirmado');
    expect(tela.root.textContent).toContain('Repetir o cadastro');
    expect(tela.root.textContent).toContain('Recarregar para conferir');
  });
});
