import { PERMISSAO, UserContextService } from '@uniplus/shared-auth/bootstrap';
import { TestBed } from '@angular/core/testing';
import type { WritableSignal } from '@angular/core';
import { Router } from '@angular/router';
import {
  CausaDaDecisaoPorAplicarCodigo as Causa,
  ResultadoDoReenvioDaDecisaoCodigo as Resultado,
  type DecisaoDeRecursoPorAplicar,
} from '@uniplus/shared-data/selecao';
import { TEXTO_PADRAO_DA_RESPOSTA_INCERTA } from '@uniplus/shared-ui/components';
import { instanteLegivel } from '@uniplus/shared-utils';
import { abrirClassificacao, calculosDe, ITEM_PRELIMINAR } from '../classificacao.testing';

const TELA = `/processo-seletivo/p1/classificacao/${ITEM_PRELIMINAR}`;
const ROTA = `${calculosDe(ITEM_PRELIMINAR)}/decisoes-de-recurso-por-aplicar`;
const PERMISSOES = [PERMISSAO.selecao.classificacaoCalcular];
const problema = (status: number, title: string) => ({
  type: 'https://exemplo.test/erro',
  title,
  status,
  code: 'erro',
  traceId: '123',
});
const NAO_CONFIRMADA = {
  codigo: Causa.APLICACAO_NAO_CONFIRMADA,
  rotulo: 'A aplicação automática não foi confirmada. Reenvie.',
};
const CONFLITO = {
  codigo: Causa.CONFLITO_DO_INEP,
  rotulo: 'Há conflito no retorno do INEP. Resolva o conflito e reenvie.',
};
const FALHA_TECNICA = {
  codigo: Causa.FALHA_TECNICA,
  rotulo: 'A aplicação precisa de verificação técnica. Procure o suporte.',
};
const decisao = (id: string, causa: DecisaoDeRecursoPorAplicar['causa'] = NAO_CONFIRMADA) => ({
  decisaoId: id,
  julgamentoId: 'j1',
  decididaEm: '2027-01-22T13:05:00Z',
  situacao: { codigo: 'PRECISA_DE_ACAO', rotulo: 'Precisa de ação' },
  causa,
});

/** Os quatro resultados, com o que a consulta traz depois de cada um. */
const RESULTADOS = [
  { codigo: Resultado.APLICADA, rotulo: 'Decisão aplicada', causa: null, relida: [] },
  { codigo: Resultado.JA_APLICADA, rotulo: 'Decisão já estava aplicada', causa: null, relida: [] },
  {
    codigo: Resultado.IMPEDIDA,
    rotulo: 'Decisão não aplicada: há impedimento',
    causa: CONFLITO,
    relida: [decisao('d1', CONFLITO)],
  },
  {
    codigo: Resultado.FALHOU,
    rotulo: 'Decisão não aplicada por problema técnico',
    causa: FALHA_TECNICA,
    relida: [decisao('d1', FALHA_TECNICA)],
  },
];

function nomeDoReenvio(tela: Awaited<ReturnType<typeof abrirClassificacao>>): string {
  const nome = tela
    .raiz()
    .querySelector('button[aria-label^="Reenviar decisão de "]')
    ?.getAttribute('aria-label');
  if (!nome) throw new Error('Botão de reenvio não encontrado.');
  return nome;
}

function linhaDa(raiz: HTMLElement, id: string): HTMLTableRowElement {
  const linha = raiz.querySelector<HTMLTableRowElement>(`tr[data-decisao="${id}"]`);
  if (!linha) throw new Error(`Sem a linha da decisão ${id}.`);
  return linha;
}

