import axe from 'axe-core';
import { afterEach, describe, expect, it } from 'vitest';
import {
  type FormularioDaConvocacaoResumoDto,
  SituacaoDoItemDoPedidoCodigo,
} from '@uniplus/shared-data/selecao';

import { ABERTO, comEnvio } from './convocacao.testing';
import {
  PaginaDaConvocacao,
  abertoComFamilia,
  semEspacos,
} from './formulario-da-convocacao.page.testing';
import {
  itemEm,
  umItem,
  umPedido,
  umaConferencia,
} from './pedidos-de-reenvio/pedidos-de-reenvio.testing';

const COM_ITENS: FormularioDaConvocacaoResumoDto = {
  ...comEnvio(ABERTO),
  aceitaEnvio: true,
  itensComPedidoDeReenvio: 2,
  itensAReenviar: 1,
};
const ESCOLA = umItem({ documento: undefined, dado: { codigo: 'ESCOLA' } });
const RENDA_JA_ALTERADA = itemEm(SituacaoDoItemDoPedidoCodigo.ALTERADO_NO_FORMULARIO, {
  itemDoPedidoId: 'item-2',
  documento: undefined,
  dado: { codigo: 'RENDA', grupoCodigo: 'FAMILIA' },
  pessoa: { ocorrenciaId: 'um', rotulo: 'João' },
});
const DE_OUTRO_FORMULARIO = umPedido({
  pedidoId: 'pedido-2',
  formularioCodigo: 'OUTRO',
  itens: [
    umItem({
      itemDoPedidoId: 'item-3',
      documento: undefined,
      dado: { codigo: 'RENDA', grupoCodigo: 'FAMILIA' },
      pessoa: { ocorrenciaId: 'dois', rotulo: 'Maria' },
    }),
  ],
});
const PEDIDOS = umaConferencia([
  umPedido({ itens: [ESCOLA, RENDA_JA_ALTERADA] }),
  DE_OUTRO_FORMULARIO,
]);

describe('o envio livre com pedido de reenvio', () => {
  let pagina: PaginaDaConvocacao;

  afterEach(() => pagina.encerrar());

  const assentar = async (): Promise<void> => {
    pagina.fixture.detectChanges();
    await pagina.fixture.whenStable();
    pagina.fixture.detectChanges();
  };
  const abrir = async (resumo: FormularioDaConvocacaoResumoDto): Promise<void> => {
    pagina = new PaginaDaConvocacao();
    pagina.abrir(abertoComFamilia(1, { resumo }));
    await assentar();
  };
  const abrirComPedidos = async (): Promise<void> => {
    await abrir(COM_ITENS);
    pagina.responder(pagina.cenario.pedidoDosPedidos(), PEDIDOS);
    await assentar();
  };
  const marcados = (): (string | undefined)[] =>
    [...pagina.tela.querySelectorAll('ui-tag')]
      .filter((marca) => semEspacos(marca) === 'Correção pedida')
      .map((marca) => marca.closest<HTMLElement>('[data-campo]')?.dataset['campo']);

  it('marca só o que está em aberto neste formulário, e tudo segue editável', async () => {
    await abrirComPedidos();

    expect(marcados()).toEqual(['ESCOLA']);
    for (const campo of ['ESCOLA', 'FAMILIA.um.RENDA', 'FAMILIA.dois.RENDA']) {
      expect(pagina.tela.querySelectorAll(`[data-campo="${campo}"] input`)).toHaveLength(1);
    }
    expect(pagina.tela.textContent).not.toContain('Só para leitura.');
    expect(pagina.tela.textContent).not.toContain(ESCOLA.explicacao);
  });

  it('descreve o campo marcado para quem usa leitor de tela', async () => {
    await abrirComPedidos();

    const campo = pagina.tela.querySelector('[data-campo="ESCOLA"] input');
    const descricoes = (campo?.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .map((id) => semEspacos(pagina.tela.querySelector(`[id="${id}"]`)));
    expect(descricoes).toContain('Correção pedida');
    const { violations } = await axe.run(pagina.tela, { rules: { region: { enabled: false } } });
    expect(violations.map((v) => v.id)).toEqual([]);
  });

  it('sem item a corrigir, não lê os pedidos', async () => {
    await abrir({ ...COM_ITENS, itensAReenviar: 0 });

    expect(marcados()).toEqual([]);
  });

  it('se a leitura dos pedidos falha, o formulário segue com o aviso', async () => {
    await abrir(COM_ITENS);
    pagina.responder(pagina.cenario.pedidoDosPedidos(), 'indisponível', {
      status: 500,
      statusText: 'Erro',
    });
    await assentar();

    expect(marcados()).toEqual([]);
    const aviso = pagina.alerta('Há itens para corrigir');
    expect(semEspacos(aviso?.querySelector('a'))).toBe('Ver os pedidos de reenvio');
    expect(pagina.valorDe('ESCOLA')).toBe('Escola Antiga');
  });
});
