import { TestBed } from '@angular/core/testing';
import { Subject, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { SignedUploadClient } from '@uniplus/shared-core/http';
import { AnexoDoPedidoService } from './anexo-do-pedido.service';
import { ok, pedido, recusa, versaoDoTermo } from './testes';
import {
  dublesDoPedido,
  esperar,
  montarPagina,
  pdf,
  provedoresDaPagina,
  selecionarArquivo,
  solicitadoPorMim,
} from './pedido-detalhe.page.testing';

const OUTRO = '01960000-0000-7000-0000-0000000000f2';
const SERVIDOR_FALHOU = () => recusa('uniplus.internal.unexpected', 503, 'Servidor indisponível');

describe('PedidoDetalhePage — falha do anexo ao trocar de pedido', () => {
  const dubles = dublesDoPedido();

  async function abrirComAnexoReal() {
    vi.resetAllMocks();
    TestBed.resetTestingModule();
    dubles.api.obter.mockReturnValue(of(ok(solicitadoPorMim())));
    dubles.api.trilha.mockReturnValue(of(ok([])));
    dubles.termos.versao.mockReturnValue(of(ok(versaoDoTermo())));
    TestBed.configureTestingModule({
      providers: [
        ...provedoresDaPagina(dubles, [], {}),
        { provide: SignedUploadClient, useValue: { enviar: vi.fn() } },
      ],
    });
    TestBed.overrideProvider(AnexoDoPedidoService, {
      useFactory: () => new AnexoDoPedidoService(),
    });
    const fixture = await montarPagina(pedido().id);
    return { fixture, host: fixture.nativeElement as HTMLElement };
  }

  it('a recusa do servidor no anexo do pedido anterior não avisa depois da troca', async () => {
    const resposta = new Subject<unknown>();
    const { fixture, host } = await abrirComAnexoReal();
    dubles.api.iniciarAnexo.mockReturnValue(resposta);

    await selecionarArquivo(fixture, host, pdf());
    expect(dubles.api.iniciarAnexo).toHaveBeenCalledTimes(1);

    dubles.api.obter.mockReturnValue(of(ok(pedido({ ...solicitadoPorMim(), id: OUTRO }))));
    fixture.componentRef.setInput('id', OUTRO);
    await esperar(fixture);
    await esperar(fixture);

    resposta.next(SERVIDOR_FALHOU());
    resposta.complete();
    await esperar(fixture);

    expect(dubles.notificacoes.errorFromProblem).not.toHaveBeenCalled();
    expect(host.textContent).not.toContain('Servidor indisponível');
  });

  it('sem troca, a falha de servidor do anexo continua avisando como hoje', async () => {
    const { fixture, host } = await abrirComAnexoReal();
    dubles.api.iniciarAnexo.mockReturnValue(of(SERVIDOR_FALHOU()));

    await selecionarArquivo(fixture, host, pdf());

    expect(dubles.api.iniciarAnexo).toHaveBeenCalledTimes(1);
    expect(dubles.notificacoes.errorFromProblem).toHaveBeenCalledOnce();
    expect(dubles.notificacoes.errorFromProblem.mock.calls[0]?.[1]).toEqual({
      title: 'Servidor indisponível',
    });
    expect(host.textContent).toContain('Servidor indisponível');
  });
});