describe('reenvio de decisão', () => {
  it.each([
    ['decisao-12345678', '12345678'],
    ['decisao-87654321', '87654321'],
  ])('identifica a decisão %s na linha e no aviso', async (id, codigo) => {
    const tela = await abrirClassificacao(TELA, PERMISSOES);
    await tela.responder(ROTA, [decisao('decisao-12345678'), decisao('decisao-87654321')]);
    const linha = linhaDa(tela.raiz(), id);
    expect(linha.textContent).toContain(codigo);
    expect(linha.querySelector('button')?.getAttribute('aria-label')).toContain(codigo);
    expect(linha.querySelector('button')?.getAttribute('aria-label')).toContain('22/01/2027');
    linha.querySelector('button')?.click();
    await tela.responder(`${ROTA}/${id}/reenvios`, {
      resultado: { codigo: 'IMPEDIDA', rotulo: 'Impedida' },
      causa: null,
    });
    expect(tela.raiz().querySelector('#aviso-do-reenvio')?.textContent).toContain(codigo);
    expect(tela.raiz().querySelector('#aviso-do-reenvio')?.textContent).toContain('22/01/2027');
  });

  it.each([
    ['decisao-12345678', '12345678'],
    ['decisao-87654321', '87654321'],
  ])('identifica a decisão %s na recusa', async (id, codigo) => {
    const tela = await abrirClassificacao(TELA, PERMISSOES);
    await tela.responder(ROTA, [decisao('decisao-12345678'), decisao('decisao-87654321')]);
    tela.raiz().querySelector<HTMLButtonElement>(`tr[data-decisao="${id}"] button`)?.click();
    await tela.responder(`${ROTA}/${id}/reenvios`, problema(403, 'Acesso recusado'), 403);
    expect(tela.raiz().querySelector('#recusa-do-reenvio')?.textContent).toContain(codigo);
    expect(tela.raiz().querySelector('#recusa-do-reenvio')?.textContent).toContain('22/01/2027');
  });

  it.each(RESULTADOS)(
    'no resultado $codigo, diz a mensagem dele e mostra a lista relida',
    async ({ codigo, rotulo, causa, relida }) => {
      const tela = await abrirClassificacao(TELA, PERMISSOES);
      await tela.responder(ROTA, [decisao('d1')]);
      await tela.clicar(nomeDoReenvio(tela));
      await tela.responder(`${ROTA}/d1/reenvios`, { resultado: { codigo, rotulo }, causa });
      await tela.responder(ROTA, relida);

      const quando = instanteLegivel('2027-01-22T13:05:00Z');
      const partes = [`Decisão de ${quando}, código d1.`, `${rotulo}.`, causa?.rotulo];
      expect(tela.raiz().querySelector('#aviso-do-reenvio')?.textContent?.trim()).toBe(
        partes.filter(Boolean).join(' '),
      );
      const causas = tela.raiz().querySelectorAll('sel-lista-de-decisoes td[data-label="Causa"]');
      expect([...causas].map((celula) => celula.textContent?.trim())).toEqual(
        relida.map((item) => item.causa?.rotulo),
      );
      expect(tela.texto().includes('Não há decisão de recurso por aplicar.')).toBe(
        relida.length === 0,
      );
    },
  );

  it('não pede nota nem outro dado, e o endereço não muda', async () => {
    const tela = await abrirClassificacao(TELA, PERMISSOES);
    await tela.responder(ROTA, [decisao('d1')]);
    await tela.clicar(nomeDoReenvio(tela));

    const [pedido] = tela.pedidos(`${ROTA}/d1/reenvios`);
    expect(pedido.request.body).toBeNull();
    const campos = 'sel-lista-de-decisoes :is(input, textarea, select)';
    expect(tela.raiz().querySelectorAll(campos)).toHaveLength(0);
    expect(TestBed.inject(Router).url).toBe(TELA);
  });

  it('sair da tela durante o envio abandona a resposta, sem reler a lista', async () => {
    const tela = await abrirClassificacao(TELA, PERMISSOES);
    await tela.responder(ROTA, [decisao('d1')]);
    await tela.clicar(nomeDoReenvio(tela));
    const [pedido] = tela.pedidos(`${ROTA}/d1/reenvios`);

    await tela.ir('/processo-seletivo/p1/classificacao');
    const avisos = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    pedido.flush({ resultado: { codigo: 'APLICADA', rotulo: 'Decisão aplicada' }, causa: null });
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();

    expect(tela.pedidos(ROTA)).toHaveLength(0);
    // O Angular avisa quando um componente já fechado emite para quem o continha.
    expect(avisos.mock.calls.flat().join(' ')).not.toContain('NG0953');
    avisos.mockRestore();
  });

  it('impede outro clique durante o envio e conserva a chave após resposta incerta', async () => {
    const tela = await abrirClassificacao(TELA, PERMISSOES);
    await tela.responder(ROTA, [decisao('d1')]);
    await tela.clicar(nomeDoReenvio(tela));
    const botao = tela.botao(nomeDoReenvio(tela));
    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    await tela.clicar(nomeDoReenvio(tela));
    const pedidos = tela.pedidos(`${ROTA}/d1/reenvios`);
    expect(pedidos).toHaveLength(1);
    const [pedido] = pedidos;
    const chave = pedido.request.headers.get('Idempotency-Key');
    pedido.flush(problema(500, 'Falha'), {
      status: 500,
      statusText: 'Falha',
      headers: { 'Content-Type': 'application/problem+json' },
    });
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
    await tela.responder(ROTA, [decisao('d1')]);
    expect(tela.texto()).toContain(TEXTO_PADRAO_DA_RESPOSTA_INCERTA);
    await tela.clicar(nomeDoReenvio(tela));
    expect(tela.pedidos(`${ROTA}/d1/reenvios`)[0].request.headers.get('Idempotency-Key')).toBe(
      chave,
    );
  });

  it('mostra a mensagem da recusa da API no alto da seção', async () => {
    const tela = await abrirClassificacao(TELA, PERMISSOES);
    await tela.responder(ROTA, [decisao('d1')]);
    await tela.clicar(nomeDoReenvio(tela));
    const detail = 'A configuração do processo mudou. Repita a operação.';
    const code = 'uniplus.selecao.ato_da_banca.configuracao_mudou';
    const recusa = { ...problema(409, 'Configuração mudou'), detail, code };
    await tela.responder(`${ROTA}/d1/reenvios`, recusa, 409);
    expect(tela.raiz().querySelector('#recusa-do-reenvio')?.textContent).toContain(detail);
    expect(tela.raiz().querySelector('#recusa-do-reenvio')?.textContent).toContain('22/01/2027');
    expect(tela.raiz().querySelector('#recusa-do-reenvio')?.textContent).toContain('10:05');
    expect(tela.pedidos(ROTA)).toHaveLength(1);
  });

  it('leva o foco ao título quando a decisão focada deixa a lista', async () => {
    const tela = await abrirClassificacao(TELA, PERMISSOES);
    await tela.responder(ROTA, [decisao('d1')]);
    tela.botao(nomeDoReenvio(tela))?.focus();
    await tela.clicar(nomeDoReenvio(tela));
    await tela.responder(`${ROTA}/d1/reenvios`, {
      resultado: { codigo: 'APLICADA', rotulo: 'Decisão aplicada' },
      causa: null,
    });
    await tela.responder(ROTA, []);
    expect(document.activeElement?.id).toBe('decisoes-por-aplicar');
  });

  it('conserva a chave incerta de uma decisão ao reenviar outra', async () => {
    const tela = await abrirClassificacao(TELA, PERMISSOES);
    await tela.responder(ROTA, [decisao('d1'), decisao('d2')]);
    await tela.clicar(nomeDoReenvio(tela));
    const outro = tela
      .raiz()
      .querySelectorAll<HTMLButtonElement>('sel-lista-de-decisoes tbody button')[1];
    expect(outro.getAttribute('aria-disabled')).toBe('true');
    expect(
      document.getElementById(outro.getAttribute('aria-describedby') ?? '')?.textContent,
    ).toContain('Reenviando');
    outro.click();
    expect(tela.pedidos(`${ROTA}/d2/reenvios`)).toHaveLength(0);
    const [primeiro] = tela.pedidos(`${ROTA}/d1/reenvios`);
    const chave = primeiro.request.headers.get('Idempotency-Key');
    primeiro.flush(problema(500, 'Falha'), {
      status: 500,
      statusText: 'Falha',
      headers: { 'Content-Type': 'application/problem+json' },
    });
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
    await tela.responder(ROTA, [decisao('d1'), decisao('d2')]);
    const botoes = tela
      .raiz()
      .querySelectorAll<HTMLButtonElement>('sel-lista-de-decisoes tbody button');
    botoes[1].click();
    await tela.responder(`${ROTA}/d2/reenvios`, {
      resultado: { codigo: 'IMPEDIDA', rotulo: 'Impedida' },
      causa: null,
    });
    await tela.responder(ROTA, [decisao('d1'), decisao('d2')]);
    await tela.clicar(nomeDoReenvio(tela));
    expect(tela.pedidos(`${ROTA}/d1/reenvios`)[0].request.headers.get('Idempotency-Key')).toBe(
      chave,
    );
  });

  it('devolve o foco ao botão quando a decisão permanece após a releitura', async () => {
    const tela = await abrirClassificacao(TELA, PERMISSOES);
    await tela.responder(ROTA, [decisao('d1')]);
    tela.botao(nomeDoReenvio(tela))?.focus();
    await tela.clicar(nomeDoReenvio(tela));
    await tela.responder(`${ROTA}/d1/reenvios`, {
      resultado: { codigo: 'IMPEDIDA', rotulo: 'Impedida' },
      causa: null,
    });
    (document.activeElement as HTMLElement).blur();
    await tela.responder(ROTA, [decisao('d1')]);
    expect(document.activeElement).toBe(tela.botao(nomeDoReenvio(tela)));
  });

  it('não toma o foco levado a outro lugar durante a releitura', async () => {
    const tela = await abrirClassificacao(TELA, PERMISSOES);
    await tela.responder(ROTA, [decisao('d1')]);
    tela.botao(nomeDoReenvio(tela))?.focus();
    await tela.clicar(nomeDoReenvio(tela));
    await tela.responder(`${ROTA}/d1/reenvios`, {
      resultado: { codigo: 'IMPEDIDA', rotulo: 'Impedida' },
      causa: null,
    });
    const titulo = document.getElementById('decisoes-por-aplicar');
    titulo?.focus();
    await tela.responder(ROTA, [decisao('d1')]);
    expect(document.activeElement).toBe(titulo);
  });

  it('usa outra chave após uma resposta conhecida', async () => {
    const tela = await abrirClassificacao(TELA, PERMISSOES);
    await tela.responder(ROTA, [decisao('d1')]);
    await tela.clicar(nomeDoReenvio(tela));
    const [primeiro] = tela.pedidos(`${ROTA}/d1/reenvios`);
    const chave = primeiro.request.headers.get('Idempotency-Key');
    primeiro.flush({ resultado: { codigo: 'IMPEDIDA', rotulo: 'Impedida' }, causa: null });
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
    await tela.responder(ROTA, [decisao('d1')]);
    await tela.clicar(nomeDoReenvio(tela));
    expect(tela.pedidos(`${ROTA}/d1/reenvios`)[0].request.headers.get('Idempotency-Key')).not.toBe(
      chave,
    );
  });

  it('descarta o envio ao trocar de conta', async () => {
    const tela = await abrirClassificacao(TELA, PERMISSOES);
    await tela.responder(ROTA, [decisao('d1')]);
    await tela.clicar(nomeDoReenvio(tela));
    const [primeiro] = tela.pedidos(`${ROTA}/d1/reenvios`);
    const chave = primeiro.request.headers.get('Idempotency-Key');
    const usuario = TestBed.inject(UserContextService) as unknown as {
      user: WritableSignal<{ id: string }>;
    };
    usuario.user.set({ id: 'outra-conta' });
    TestBed.tick();
    primeiro.flush({
      resultado: { codigo: 'APLICADA', rotulo: 'Resultado anterior' },
      causa: null,
    });
    await new Promise((resolve) => setTimeout(resolve));
    await tela.responder(ROTA, [decisao('d1')]);
    expect(tela.texto()).not.toContain('Resultado anterior');
    await tela.clicar(nomeDoReenvio(tela));
    expect(tela.pedidos(`${ROTA}/d1/reenvios`)[0].request.headers.get('Idempotency-Key')).not.toBe(
      chave,
    );
  });
});
