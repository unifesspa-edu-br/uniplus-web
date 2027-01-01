import {
  SituacaoDoPedidoDeReenvioCodigo,
  type PedidoDeReenvioFeitoDto,
} from '@uniplus/shared-data/selecao';
import { ligarRelogioControlado } from '@uniplus/shared-testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CadastroNaTela, cadastroAberto, item } from './cadastro.testing';

const PEDIDO: PedidoDeReenvioFeitoDto = {
  itemDoPedidoId: 'p1',
  motivo: { codigo: 'ILEGIVEL', descricao: 'Documento ilegível' },
  explicacao: 'A segunda página está cortada.',
  pedidoEm: '2027-02-01T15:00:00Z',
  situacao: {
    codigo: SituacaoDoPedidoDeReenvioCodigo.ALTERADO_NO_FORMULARIO,
    rotulo: 'Alterado no formulário',
  },
};

describe('o que a pré-análise entregou, em consulta no cadastro', () => {
  let tela: CadastroNaTela;

  beforeEach(() => {
    ligarRelogioControlado();
    tela = new CadastroNaTela();
  });

  afterEach(() => {
    try {
      tela.desmontar();
    } finally {
      vi.useRealTimers();
    }
  });

  it('mostra no documento o motivo, a explicação, a data e a situação de cada pedido', async () => {
    const semExplicacao = { ...PEDIDO, itemDoPedidoId: 'p0', explicacao: undefined };
    await tela.abrir(
      cadastroAberto({ itens: [item({ pedidosDeReenvio: [PEDIDO, semExplicacao] })] }),
    );

    const [primeiro, segundo] = tela.todos('sel-pedidos-feitos li');
    expect(primeiro.textContent).toContain('01/02/2027');
    expect(primeiro.textContent).toContain('Documento ilegível');
    expect(primeiro.textContent).toContain('A segunda página está cortada.');
    expect(primeiro.textContent).toContain('Alterado no formulário');
    expect(segundo.textContent).not.toContain('Explicação');
    expect(tela.todos('sel-pedidos-feitos button')).toHaveLength(0);
  });

  it('mostra o parecer preliminar com a etapa e a data, também sem texto', async () => {
    await tela.abrir(
      cadastroAberto({
        pareceresPreliminares: [
          {
            etapaNome: 'Pré-análise dos documentos',
            concluidaEm: '2027-02-01T15:00:00Z',
            motivo: PEDIDO.motivo,
          },
        ],
      }),
    );

    const parecer = tela.um('sel-pareceres-preliminares').textContent;
    expect(parecer).toContain('Pré-análise dos documentos');
    expect(parecer).toContain('01/02/2027');
    expect(parecer).toContain('Documento ilegível');
    expect(parecer).not.toContain('Texto');
  });

  it('sem pedido nem parecer, não mostra essas partes', async () => {
    await tela.abrir();

    expect(tela.todos('sel-pedidos-feitos ul')).toHaveLength(0);
    expect(tela.texto()).not.toContain('Parecer preliminar');
  });
});
