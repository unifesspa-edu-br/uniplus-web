import { SituacaoDoPedidoDeReenvioCodigo } from '@uniplus/shared-data/selecao';
import { ligarRelogioControlado } from '@uniplus/shared-testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ParecerNaTela, cadastroAberto } from '../parecer/parecer.testing';
import { TelaDaPreAnalise, cadastroEmPreAnalise } from '../pre-analise/pre-analise.testing';
import { ARQUIVO, item } from './cadastro.testing';

const pedido = {
  itemDoPedidoId: 'p1',
  motivo: { codigo: 'ILEGIVEL', descricao: 'Documento ilegível' },
  explicacao: 'A página está cortada.',
  pedidoEm: '2027-02-01T15:00:00Z',
  situacao: { codigo: SituacaoDoPedidoDeReenvioCodigo.ALTERADO_NO_FORMULARIO, rotulo: 'Alterado' },
};

const itens = [
  item({
    itemId: 'i1',
    exigencia: { id: 'x1', nome: 'Histórico escolar' },
    arquivos: [ARQUIVO],
    arquivoReenviado: true,
    pedidosDeReenvio: [pedido],
  }),
  item({
    itemId: 'i2',
    exigencia: { id: 'x2', nome: 'Escola pública' },
    arquivos: [ARQUIVO],
    arquivoReenviado: true,
  }),
  item({ itemId: 'i3', exigencia: { id: 'x3', nome: 'Identidade' }, arquivoReenviado: false }),
  item({ itemId: 'i4', exigencia: { id: 'x4', nome: 'Certidão' } }),
];

describe.each(['pré-análise', 'parecer'] as const)('arquivo reenviado na %s', (telaNome) => {
  let tela: TelaDaPreAnalise | ParecerNaTela;

  beforeEach(async () => {
    ligarRelogioControlado();
    tela = telaNome === 'pré-análise' ? new TelaDaPreAnalise() : new ParecerNaTela();
    const cadastro =
      telaNome === 'pré-análise' ? cadastroEmPreAnalise({ itens }) : cadastroAberto({ itens });
    await tela.abrir(cadastro);
  });

  afterEach(() => {
    try {
      tela.desmontar();
    } finally {
      vi.useRealTimers();
    }
  });

  it('mostra a marca com o nome de cada documento indicado', () => {
    const documentos = tela.todos(
      'sel-documentos-do-cadastro article, sel-decisao-do-documento article',
    );
    expect(documentos).toHaveLength(4);
    const titulos = documentos.map((documento) => {
      const titulo = documento.querySelector('h4, h5');
      if (!titulo) throw new Error('Documento sem título');
      return titulo;
    });
    expect(titulos.map((titulo) => titulo.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      'Histórico escolar Arquivo reenviado',
      'Escola pública Arquivo reenviado',
      'Identidade',
      'Certidão',
    ]);
    if (telaNome === 'parecer') {
      expect(documentos[0].getAttribute('aria-labelledby')).toBe(titulos[0].id);
      expect(documentos[1].getAttribute('aria-labelledby')).toBe(titulos[1].id);
    }
  });

  it('mantém o motivo e a explicação apenas no documento do pedido', () => {
    const documentos = tela.todos(
      'sel-documentos-do-cadastro article, sel-decisao-do-documento article',
    );
    expect(documentos[0].textContent).toContain('Documento ilegível');
    expect(documentos[0].textContent).toContain('A página está cortada.');
    for (const documento of documentos.slice(1)) {
      expect(documento.textContent).not.toContain('Documento ilegível');
      expect(documento.textContent).not.toContain('A página está cortada.');
    }
  });
});
