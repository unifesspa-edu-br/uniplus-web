import type { TestRequest } from '@angular/common/http/testing';
import { ResultadoDoDocumentoCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  AGUARDANDO_VERIFICACAO,
  CONCLUIDO,
  DOCUMENTO_AGUARDANDO_VERIFICACAO,
  DOCUMENTO_CONCLUIDO,
  URL_DO_REEXAME,
  EM_VERIFICACAO,
  ReexameNaTela,
  arquivoReenviado,
  reenviado,
  reexameAberto,
} from './reexame.testing';

const RENDA = 'Comprovante de renda';
const ABRIR = 'Abrir Arquivo 1 de Comprovante de renda (abre em nova aba)';
const ENDERECO = 'https://armazenamento.invalid/q1';
const NAO_CONCLUIDO = 'O reexame não foi concluído';
const CONFIRA = 'Confira o que foi registrado.';
const SEM_ACESSO_REEXAME =
  'Você não tem mais acesso a este reexame. Volte aos cadastros da banca para continuar.';
const INDISPONIVEL_REEXAME =
  'Este reexame não está disponível para você. Volte aos cadastros da banca para continuar.';

function concluido(parcial = {}) {
  return reenviado({
    recusa: null,
    conclusao: {
      resultado: ResultadoDoDocumentoCodigo.ACEITO,
      itensDoEdital: [],
      dataDeEmissao: '2027-01-10',
    },
    ...parcial,
    situacaoDoReexame: DOCUMENTO_CONCLUIDO,
  });
}

function aguardando(parcial = {}) {
  return reenviado({
    recusa: null,
    arquivos: [arquivoReenviado({ situacao: EM_VERIFICACAO })],
    ...parcial,
    situacaoDoReexame: DOCUMENTO_AGUARDANDO_VERIFICACAO,
  });
}

