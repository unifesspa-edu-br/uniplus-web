import type { TestRequest } from '@angular/common/http/testing';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import {
  SituacaoDoCadastroCodigo,
  type CadastroAbertoDto,
  type RegrasDaChamadaDto,
  type ResumoDosCadastrosDaBancaDto,
} from '@uniplus/shared-data/selecao';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resumo } from '../analise-documental.testing';
import { ParecerNaTela, cadastroAberto } from '../parecer/parecer.testing';
import { URL_DO_CADASTRO } from './cadastro.testing';

const URL_DO_RESUMO = URL_DO_CADASTRO.replace('avaliacoes/a1', 'resumo-das-avaliacoes');
const NOME_DO_BOTAO =
  'Assumir o cadastro da inscrição 2027000001, Pessoa Candidata 1, Ampla concorrência, chamada 1';
const CONFIRMACAO =
  'Cadastro assumido: inscrição 2027000001, Pessoa Candidata 1, Ampla concorrência, chamada 1. Ele está com você.';
const SEM_ESCOLHA = 'Nesta banca quem avalia não escolhe os cadastros.';
const SEM_REDE = new ProgressEvent('error');

const COM_OUTRA_PESSOA = {
  codigo: 'uniplus.selecao.avaliacao.nao_atribuida_a_voce',
  mensagem: 'O cadastro está com outra pessoa ou voltou para a lista da banca.',
};

function disponivel(): CadastroAbertoDto {
  return cadastroAberto({
    atribuidaAMim: false,
    situacao: SituacaoDoCadastroCodigo.DISPONIVEL,
    podeRegistrarParecer: false,
    impedimentosDoParecer: [COM_OUTRA_PESSOA],
  });
}

function regras(
  chamada: Partial<RegrasDaChamadaDto> = {},
  podeConduzir = false,
): ResumoDosCadastrosDaBancaDto {
  // A análise já começada: antes disso, o motivo é o da data, e não o da forma da banca.
  return { ...resumo({ analiseComecaEm: '2026-01-11', ...chamada }), podeConduzir };
}

