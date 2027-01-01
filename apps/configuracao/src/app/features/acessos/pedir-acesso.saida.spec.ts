import { Subject, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ok, pedido } from './testes';
import { dublesDoPedirAcesso, montarPedirAcesso } from './pedir-acesso.page.testing';
import { escolherArquivoNoCampo } from '../../shared/interacao-com-a-tela/interacao-com-a-tela.testing';
import type { ProblemDetails } from '@uniplus/shared-core/http';

const FALHA_DO_SERVIDOR: ProblemDetails = {
  type: '',
  title: 'Servidor indisponível',
  status: 503,
  code: 'uniplus.indisponivel',
  traceId: '',
};

async function prepararEnvioComAnexoPendente(dubles: ReturnType<typeof dublesDoPedirAcesso>) {
  dubles.api.criar.mockReturnValue(of(ok(pedido({ id: 'novo' }))));
  let concluir: (valor: unknown) => void = () => undefined;
  let terminou = false;
  dubles.anexos.anexar.mockImplementation(async () => {
    const desfecho = await new Promise<unknown>((resolver) => (concluir = resolver));
    terminou = true;
    return desfecho;
  });
  const pagina = await montarPedirAcesso(dubles);
  escolherArquivoNoCampo(
    pagina.host,
    new File(['%PDF'], 'designacao.pdf', { type: 'application/pdf' }),
  );
  pagina.digitar('select[formcontrolname="perfilId"]', 'perfil-1');
  pagina.digitar('select[formcontrolname="unidadeId"]', 'unidade-1');
  pagina.digitar('textarea', 'Atendo a comissão do processo seletivo.');
  await pagina.enviar();
  expect(dubles.anexos.anexar).toHaveBeenCalledTimes(1);
  return { pagina, concluir, terminou: () => terminou };
}

describe('PedirAcessoPage: sair durante o envio do anexo', () => {
  const dubles = dublesDoPedirAcesso();
  const { notificacoes } = dubles;

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it.each([
    ['recusado pelo servidor', { ok: false, problema: FALHA_DO_SERVIDOR }],
    ['aceito', { ok: true }],
  ])('o anexo %s depois da saída não avisa nem navega', async (_caso, desfecho) => {
    const { pagina, concluir, terminou } = await prepararEnvioComAnexoPendente(dubles);

    pagina.fixture.destroy();
    concluir(desfecho);
    await new Promise((resolver) => setTimeout(resolver));
    await new Promise((resolver) => setTimeout(resolver));

    expect(terminou()).toBe(true);
    expect(notificacoes.success).not.toHaveBeenCalled();
    expect(notificacoes.warning).not.toHaveBeenCalled();
    expect(notificacoes.errorFromProblem).not.toHaveBeenCalled();
    expect(pagina.navegar).not.toHaveBeenCalled();
  });

  it('sem sair, o anexo aceito avisa e leva ao pedido criado', async () => {
    const { pagina, concluir } = await prepararEnvioComAnexoPendente(dubles);

    concluir({ ok: true });
    await new Promise((resolver) => setTimeout(resolver));
    await new Promise((resolver) => setTimeout(resolver));

    expect(notificacoes.success).toHaveBeenCalledWith(
      'Pedido enviado',
      'O documento segue para verificação.',
    );
    expect(pagina.navegar).toHaveBeenCalledWith(['/acessos/pedidos', 'novo']);
  });

  it('saída durante criar ainda envia o anexo escolhido', async () => {
    const criacao = new Subject<unknown>();
    dubles.api.criar.mockReturnValue(criacao);
    dubles.anexos.anexar.mockResolvedValue({ ok: true });
    const pagina = await montarPedirAcesso(dubles);
    escolherArquivoNoCampo(
      pagina.host,
      new File(['%PDF'], 'designacao.pdf', { type: 'application/pdf' }),
    );
    pagina.digitar('select[formcontrolname="perfilId"]', 'perfil-1');
    pagina.digitar('select[formcontrolname="unidadeId"]', 'unidade-1');
    pagina.digitar('textarea', 'Atendo a comissão do processo seletivo.');
    await pagina.enviar();
    expect(dubles.api.criar).toHaveBeenCalledTimes(1);

    pagina.fixture.destroy();
    criacao.next(ok(pedido({ id: 'novo' })));
    criacao.complete();
    await new Promise((resolver) => setTimeout(resolver));
    await new Promise((resolver) => setTimeout(resolver));

    expect(dubles.anexos.anexar).toHaveBeenCalledTimes(1);
    expect(dubles.anexos.anexar.mock.calls[0]?.[0]).toBe('novo');
    expect(notificacoes.success).not.toHaveBeenCalled();
    expect(notificacoes.warning).not.toHaveBeenCalled();
    expect(notificacoes.errorFromProblem).not.toHaveBeenCalled();
    expect(pagina.navegar).not.toHaveBeenCalled();
  });
});
