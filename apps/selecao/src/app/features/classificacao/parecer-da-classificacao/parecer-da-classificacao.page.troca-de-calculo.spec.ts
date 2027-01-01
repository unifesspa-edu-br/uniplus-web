import { beforeEach, describe, expect, it } from 'vitest';
import {
  abrirTela,
  atualizar,
  botao,
  configurarTela,
  inscricaoFavoravel,
  pedidoVivoDaLista,
  recusar,
  responderLista,
  responderSituacao,
  situacaoDe,
  texto,
  type TelaDeTeste,
} from './parecer-da-classificacao.testing';

const DEFINITIVO = situacaoDe({
  produtoId: 'definitivo',
  nome: 'Resultado definitivo',
  calculo: { id: 'calculo-9', numeroDoCalculo: 9, calculadoEm: '2026-12-23T13:00:00Z' },
});

async function filtrarPorFavoraveis(tela: TelaDeTeste): Promise<void> {
  const select = tela.fixture.nativeElement.querySelector(
    'sel-filtros-do-parecer select',
  ) as HTMLSelectElement;
  select.value = 'FAVORAVEL';
  select.dispatchEvent(new Event('change'));
  await atualizar(tela);
}

async function escolherResultado(tela: TelaDeTeste, produtoId: string): Promise<void> {
  const select = tela.fixture.nativeElement.querySelector(
    'sel-resumo-do-parecer select',
  ) as HTMLSelectElement;
  select.value = produtoId;
  select.dispatchEvent(new Event('change'));
  await atualizar(tela);
}

describe('parecer da classificação: troca de cálculo durante a nova tentativa', () => {
  beforeEach(() => configurarTela());

  it('trocar o resultado recomeça o acompanhamento da lista', async () => {
    const tela = await abrirTela();
    await responderSituacao(tela, [situacaoDe(), DEFINITIVO]);
    await responderLista(tela, [inscricaoFavoravel('001')]);
    await filtrarPorFavoraveis(tela);
    recusar(pedidoVivoDaLista(tela), 503, 'uniplus.erro');
    await atualizar(tela);

    botao(tela, 'Tentar novamente').click();
    await atualizar(tela);
    await escolherResultado(tela, 'definitivo');
    const pedido = pedidoVivoDaLista(tela);
    expect(pedido.request.params.get('calculoId')).toBe('calculo-9');
    recusar(pedido, 503, 'uniplus.erro');
    await atualizar(tela);

    expect(texto(tela)).not.toContain('também falhou');
    expect(botao(tela, 'Tentar novamente')).toBeTruthy();
  });

  it('a situação voltar com outro cálculo para o mesmo resultado conclui a nova tentativa', async () => {
    const tela = await abrirTela();
    await responderSituacao(tela);
    recusar(pedidoVivoDaLista(tela), 503, 'uniplus.erro');
    await atualizar(tela);

    const tentar = botao(tela, 'Tentar novamente');
    tentar.focus();
    tentar.click();
    await atualizar(tela);
    const calculoNovo = situacaoDe({
      calculo: { id: 'calculo-2', numeroDoCalculo: 2, calculadoEm: '2026-12-23T13:00:00Z' },
    });
    await responderSituacao(tela, [calculoNovo]);
    pedidoVivoDaLista(tela).flush([inscricaoFavoravel('001')], {
      headers: { 'X-Total-Count': '1' },
    });
    await atualizar(tela);

    expect(texto(tela)).not.toContain('também falhou');
    expect(document.activeElement).toBe(tela.fixture.nativeElement.querySelector('h1'));
  });
});
