import { afterEach, describe, expect, it } from 'vitest';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';

import { CadastroNaTela, URL_DO_CADASTRO, cadastroAberto } from './cadastro.testing';

const URL_DO_CPF = `${URL_DO_CADASTRO}/cpf/revelacao`;
const CPF = '999.999.999-99';
const RESPOSTA = { dadoCodigo: 'CPF', valor: CPF };
const PENDENTE = 'Aguarde: a revelação deste dado está em andamento.';

describe('CPF da pessoa candidata no cadastro aberto', () => {
  let tela: CadastroNaTela;

  afterEach(() => tela.desmontar());

  async function abrir(podeRevelarCpf = true): Promise<void> {
    tela = await new CadastroNaTela().abrir(cadastroAberto({ podeRevelarCpf }));
  }

  const pedido = () => tela.http.expectOne(URL_DO_CPF);
  const anuncio = () => tela.um('sel-cpf-pela-banca ui-regiao-de-aviso').textContent;

  async function mostrar(): Promise<void> {
    await tela.clicar('Mostrar CPF');
    pedido().flush(RESPOSTA);
    await tela.assentar();
  }

  it('só oferece o botão quando a API diz que a pessoa pode ver', async () => {
    await abrir(false);

    expect(tela.todos('sel-cpf-pela-banca')).toEqual([]);
  });

  it('não pede o número antes do clique', async () => {
    await abrir();

    tela.http.expectNone(URL_DO_CPF);
    expect(tela.texto()).not.toContain(CPF);
  });

  it('pede por POST sem corpo nem chave de idempotência, mostra e anuncia o número', async () => {
    await abrir();
    await tela.clicar('Mostrar CPF');

    const enviado = pedido();
    expect(enviado.request.method).toBe('POST');
    expect(enviado.request.body).toBeNull();
    expect(enviado.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBeNull();
    enviado.flush(RESPOSTA);
    await tela.assentar();

    expect(tela.um('sel-cpf-pela-banca ui-valor-em-consulta').textContent).toContain(CPF);
    expect(anuncio()).toBe(`CPF: ${CPF}`);
  });

  it('ocultar tira o número, e mostrar de novo é um novo pedido', async () => {
    await abrir();
    await mostrar();

    await tela.clicar('Ocultar CPF');
    expect(tela.texto()).not.toContain(CPF);
    expect(anuncio()).toBe('CPF oculto');

    await mostrar();
    expect(tela.texto()).toContain(CPF);
  });

  it('um segundo clique durante o pedido não pede de novo', async () => {
    await abrir();
    await tela.clicar('Mostrar CPF');

    await tela.clicar('Mostrar CPF');

    expect(tela.botao('Mostrar CPF').getAttribute('aria-disabled')).toBe('true');
    expect(anuncio()).toBe(PENDENTE);
    pedido().flush(RESPOSTA);
    await tela.assentar();
  });

  it('no 404 do campo não diz o que faltou e não mostra número', async () => {
    await abrir();
    await tela.clicar('Mostrar CPF');

    await tela.recusar(pedido(), 404, { code: 'uniplus.selecao.inscricao.campo_nao_encontrado' });

    expect(tela.um('sel-cpf-pela-banca ui-alert').textContent).toContain('Dado não disponível.');
    expect(tela.texto()).not.toContain(CPF);
  });

  it('o 404 do cadastro tira o cadastro da tela', async () => {
    await abrir();
    await tela.clicar('Mostrar CPF');

    await tela.recusar(pedido(), 404, { code: 'uniplus.selecao.avaliacao.nao_encontrada' });

    expect(tela.todos('sel-cpf-pela-banca')).toEqual([]);
    expect(tela.todos('sel-cadastro-retirado')).toHaveLength(1);
  });

  it('mostra a recusa que vier da API', async () => {
    await abrir();
    await tela.clicar('Mostrar CPF');

    await tela.recusar(pedido(), 503, { title: 'Registro indisponível' });

    expect(tela.um('sel-cpf-pela-banca ui-alert').textContent).toContain('Registro indisponível');
  });

  it('no 409 do prazo de envio em andamento, mostra a mensagem da API e mantém o cadastro', async () => {
    await abrir();
    await tela.clicar('Mostrar CPF');

    await tela.recusar(pedido(), 409, {
      code: 'uniplus.selecao.avaliacao.envio_em_andamento',
      title: 'O período de envio ainda não terminou',
    });

    expect(tela.um('sel-cpf-pela-banca ui-alert').textContent).toContain(
      'O período de envio ainda não terminou',
    );
    tela.botao('Mostrar CPF');
  });

  it('o 403 com o cadastro ainda legível mantém a tela e diz que falta a permissão', async () => {
    await abrir();
    await tela.clicar('Mostrar CPF');
    await tela.recusar(pedido(), 403, {});

    await tela.responder(cadastroAberto({ podeRevelarCpf: true }));

    expect(tela.um('sel-cpf-pela-banca ui-alert').textContent).toContain(
      'Você não tem permissão para esta ação.',
    );
    expect(tela.todos('sel-cadastro-retirado')).toHaveLength(0);
  });

  it('o 403 seguido de leitura recusada tira o cadastro da tela', async () => {
    await abrir();
    await tela.clicar('Mostrar CPF');
    await tela.recusar(pedido(), 403, {});

    await tela.recusar(tela.pedidoDoCadastro(), 403, {});

    expect(tela.todos('sel-cpf-pela-banca')).toEqual([]);
    expect(tela.todos('sel-cadastro-retirado')).toHaveLength(1);
  });

  it('o número não passa para o cadastro aberto em seguida', async () => {
    await abrir();
    await tela.clicar('Mostrar CPF');
    const atrasado = pedido();

    tela.fixture.componentRef.setInput('avaliacaoId', 'a2');
    await tela.assentar();
    tela.http
      .expectOne(URL_DO_CADASTRO.replace(/a1$/, 'a2'))
      .flush(cadastroAberto({ avaliacaoId: 'a2', podeRevelarCpf: true }), {
        headers: { ETag: '"1"' },
      });
    await tela.assentar();
    if (!atrasado.cancelled) atrasado.flush(RESPOSTA);
    await tela.assentar();

    expect(tela.texto()).not.toContain(CPF);
    tela.botao('Mostrar CPF');
  });

  it('a recusa que chega depois de trocar de cadastro não tira o outro da tela', async () => {
    await abrir();
    await tela.clicar('Mostrar CPF');
    const atrasado = pedido();

    tela.fixture.componentRef.setInput('avaliacaoId', 'a2');
    await tela.assentar();
    tela.http
      .expectOne(URL_DO_CADASTRO.replace(/a1$/, 'a2'))
      .flush(cadastroAberto({ avaliacaoId: 'a2', podeRevelarCpf: true }), {
        headers: { ETag: '"1"' },
      });
    await tela.assentar();
    if (!atrasado.cancelled) await tela.recusar(atrasado, 403, {});
    await tela.assentar();

    expect(tela.todos('sel-cadastro-retirado')).toHaveLength(0);
    tela.botao('Mostrar CPF');
  });
});