describe('recusas da conclusão do reexame', () => {
  let tela: ReexameNaTela | undefined;

  afterEach(() => {
    try {
      tela?.desmontar();
    } finally {
      tela = undefined;
      vi.restoreAllMocks();
    }
  });

  async function abrir(reexame = reexameAberto()): Promise<ReexameNaTela> {
    tela = await new ReexameNaTela().abrirReexame(reexame);
    return tela;
  }

  async function enviarERecusar(
    t: ReexameNaTela,
    status: number,
    corpo: object,
    texto = 'Texto guardado.',
  ): Promise<TestRequest> {
    await t.naoAceitar(RENDA, texto);
    await t.clicar('Concluir reexame');
    const pedido = t.pedidoDaConclusao();
    await t.recusar(pedido, status, corpo);
    return pedido;
  }

  it.each([
    [
      403,
      {
        code: 'uniplus.auth.impedido_por_inscricao_no_processo',
        detail: 'API: inscrição impede atuar.',
      },
    ],
    [
      404,
      {
        code: 'uniplus.selecao.recurso.reexame_nao_encontrado',
        detail: 'API: reexame não encontrado.',
      },
    ],
  ])('perda de acesso no envio (%s) tira os dados com a mensagem da API', async (status, corpo) => {
    const t = await abrir();
    await enviarERecusar(t, status, corpo, 'Falta a folha.');

    const retirada = t.um('sel-cadastro-retirado');
    expect(retirada.textContent).toContain(NAO_CONCLUIDO);
    expect(retirada.textContent).toContain(corpo.detail);
    expect(document.activeElement).toBe(retirada);
    expect(t.todos('article, sel-documentos-por-situacao, textarea, input, select')).toHaveLength(
      0,
    );
    expect(t.texto()).not.toContain('Número da inscrição');
    expect(t.texto()).not.toContain('Leandro Teste');
    expect(t.texto()).not.toContain('2027000001');
    expect(t.um('sel-escritos-por-copiar').textContent).toContain('Falta a folha.');
  });

  it('403 só na ação com a consulta ainda abrindo mantém os dados e a recusa', async () => {
    const t = await abrir();
    await enviarERecusar(t, 403, {
      code: 'uniplus.auth.forbidden',
      detail: 'API: permissão negada para concluir.',
    });
    await t.relerCom(reexameAberto());

    expect(t.todos('sel-cadastro-retirado')).toHaveLength(0);
    expect(t.um('[data-recusa-geral]').textContent).toContain(
      'API: permissão negada para concluir.',
    );
    expect(t.documento(RENDA).querySelector<HTMLTextAreaElement>('textarea')?.value).toBe(
      'Texto guardado.',
    );
    expect(t.texto()).toContain('Leandro Teste');
    expect(t.botao('Concluir reexame').getAttribute('aria-disabled')).toBeNull();
  });

  it.each([
    [403, { code: 'uniplus.auth.forbidden' }, SEM_ACESSO_REEXAME],
    [404, { code: 'uniplus.selecao.recurso.reexame_nao_encontrado' }, INDISPONIVEL_REEXAME],
  ])('403 na ação e consulta %s retira com o texto do reexame', async (status, corpo, mensagem) => {
    const t = await abrir();
    await enviarERecusar(t, 403, { code: 'uniplus.auth.forbidden', detail: 'API: negado.' });
    await t.recusar(t.pedidoDoReexame(), status, corpo);

    const retirada = t.um('sel-cadastro-retirado');
    expect(retirada.textContent).toContain(NAO_CONCLUIDO);
    expect(retirada.textContent).toContain(mensagem);
    expect(t.todos('article, textarea, input, select')).toHaveLength(0);
    expect(t.texto()).not.toContain('Número da inscrição');
    expect(t.texto()).not.toContain('Leandro Teste');
    expect(t.um('sel-escritos-por-copiar').textContent).toContain('Texto guardado.');
  });

  it('409 de reexame já concluído lê de novo, mostra o registrado e guarda o texto', async () => {
    const t = await abrir();
    await enviarERecusar(t, 409, {
      code: 'uniplus.selecao.recurso.reexame_ja_concluido',
      detail: 'API: o reexame já foi concluído por outra pessoa.',
    });

    expect(t.um('[data-recusa-geral]').textContent).toContain(
      'API: o reexame já foi concluído por outra pessoa.',
    );
    expect(t.um('[data-recusa-geral]').textContent).toContain(CONFIRA);
    await t.relerCom(
      reexameAberto({
        situacao: CONCLUIDO,
        concluidoEm: '2027-01-12T15:00:00Z',
        itens: [concluido()],
      }),
    );

    expect(t.um('[data-recusa-geral]').textContent).toContain(
      'API: o reexame já foi concluído por outra pessoa.',
    );
    expect(t.um('[data-recusa-geral]').textContent).toContain(CONFIRA);
    expect(t.documento(RENDA).textContent).toContain('Aceito');
    expect(t.documento(RENDA).querySelectorAll('textarea, input, select')).toHaveLength(0);
    expect(t.um('sel-escritos-por-copiar').textContent).toContain('Texto guardado.');
  });

  it('409 de arquivo em verificação lê de novo, guarda o digitado e o devolve', async () => {
    const t = await abrir();
    await enviarERecusar(t, 409, {
      code: 'uniplus.selecao.recurso.arquivo_em_verificacao',
      detail: 'API: o arquivo voltou para verificação.',
    });
    await t.relerCom(reexameAberto({ situacao: AGUARDANDO_VERIFICACAO, itens: [aguardando()] }));

    expect(t.um('[data-recusa-geral]').textContent).toContain(
      'API: o arquivo voltou para verificação.',
    );
    expect(t.um('[data-recusa-geral]').textContent).not.toContain(CONFIRA);
    expect(t.documento(RENDA).querySelectorAll('textarea, input, select')).toHaveLength(0);
    expect(t.texto()).toContain('Aguardando a verificação de segurança');
    expect(t.um('sel-escritos-por-copiar').textContent).toContain('Texto guardado.');
    await t.clicar('Atualizar reexame');
    await t.relerCom(reexameAberto());

    expect(t.documento(RENDA).querySelector<HTMLTextAreaElement>('textarea')?.value).toBe(
      'Texto guardado.',
    );
    expect(t.um('[data-recusa-geral]').textContent).toContain(
      'API: o arquivo voltou para verificação.',
    );
  });

  it('outro 409 mostra a mensagem da API e relê sem perder o que está em tela', async () => {
    const t = await abrir();
    await t.aceitar(RENDA);
    await t.clicar('Concluir reexame');
    await t.recusar(t.pedidoDaConclusao(), 409, {
      code: 'uniplus.selecao.recurso.banca_encerrada',
      detail: 'API: o período da banca terminou.',
    });
    await t.relerCom(
      reexameAberto({ impedimentos: [{ codigo: 'c1', mensagem: 'Banca encerrada.' }] }),
    );

    expect(t.um('[data-recusa-geral]').textContent).toContain('API: o período da banca terminou.');
    expect(t.texto()).toContain('Banca encerrada.');
    expect(t.documento(RENDA).querySelectorAll('input, textarea, select').length).toBeGreaterThan(
      0,
    );
    expect(t.texto()).toContain('Leandro Teste');
    t.http.expectNone(URL_DO_REEXAME);
  });

  it('422 com várias causas põe cada uma no campo e as sem campo no resumo', async () => {
    const t = await abrir();
    await enviarERecusar(t, 422, {
      code: 'uniplus.selecao.parecer_da_banca.resultado_invalido',
      detail: 'A conclusão tem recusas.',
      errors: [
        { field: 'itens[0].motivoId', code: 'c.motivo', message: 'API: motivo não disponível.' },
        { field: 'itens[0].texto', code: 'c.texto', message: 'API: texto recusado.' },
        {
          field: 'itens',
          code: 'uniplus.selecao.parecer_da_banca.item_sem_decisao',
          message: 'API: falta decidir.',
          identificadores: [{ lista: 'itens', identificador: 'i1' }],
        },
        { field: 'outro', code: 'c.geral', message: 'API: recusa sem campo.' },
      ],
    });

    const cartao = t.documento(RENDA).textContent ?? '';
    expect(cartao).toContain('API: motivo não disponível.');
    expect(cartao).toContain('API: texto recusado.');
    expect(cartao).toContain('API: falta decidir.');
    const area = t.documento(RENDA).querySelector<HTMLTextAreaElement>('ui-textarea textarea');
    expect(area?.getAttribute('aria-invalid')).toBe('true');
    expect(t.motivoDo(area as HTMLTextAreaElement)).toContain('API: texto recusado.');
    expect(area?.value).toBe('Texto guardado.');
    const resumo = t.um('[data-recusa-geral]').textContent ?? '';
    expect(resumo).toContain('API: recusa sem campo.');
    expect(resumo).not.toContain('API: texto recusado.');
    expect(resumo).not.toContain('API: motivo não disponível.');
    expect(t.todos('sel-cadastro-retirado')).toHaveLength(0);
  });

  it('422 de documento fora da tela relê e mantém a recusa e o digitado', async () => {
    const t = await abrir();
    await enviarERecusar(t, 422, {
      code: 'uniplus.selecao.parecer_da_banca.resultado_invalido',
      errors: [
        { field: 'itens[0].texto', code: 'c.texto', message: 'API: texto recusado.' },
        {
          field: 'itens',
          code: 'uniplus.selecao.parecer_da_banca.item_sem_decisao',
          message: 'API: falta decidir documento novo.',
          identificadores: [{ lista: 'itens', identificador: 'i9' }],
        },
      ],
    });
    expect(t.um('[data-recusa-geral]').textContent).toContain('API: falta decidir documento novo.');
    await t.relerCom(
      reexameAberto({
        itens: [
          reenviado(),
          reenviado({ itemId: 'i9', exigencia: { id: 'x9', nome: 'Certidão' } }),
        ],
      }),
    );

    expect(t.um('[data-recusa-geral]').textContent).toContain('API: falta decidir documento novo.');
    expect(t.documento(RENDA).textContent).toContain('API: texto recusado.');
    expect(t.documento(RENDA).querySelector<HTMLTextAreaElement>('textarea')?.value).toBe(
      'Texto guardado.',
    );
    expect(t.documento('Certidão')).toBeTruthy();
    expect(t.todos('sel-cadastro-retirado')).toHaveLength(0);
  });

  it('perda de acesso no envio descarta a abertura de arquivo em andamento', async () => {
    const aba = { opener: window as Window | null, location: { href: '' }, close: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue(aba as unknown as Window);
    const t = await abrir();
    await t.clicar(ABRIR);
    const arquivo = t.http.expectOne(`${URL_DO_REEXAME}/arquivos/q1/acesso?forma=PARA_VER`);
    await enviarERecusar(t, 403, {
      code: 'uniplus.auth.impedido_por_inscricao_no_processo',
      detail: 'API: perdeu o acesso.',
    });
    if (!arquivo.cancelled) {
      arquivo.flush({ url: ENDERECO, expiraEm: '2027-02-03T14:35:00Z' });
      await t.assentar();
    }

    expect(aba.location.href).toBe('');
    expect(aba.close).toHaveBeenCalled();
    expect(t.um('sel-cadastro-retirado').textContent).toContain('API: perdeu o acesso.');
    expect(t.todos('article, textarea, input, select')).toHaveLength(0);
    expect(t.um('sel-escritos-por-copiar').textContent).toContain('Texto guardado.');
  });
});