describe('assumir pela página do cadastro', () => {
  let tela: ParecerNaTela;

  beforeEach(() => (tela = new ParecerNaTela()));
  afterEach(() => {
    vi.restoreAllMocks();
    tela.desmontar();
  });

  async function responderAsRegras(corpo = regras()): Promise<void> {
    tela.http.expectOne(URL_DO_RESUMO).flush(corpo);
    await tela.assentar();
  }

  async function abrirDisponivel(corpo = regras()): Promise<void> {
    await tela.abrir(disponivel());
    await responderAsRegras(corpo);
  }

  const pedidoDeAssuncao = (): TestRequest => tela.http.expectOne(`${URL_DO_CADASTRO}/assuncao`);

  const titulo = (): HTMLElement =>
    tela.todos('h2').find((h2) => h2.textContent?.trim() === 'Parecer') as HTMLElement;

  const anuncios = (): string =>
    tela
      .todos('ui-regiao-de-aviso')
      .map((regiao) => regiao.textContent)
      .join(' ');

  async function acionar(nome = NOME_DO_BOTAO): Promise<TestRequest> {
    tela.botao(nome).focus();
    await tela.clicar(nome);
    return pedidoDeAssuncao();
  }

  async function aceitar(pedido: TestRequest, relido: CadastroAbertoDto): Promise<void> {
    pedido.flush({}, { status: 201, statusText: 'Created' });
    await tela.assentar();
    await tela.responder(relido, '"2"');
  }

  it('oferece «Assumir» com o nome do cadastro, ao lado do motivo do parecer', async () => {
    await abrirDisponivel();

    expect(tela.botao(NOME_DO_BOTAO).textContent?.trim()).toBe('Assumir');
    expect(tela.um('sel-motivos-sem-parecer').textContent).toContain(COM_OUTRA_PESSOA.mensagem);
  });

  it('depois de assumir, abre o formulário na mesma página, anuncia e leva o foco ao título', async () => {
    await abrirDisponivel();

    await aceitar(await acionar(), cadastroAberto());

    expect(tela.todos('sel-formulario-do-parecer')).toHaveLength(1);
    expect(tela.todos('sel-assumir-cadastro button')).toHaveLength(0);
    expect(anuncios()).toContain(CONFIRMACAO);
    expect(tela.texto()).not.toContain('O cadastro mudou');
    expect(document.activeElement).toBe(titulo());
  });

  it('assumido e sem documentos a decidir, mostra o motivo e leva o foco ao título', async () => {
    await abrirDisponivel();
    const semEnvio = {
      codigo: 'uniplus.selecao.avaliacao.sem_envio',
      mensagem: 'A pessoa candidata não enviou os documentos.',
    };

    await aceitar(
      await acionar(),
      cadastroAberto({ itens: [], podeRegistrarParecer: false, impedimentosDoParecer: [semEnvio] }),
    );

    expect(tela.um('sel-motivos-sem-parecer').textContent).toContain(semEnvio.mensagem);
    expect(tela.todos('button').map((botao) => botao.textContent?.trim())).not.toContain('Assumir');
    expect(document.activeElement).toBe(titulo());
  });

  it('assumido e sem conseguir reler, o foco fica no aviso e o formulário vem na repetição', async () => {
    await abrirDisponivel();

    (await acionar()).flush({}, { status: 201, statusText: 'Created' });
    await tela.assentar();
    await tela.recusar(tela.pedidoDoCadastro(), 500, {});
    expect(document.activeElement).not.toBe(document.body);
    expect(document.activeElement?.textContent).toContain(CONFIRMACAO);

    tela.botao('Tentar novamente').focus();
    await tela.clicar('Tentar novamente');
    await tela.responder(cadastroAberto(), '"2"');
    expect(tela.todos('sel-formulario-do-parecer')).toHaveLength(1);
    expect(document.activeElement).toBe(titulo());
  });

  it('quem já foi para outro controle não perde o foco quando a releitura falha', async () => {
    await abrirDisponivel();
    (await acionar()).flush({}, { status: 201, statusText: 'Created' });
    await tela.assentar();
    const voltar = tela.um<HTMLAnchorElement>('ui-page-header a');
    voltar.focus();

    await tela.recusar(tela.pedidoDoCadastro(), 500, {});

    expect(document.activeElement).toBe(voltar);
  });

  it('encerrado o acesso com o pedido no ar, a resposta não anuncia nem lê de novo', async () => {
    vi.spyOn(window, 'open').mockReturnValue({ location: {}, close: vi.fn() } as never);
    await abrirDisponivel();
    const pedido = await acionar();

    await tela.clicar('Abrir Arquivo 1 de Comprovante de renda (abre em nova aba)');
    const acesso = tela.http.expectOne((outro) => outro.url.endsWith('/acesso'));
    await tela.recusar(acesso, 404, { code: 'uniplus.selecao.avaliacao.nao_encontrada' });
    pedido.flush({}, { status: 201, statusText: 'Created' });
    await tela.assentar();

    expect(tela.todos('sel-cadastro-retirado')).toHaveLength(1);
    await tela.assentar();
    // Retirado o cadastro, a confirmação sairia sem o nome dele.
    expect(tela.texto()).not.toContain('Cadastro assumido');
  });

  it('sem resposta, repete o mesmo envio e o cadastro é assumido uma vez', async () => {
    await abrirDisponivel();
    const primeiro = await acionar();
    const chave = primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN);
    primeiro.error(SEM_REDE);
    await tela.assentar();
    expect(tela.texto()).toContain('O sistema não assume o mesmo cadastro duas vezes.');

    await tela.clicar('Repetir envio');
    const repetido = pedidoDeAssuncao();
    expect(chave).toBeTruthy();
    expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(chave);

    await aceitar(repetido, cadastroAberto());
    expect(anuncios()).toContain(CONFIRMACAO);
  });

  it('já assumido por outra pessoa: explica, relê a situação e a recusa continua na tela', async () => {
    await abrirDisponivel();

    const pedido = await acionar();
    await tela.recusar(pedido, 409, { code: 'uniplus.selecao.avaliacao.ja_atribuida' });
    await responderAsRegras();
    await tela.responder(
      cadastroAberto({ ...disponivel(), situacao: SituacaoDoCadastroCodigo.EM_ANALISE }),
      '"2"',
    );

    expect(tela.texto()).toContain('Este cadastro já está com uma pessoa avaliadora.');
    expect(tela.todos('button').map((botao) => botao.textContent?.trim())).not.toContain('Assumir');
    expect(document.activeElement).not.toBe(document.body);
  });

  it('enquanto o cadastro é relido, o botão indisponível não envia outro pedido', async () => {
    await abrirDisponivel();
    await tela.recusar(await acionar(), 422, { code: 'uniplus.selecao.avaliacao.limite_atingido' });

    expect(tela.botao(NOME_DO_BOTAO).getAttribute('aria-disabled')).toBe('true');
    await tela.clicar(NOME_DO_BOTAO);
    tela.http.expectNone(`${URL_DO_CADASTRO}/assuncao`);

    await responderAsRegras();
    await tela.responder(disponivel(), '"2"');
    expect(tela.botao(NOME_DO_BOTAO).getAttribute('aria-disabled')).toBeNull();
  });

  it('recusado, a recusa continua na tela mesmo que a releitura traga o formulário', async () => {
    await abrirDisponivel();

    await tela.recusar(await acionar(), 409, { code: 'uniplus.selecao.avaliacao.ja_atribuida' });
    await responderAsRegras();
    await tela.responder(cadastroAberto(), '"2"');

    expect(tela.todos('sel-formulario-do-parecer')).toHaveLength(1);
    expect(tela.texto()).toContain('Este cadastro já está com uma pessoa avaliadora.');
    expect(document.activeElement).not.toBe(document.body);
  });

  it('recusado e sem conseguir reler o cadastro, a recusa volta com a leitura', async () => {
    await abrirDisponivel();

    await tela.recusar(await acionar(), 409, { code: 'uniplus.selecao.avaliacao.ja_atribuida' });
    await responderAsRegras();
    await tela.recusar(tela.pedidoDoCadastro(), 500, {});
    await tela.clicar('Tentar novamente');
    await tela.responder(disponivel(), '"2"');
    await responderAsRegras();

    expect(tela.texto()).toContain('Este cadastro já está com uma pessoa avaliadora.');
  });

  it('sem reler as regras, quem conduz continua lendo que pode atribuir', async () => {
    await abrirDisponivel(regras({}, true));

    const code = 'uniplus.selecao.banca.nao_permite_assumir';
    await tela.recusar(await acionar(), 422, { code });
    await tela.recusar(tela.http.expectOne(URL_DO_RESUMO), 500, {});
    await tela.responder(disponivel(), '"2"');

    expect(tela.texto()).toContain('Você pode atribuir este cadastro na lista de cadastros');
    expect(tela.texto()).not.toContain('Peça a atribuição à presidência.');
  });

  it.each([
    [false, 'Peça a atribuição à presidência.'],
    [true, 'Você pode atribuir este cadastro na lista de cadastros da banca.'],
  ])(
    'na banca sem escolha, diz o que fazer a quem conduz (%s) e a quem avalia',
    async (conduz, providencia) => {
      await abrirDisponivel(regras({ permiteAssumir: false }, conduz));

      expect(tela.um('sel-assumir-cadastro').textContent).toContain(
        `${SEM_ESCOLHA} ${providencia}`,
      );
      expect(tela.todos('sel-assumir-cadastro button')).toHaveLength(0);
    },
  );

  it('a recusa da escolha diz o mesmo que o impedimento', async () => {
    await abrirDisponivel(regras({}, true));

    const pedido = await acionar();
    const code = 'uniplus.selecao.banca.nao_permite_assumir';
    await tela.recusar(pedido, 422, { code, detail: 'Banca sem escolha.' });
    await responderAsRegras(regras({ permiteAssumir: false }, true));
    await tela.responder(disponivel(), '"2"');

    expect(tela.texto()).toContain('Você pode atribuir este cadastro na lista de cadastros');
    expect(tela.texto()).not.toContain('Banca sem escolha.');
  });

  it('sem as regras da banca, avisa e deixa tentar de novo', async () => {
    await tela.abrir(disponivel());
    await tela.recusar(tela.http.expectOne(URL_DO_RESUMO), 500, {});
    expect(tela.texto()).toContain('Não foi possível saber se você pode assumir este cadastro');

    await tela.clicar('Tentar novamente');
    await responderAsRegras();

    expect(tela.botao(NOME_DO_BOTAO)).toBeTruthy();
  });

  it('com o botão na tela, não tem violação de estrutura nem de nomes', async () => {
    await abrirDisponivel();

    const resultado = await axe.run(tela.elemento, {
      rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
    });

    expect(resultado.violations).toEqual([]);
  });
});
