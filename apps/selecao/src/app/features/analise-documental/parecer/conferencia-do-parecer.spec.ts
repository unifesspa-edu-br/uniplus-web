import {
  type CadastroAbertoDto,
  SituacaoDoCadastroCodigo,
  RespostaDaConferenciaCodigo,
} from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { PARECER, ParecerNaTela, cadastroAberto } from './parecer.testing';

const CRIADO = { status: 201, statusText: 'Created' };

const DOIS_ITENS: Partial<CadastroAbertoDto> = {
  itensDeConferencia: [
    { chave: 'legivel', texto: 'Arquivo legível', resposta: RespostaDaConferenciaCodigo.ATENDIDO },
    { chave: 'assinado', texto: 'Arquivo assinado' },
  ],
};

describe('lista de conferência no parecer', () => {
  let tela: ParecerNaTela;

  beforeEach(() => {
    tela = new ParecerNaTela();
  });

  afterEach(() => tela.desmontar());

  const grupo = (indice: number) =>
    tela.todos<HTMLFieldSetElement>('sel-lista-de-conferencia fieldset')[indice];
  const marcada = (indice: number) => grupo(indice).querySelector('input:checked');
  const valorDe = (indice: number) => (marcada(indice) as HTMLInputElement | null)?.value;

  async function marcar(indice: number, opcao = 0): Promise<void> {
    grupo(indice).querySelectorAll('input')[opcao].click();
    await tela.assentar();
  }

  it('parte das respostas lidas e as envia com o parecer', async () => {
    await tela.abrir(cadastroAberto(DOIS_ITENS));
    expect(valorDe(0)).toBe('ATENDIDO');
    expect(marcada(1)).toBeNull();

    await tela.aceitarTudo();
    await marcar(1, 1);
    await tela.registrar();

    const pedido = tela.pedidoDoParecer();
    expect(pedido.request.body.marcacoes).toEqual([
      { chave: 'legivel', resposta: RespostaDaConferenciaCodigo.ATENDIDO },
      { chave: 'assinado', resposta: RespostaDaConferenciaCodigo.NAO_ATENDIDO },
    ]);
    pedido.flush({ situacao: SituacaoDoCadastroCodigo.CONCLUIDA }, CRIADO);
    await tela.assentar();
    const lidas = [RespostaDaConferenciaCodigo.ATENDIDO, RespostaDaConferenciaCodigo.NAO_ATENDIDO];
    const itens = DOIS_ITENS.itensDeConferencia ?? [];
    await tela.responder(
      cadastroAberto({
        situacao: SituacaoDoCadastroCodigo.CONCLUIDA,
        podeRegistrarParecer: true,
        parecerVigente: PARECER,
        itensDeConferencia: itens.map((item, indice) => ({ ...item, resposta: lidas[indice] })),
      }),
    );
    expect(valorDe(0)).toBe('ATENDIDO');
    expect(valorDe(1)).toBe('NAO_ATENDIDO');
  });

  it('a resposta lida do item vale sobre a do parecer vigente, inclusive no item sem resposta', async () => {
    const marcacoes = [
      { chave: 'legivel', texto: 'Legível', resposta: RespostaDaConferenciaCodigo.NAO_ATENDIDO },
      { chave: 'assinado', texto: 'Assinado', resposta: RespostaDaConferenciaCodigo.ATENDIDO },
    ];
    await tela.abrir(
      cadastroAberto({
        ...DOIS_ITENS,
        situacao: SituacaoDoCadastroCodigo.CONCLUIDA,
        parecerVigente: { ...PARECER, marcacoes },
      }),
    );

    expect(valorDe(0)).toBe('ATENDIDO');
    expect(marcada(1)).toBeNull();
  });

  it('com 200 itens, recusa o parecer e lista o que falta marcar', async () => {
    const itens = Array.from({ length: 200 }, (_, indice) => ({
      chave: `c${indice + 1}`,
      texto: `Item ${indice + 1}`,
      resposta: indice < 197 ? RespostaDaConferenciaCodigo.ATENDIDO : undefined,
    }));
    await tela.abrir(cadastroAberto({ itensDeConferencia: itens }));
    await tela.aceitarTudo();

    await tela.registrar();

    tela.http.expectNone(() => true);
    const falta = tela.um('[data-sem-marcacao]');
    expect(falta.textContent).toContain('faltam marcar: 3.');
    expect(Array.from(falta.querySelectorAll('li'), (li) => li.textContent?.trim())).toEqual([
      'Item 198',
      'Item 199',
      'Item 200',
    ]);
    for (const indice of [197, 198, 199]) await marcar(indice);
    expect(tela.todos('[data-sem-marcacao]')).toHaveLength(0);
    await tela.registrar();
    expect(tela.pedidoDoParecer().request.body.marcacoes).toHaveLength(200);
  });

  it('a lista com itens demais aparece no resumo da recusa', async () => {
    await tela.abrir(cadastroAberto(DOIS_ITENS));
    await tela.aceitarTudo();
    await marcar(1);
    await tela.registrar();

    await tela.recusar(tela.pedidoDoParecer(), 422, {
      errors: [
        {
          field: 'marcacoes',
          code: 'uniplus.selecao.conferencia_da_banca.lista_acima_do_limite',
          message: 'A lista de conferência desta banca tem itens demais. Avise a presidência.',
        },
      ],
    });

    const resumo = tela.um('[data-recusa-geral]');
    expect(resumo.textContent).toContain('itens demais');
    expect(document.activeElement).toBe(resumo);
    expect(tela.todos('[data-sem-marcacao]')).toHaveLength(0);
  });
});
