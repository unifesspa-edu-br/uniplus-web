import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { abrirAcessoComRecusa, apiFailure, type ApiResult } from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { Subject, firstValueFrom, of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ok } from '../testes';
import {
  ID,
  abrirReclassificacao,
  api,
  botao,
  caixaDe,
  documentos,
  leituras,
  manterComMotivo,
  notificacoes,
  presente,
  reclassificacao,
  type PaginaDaReclassificacao,
} from './reclassificacao.testing';

const OUTRA = '01960000-0000-7000-0000-0000000000e2';

const falha = (status: number, detalhe: string) =>
  apiFailure(
    { type: 'x', title: detalhe, detail: detalhe, status, code: 'uniplus.x', traceId: 't' },
    status,
    new HttpHeaders(),
  );

describe('reclassificação: troca da reclassificação aberta', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.resetTestingModule();
  });

  afterEach(() => (document.body.innerHTML = ''));

  async function trocar(pagina: PaginaDaReclassificacao): Promise<void> {
    leituras.mockReturnValue(of(ok(reclassificacao({ id: OUTRA }))));
    pagina.fixture.componentRef.setInput('id', OUTRA);
    await pagina.assentar();
    await pagina.assentar();
  }

  const dialogoAberto = (host: HTMLElement) => host.querySelector('cfg-motivo-dialog dialog[open]');

  it('o diálogo sem resposta fecha e o motivo e as marcadas não seguem', async () => {
    api.decidir.mockReturnValue(of(falha(503, 'Servidor indisponível')));
    const pagina = await abrirReclassificacao();
    await manterComMotivo(pagina);
    expect(dialogoAberto(pagina.host)).not.toBeNull();

    await trocar(pagina);

    expect(dialogoAberto(pagina.host)).toBeNull();
    expect(pagina.host.textContent).not.toContain('Servidor indisponível');
    expect(pagina.host.querySelector('input[type="checkbox"]:checked')).toBeNull();
    presente(botao(pagina.host, 'Manter suspensas')).click();
    await pagina.assentar();
    expect(dialogoAberto(pagina.host)).toBeNull();
    expect(api.decidir).toHaveBeenCalledTimes(1);
  });

  it('sem trocar, a repetição mantém endereço, corpo e chave', async () => {
    api.decidir.mockReturnValue(of(falha(503, 'Servidor indisponível')));
    const pagina = await abrirReclassificacao();
    await manterComMotivo(pagina);

    const dialogo = presente(pagina.host.querySelector('cfg-motivo-dialog'));
    presente(botao(dialogo, 'Manter suspensas')).click();
    await pagina.assentar();

    const [primeira, segunda] = api.decidir.mock.calls;
    expect(segunda.slice(0, 2)).toEqual(primeira.slice(0, 2));
    expect(segunda[0]).toBe(ID);
    expect(segunda[2].get(IDEMPOTENCY_KEY_TOKEN)).toBe(primeira[2].get(IDEMPOTENCY_KEY_TOKEN));
  });

  it.each(['aceita', 'recusada'])(
    'a decisão anterior, %s depois da troca, não avisa nem aparece',
    async (desfecho) => {
      const resposta = new Subject<unknown>();
      api.decidir.mockReturnValue(resposta);
      const pagina = await abrirReclassificacao();
      await manterComMotivo(pagina);
      await trocar(pagina);
      const leiturasAteAqui = leituras.mock.calls.length;

      resposta.next(
        desfecho === 'aceita'
          ? ok({ decididas: ['c1'], liberadas: [], paraOutraPessoa: [], puladasPorEscopo: [] })
          : falha(422, 'Recusa da anterior'),
      );
      resposta.complete();
      await pagina.assentar();

      expect(notificacoes.success).not.toHaveBeenCalled();
      expect(pagina.host.textContent).not.toContain('Recusa da anterior');
      expect(pagina.host.textContent).not.toContain('Decisão registrada');
      expect(leituras.mock.calls.length).toBe(leiturasAteAqui);
    },
  );

  it.each(['aceito', 'recusado'])(
    'o documento da anterior, %s depois da troca, não abre nem aparece',
    async (desfecho) => {
      const aba = { close: vi.fn(), opener: null, location: { href: '' } };
      const janela = vi.spyOn(window, 'open').mockReturnValue(aba as unknown as Window);
      const acesso = new Subject<ApiResult<{ url: string }>>();
      documentos.abrir.mockImplementation((_perfil, _versao, aindaVale: () => boolean) =>
        abrirAcessoComRecusa(
          () => firstValueFrom(acesso),
          aindaVale,
          (p) => p.title,
        ),
      );
      const pagina = await abrirReclassificacao();
      presente(botao(pagina.host, 'Abrir o documento da versão 1')).click();
      await trocar(pagina);

      acesso.next(
        desfecho === 'aceito'
          ? ok({ url: 'https://armazenamento.test/documento' })
          : falha(422, 'Recusa da anterior'),
      );
      await pagina.assentar();

      expect(aba.close).toHaveBeenCalled();
      expect(aba.location.href).toBe('');
      expect(pagina.host.textContent).not.toContain('Recusa da anterior');
      janela.mockRestore();
    },
  );

  const titulo = (host: HTMLElement) => host.querySelector('h1');

  async function liberarSemResponder() {
    const resposta = new Subject<unknown>();
    api.decidir.mockReturnValue(resposta);
    const pagina = await abrirReclassificacao();
    presente(caixaDe(pagina.host, 'Betina Teste')).click();
    await pagina.assentar();
    presente(botao(pagina.host, 'Liberar as concessões')).click();
    await pagina.assentar();
    const responder = async () => {
      resposta.next(
        ok({ decididas: ['c1'], liberadas: [], paraOutraPessoa: [], puladasPorEscopo: [] }),
      );
      resposta.complete();
      await pagina.assentar();
    };
    return { pagina, responder };
  }

  const livre = () => (document.activeElement as HTMLElement | null)?.blur();
  const emOutroElemento = () => document.body.appendChild(document.createElement('button')).focus();

  it.each([
    ['livre', livre],
    ['em outro elemento', emOutroElemento],
  ])(
    'a resposta da anterior não move o foco de quem está na nova, com o foco %s',
    async (_onde, posicionar) => {
      const { pagina, responder } = await liberarSemResponder();
      await trocar(pagina);
      posicionar();
      const antes = document.activeElement;

      await responder();

      expect(document.activeElement).toBe(antes);
    },
  );

  it('sem trocar, o foco volta ao título quando a decisão termina', async () => {
    const { pagina, responder } = await liberarSemResponder();
    livre();

    await responder();

    expect(document.activeElement).toBe(titulo(pagina.host));
  });

  it('o pedido de leitura do documento não leva o foco na nova', async () => {
    const semLeitura = falha(422, 'Leia o documento');
    api.decidir.mockReturnValue(
      of({
        ...semLeitura,
        problem: {
          ...semLeitura.problem,
          code: 'uniplus.autorizacao.reclassificacao.documento_nao_lido',
        },
      }),
    );
    const pagina = await abrirReclassificacao();
    presente(caixaDe(pagina.host, 'Betina Teste')).click();
    await pagina.assentar();
    presente(botao(pagina.host, 'Liberar as concessões')).click();
    await pagina.assentar();
    expect(document.activeElement?.id).toBe('cfg-versoes-em-uso');

    await trocar(pagina);

    expect(document.activeElement?.id).not.toBe('cfg-versoes-em-uso');
  });
});
