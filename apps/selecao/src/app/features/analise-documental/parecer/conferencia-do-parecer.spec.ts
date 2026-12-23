import type { CadastroAbertoDto } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { PARECER, ParecerNaTela, cadastroAberto } from './parecer.testing';

const CRIADO = { status: 201, statusText: 'Created' };
const OUTRA_ABA = 'uniplus.selecao.conferencia_da_banca.alterada_em_outra_aba';
const RASCUNHO = { versaoDasMarcacoes: 'm1', gravadoEm: '2027-02-05T11:00:00Z' };

const DOIS_ITENS: Partial<CadastroAbertoDto> = {
  itensDeConferencia: [
    { chave: 'legivel', texto: 'Arquivo legível', resposta: 'ATENDIDO' },
    { chave: 'assinado', texto: 'Arquivo assinado' },
  ],
  rascunhoDaConferencia: RASCUNHO,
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

  it('parte das respostas gravadas e envia a versão das marcações lida', async () => {
    await tela.abrir(cadastroAberto(DOIS_ITENS));
    expect(valorDe(0)).toBe('ATENDIDO');
    expect(marcada(1)).toBeNull();

    await tela.aceitarTudo();
    await marcar(1, 1);
    await tela.registrar();

    const pedido = tela.pedidoDoParecer();
    expect(pedido.request.body.versaoDasMarcacoes).toBe('m1');
    expect(pedido.request.body.marcacoes).toEqual([
      { chave: 'legivel', resposta: 'ATENDIDO' },
      { chave: 'assinado', resposta: 'NAO_ATENDIDO' },
    ]);
    pedido.flush({ situacao: 'CONCLUIDA' }, CRIADO);
    await tela.assentar();
    await tela.responder(cadastroAberto({ situacao: 'CONCLUIDA' }));
  });

  it('sem marcação gravada, não envia versão', async () => {
    await tela.abrir();
    await tela.aceitarTudo();
    await tela.registrar();

    const pedido = tela.pedidoDoParecer();
    expect('versaoDasMarcacoes' in pedido.request.body).toBe(false);
    pedido.flush({ situacao: 'CONCLUIDA' }, CRIADO);
    await tela.assentar();
    await tela.responder(cadastroAberto({ situacao: 'CONCLUIDA' }));
  });

  it('havendo gravação, ela vale sobre o parecer vigente, inclusive no item desmarcado', async () => {
    const marcacoes = [
      { chave: 'legivel', resposta: 'NAO_ATENDIDO' as const },
      { chave: 'assinado', resposta: 'ATENDIDO' as const },
    ];
    await tela.abrir(
      cadastroAberto({
        ...DOIS_ITENS,
        situacao: 'CONCLUIDA',
        parecerVigente: { ...PARECER, marcacoes },
      }),
    );

    expect(valorDe(0)).toBe('ATENDIDO');
    expect(marcada(1)).toBeNull();
    expect(tela.texto()).toContain('marcações gravadas depois dele');
  });

  it('alterada em outra aba: relê, mantém o digitado e envia a versão nova', async () => {
    await tela.abrir(cadastroAberto(DOIS_ITENS));
    await tela.naoAceitar('Comprovante de renda', 'Falta o verso.');
    await tela.decidir('Documento de identidade', 'Aceito');
    await marcar(1, 1);
    await tela.registrar();

    await tela.recusar(tela.pedidoDoParecer(), 409, { code: OUTRA_ABA });
    await tela.responder(
      cadastroAberto({
        itensDeConferencia: [
          { chave: 'legivel', texto: 'Arquivo legível', resposta: 'NAO_SE_APLICA' },
          { chave: 'assinado', texto: 'Arquivo assinado', resposta: 'ATENDIDO' },
        ],
        rascunhoDaConferencia: { ...RASCUNHO, versaoDasMarcacoes: 'm2' },
      }),
    );

    expect(tela.um('[data-recusa-geral]').textContent).toContain('mudaram em outra aba');
    expect(valorDe(0)).toBe('NAO_SE_APLICA');
    expect(valorDe(1)).toBe('NAO_ATENDIDO');
    expect(tela.documento('Comprovante de renda').querySelector('textarea')?.value).toBe(
      'Falta o verso.',
    );
    await tela.registrar();
    const segundo = tela.pedidoDoParecer();
    expect(segundo.request.body.versaoDasMarcacoes).toBe('m2');
    segundo.flush({ situacao: 'CONCLUIDA' }, CRIADO);
    await tela.assentar();
    await tela.responder(cadastroAberto({ situacao: 'CONCLUIDA' }));
  });

  it('com 200 itens, recusa o parecer e lista o que falta marcar', async () => {
    const itens = Array.from({ length: 200 }, (_, indice) => ({
      chave: `c${indice + 1}`,
      texto: `Item ${indice + 1}`,
      resposta: indice < 197 ? ('ATENDIDO' as const) : undefined,
    }));
    await tela.abrir(
      cadastroAberto({ itensDeConferencia: itens, rascunhoDaConferencia: RASCUNHO }),
    );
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
