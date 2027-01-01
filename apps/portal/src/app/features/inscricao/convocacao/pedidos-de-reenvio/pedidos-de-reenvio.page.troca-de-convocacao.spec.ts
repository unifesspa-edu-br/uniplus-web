import { HttpTestingController, type TestRequest } from '@angular/common/http/testing';
import { ErrorHandler } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ligarRelogioControlado, passarOTempo } from '@uniplus/shared-testing';
import {
  botaoComTexto,
  situacaoDaNovaTentativa,
  textoDaTela,
} from '../../../nova-tentativa.testing';
import { CenarioDaConvocacao, OUTRA_CONVOCACAO, PEDIDO, recusaDaApi } from '../convocacao.testing';
import {
  CONVOCACAO_DOS_PEDIDOS,
  URL_DOS_PEDIDOS,
  umaConferencia,
  umPedido,
} from './pedidos-de-reenvio.testing';
import { PedidosDeReenvioPage } from './pedidos-de-reenvio.page';

const URL_DOS_OUTROS_PEDIDOS = URL_DOS_PEDIDOS.replace(PEDIDO.convocacaoId, OUTRA_CONVOCACAO.id);

describe('PedidosDeReenvioPage na troca de convocação', () => {
  let cenario: CenarioDaConvocacao;
  let http: HttpTestingController;
  let fixture: ComponentFixture<PedidosDeReenvioPage>;
  let tela: HTMLElement;

  beforeEach(() => {
    ligarRelogioControlado();
    cenario = new CenarioDaConvocacao();
    TestBed.configureTestingModule({
      providers: [
        ...cenario.provedores(),
        provideRouter([]),
        { provide: ErrorHandler, useValue: { handleError: vi.fn() } },
      ],
    });
    fixture = TestBed.createComponent(PedidosDeReenvioPage);
    fixture.componentRef.setInput('processoId', CONVOCACAO_DOS_PEDIDOS.processoSeletivoId);
    fixture.componentRef.setInput('convocacaoId', CONVOCACAO_DOS_PEDIDOS.convocacaoId);
    http = TestBed.inject(HttpTestingController);
    tela = fixture.nativeElement as HTMLElement;
    document.body.append(tela);
    fixture.detectChanges();
  });
  afterEach(() => {
    vi.useRealTimers();
    cenario.conferirPedidos();
    tela.remove();
  });

  const assentar = async (): Promise<void> => {
    await passarOTempo(0);
    fixture.detectChanges();
  };

  const pedidoDaLeitura = (url: string): TestRequest => {
    cenario.pedidoDaLista().flush([...cenario.convocacoes]);
    return http.expectOne(url);
  };

  const tentar = (): void => {
    botaoComTexto(tela, 'Tentar novamente').click();
    fixture.detectChanges();
  };

  it('a primeira falha da convocação nova não é anunciada como nova tentativa repetida', async () => {
    pedidoDaLeitura(URL_DOS_PEDIDOS).flush(...recusaDaApi(500, 'Erro interno'));
    await assentar();

    tentar();
    await assentar();
    const daAntiga = http.expectOne(URL_DOS_PEDIDOS);
    const listaAntiga = cenario.pedidoDaLista();

    fixture.componentRef.setInput('convocacaoId', OUTRA_CONVOCACAO.id);
    fixture.detectChanges();
    await assentar();
    if (!daAntiga.cancelled) daAntiga.flush(...recusaDaApi(500, 'Erro interno'));
    if (!listaAntiga.cancelled) listaAntiga.flush([...cenario.convocacoes]);
    pedidoDaLeitura(URL_DOS_OUTROS_PEDIDOS).flush(...recusaDaApi(500, 'Erro interno'));
    await assentar();

    expect(textoDaTela(tela)).not.toContain('também falhou');
    expect(situacaoDaNovaTentativa(tela)).toBe('');

    tentar();
    await assentar();
    pedidoDaLeitura(URL_DOS_OUTROS_PEDIDOS).flush(umaConferencia([umPedido()]));
    await assentar();
    expect(textoDaTela(tela)).toContain('Comprovante de residência');
  });
});
