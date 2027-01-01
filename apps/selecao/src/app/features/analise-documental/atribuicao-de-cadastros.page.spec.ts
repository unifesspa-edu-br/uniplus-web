import type { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SEM_CAPACIDADES } from '../../acesso/capacidades-na-banca';
import { capacidadesDoTeste } from '../../acesso/capacidades-na-banca.testing';
import {
  BANCA,
  abrirCom,
  assentar,
  botoes,
  cadastro,
  clicar,
  montar,
  motivoDo,
  pedidoDaLista,
  pedidoDoResumo,
  recusar,
  responder,
  responderReexamesVazios,
  texto,
  type Fixture,
  type Montagem,
} from './analise-documental.testing';
import {
  PESSOAS,
  abrirDialogo,
  aceitar,
  botaoDeConfirmar,
  cadastros,
  campoDaJustificativa,
  campoDaPessoa,
  confirmar,
  dialogo,
  marcadas,
  marcar,
  pedidoDaAtribuicao,
  pedidoDasPessoas,
  preencher,
  resumoDeQuemConduz,
  textoDoDialogo,
} from './atribuicao.testing';

const PREFIXO = 'uniplus.selecao.avaliacao';

describe('AnaliseDocumentalPage — atribuir e redistribuir', () => {
  let montagem: Montagem;
  let http: HttpTestingController;

  beforeEach(() => {
    montagem = montar();
    http = montagem.http;
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
    document.body.replaceChildren();
  });

  async function prontoParaEnviar(regras = resumoDeQuemConduz()): Promise<Fixture> {
    const fixture = await abrirCom(http, cadastros(3), regras);
    await marcar(fixture, 0, 2);
    await abrirDialogo(fixture, http);
    await preencher(fixture, 'd1', '  Redistribuição por afastamento.  ');
    return fixture;
  }

  const chaveDe = (pedido: TestRequest): string | null =>
    pedido.request.context.get(IDEMPOTENCY_KEY_TOKEN);

  async function enviarERecusar(fixture: Fixture, status: number, corpo: object): Promise<void> {
    await confirmar(fixture);
    recusar(pedidoDaAtribuicao(http), status, corpo);
    await assentar(fixture);
  }

  it('envia os marcados, a pessoa e a justificativa, mesmo com o prazo de envio aberto', async () => {
    const fixture = await prontoParaEnviar(resumoDeQuemConduz({ permiteAssumir: false }));

    await confirmar(fixture);

    const pedido = pedidoDaAtribuicao(http);
    expect(pedido.request.body).toEqual({
      avaliacaoIds: ['a1', 'a3'],
      designacaoId: 'd1',
      justificativa: 'Redistribuição por afastamento.',
    });
    expect(chaveDe(pedido)).toBeTruthy();
    await aceitar(fixture, http, pedido, cadastros(3));
  });

  it('gravado: anuncia, relê a lista e o resumo, desmarca e põe o foco no aviso', async () => {
    const fixture = await prontoParaEnviar();
    await confirmar(fixture);

    await aceitar(fixture, http, pedidoDaAtribuicao(http), cadastros(3));

    const anuncio = fixture.nativeElement.querySelector('ui-regiao-de-aviso');
    expect(anuncio.textContent).toContain('2 cadastros atribuídos a Pessoa Exemplo.');
    expect(document.activeElement?.textContent).toContain('2 cadastros atribuídos');
    expect(dialogo(fixture)?.open).toBe(false);
    expect(marcadas(fixture)).toEqual([]);
  });

  it('entre pessoas de mesmo nome, o aviso diz qual recebeu os cadastros', async () => {
    const fixture = await abrirCom(http, cadastros(3), resumoDeQuemConduz());
    await marcar(fixture, 0);
    await abrirDialogo(fixture, http, [
      { designacaoId: 'd1', nome: 'Pessoa Exemplo', emAnalise: 0 },
      { designacaoId: 'd2', nome: 'Pessoa Exemplo', emAnalise: 0 },
    ]);
    await preencher(fixture, 'd2', 'Redistribuição por afastamento.');
    await confirmar(fixture);

    await aceitar(fixture, http, pedidoDaAtribuicao(http), cadastros(3));

    expect(texto(fixture)).toContain('1 cadastro atribuído a Pessoa Exemplo (2 de 2).');
  });

  it('o duplo clique envia um pedido só', async () => {
    const fixture = await prontoParaEnviar();
    botaoDeConfirmar(fixture).click();
    botaoDeConfirmar(fixture).click();
    await assentar(fixture);

    expect(botaoDeConfirmar(fixture).getAttribute('aria-busy')).toBe('true');
    await aceitar(fixture, http, pedidoDaAtribuicao(http), []);
  });

  it('sem resposta, repete o mesmo pedido com a mesma chave, mesmo depois de fechar', async () => {
    const fixture = await prontoParaEnviar();
    await confirmar(fixture);
    const primeiro = pedidoDaAtribuicao(http);
    primeiro.error(new ProgressEvent('error'));
    await assentar(fixture);
    expect(textoDoDialogo(fixture)).toContain('Este é o envio anterior, sem confirmação');
    await clicar(fixture, 'Cancelar');

    await clicar(fixture, 'Repetir a atribuição');
    expect(textoDoDialogo(fixture)).toContain('Redistribuição por afastamento.');
    await clicar(fixture, 'Repetir envio');

    const repetido = pedidoDaAtribuicao(http);
    expect(chaveDe(repetido)).toBe(chaveDe(primeiro));
    expect(repetido.request.body).toEqual(primeiro.request.body);
    await aceitar(fixture, http, repetido, cadastros(3));
    expect(botoes(fixture, 'Repetir a atribuição')).toHaveLength(0);
  });

  const RECUSAS = [
    { code: `${PREFIXO}.repetida`, message: 'Cadastro repetido.', field: 'avaliacaoIds[0]' },
    { code: `${PREFIXO}.nao_encontrada`, message: 'Não encontrado.', field: 'avaliacaoIds[1]' },
    { code: `${PREFIXO}.destino_indisponivel`, message: 'Escolha outra.', field: 'designacaoId' },
    { code: `${PREFIXO}.justificativa_invalida`, message: 'Justifique.', field: 'justificativa' },
    { code: `${PREFIXO}.limite_atingido`, message: 'Passa do limite.' },
  ];

  it('mostra todas as recusas, cita o cadastro pela linha e conserva o preenchimento', async () => {
    const fixture = await prontoParaEnviar();

    await enviarERecusar(fixture, 422, { code: RECUSAS[0].code, errors: RECUSAS });
    await responder(fixture, http, cadastros(3), resumoDeQuemConduz());

    const escrito = textoDoDialogo(fixture);
    expect(escrito).toContain(
      'Inscrição 2027000001, Pessoa Candidata 1: Ampla concorrência, chamada 1. Cadastro repetido.',
    );
    // O cadastro que a banca não encontra não é citado pelo nome.
    expect(escrito).toContain('Este cadastro não está disponível para você.');
    expect(escrito).not.toContain('Não encontrado.');
    expect(escrito).not.toContain('chamada 1. Este cadastro');
    expect(escrito).toContain('Passa do limite.');
    expect(campoDaPessoa(fixture).value).toBe('d1');
    expect(campoDaPessoa(fixture).getAttribute('aria-invalid')).toBe('true');
    expect(campoDaJustificativa(fixture).value).toBe('  Redistribuição por afastamento.  ');
    expect(campoDaJustificativa(fixture).getAttribute('aria-invalid')).toBe('true');
    expect(dialogo(fixture)?.contains(document.activeElement)).toBe(true);
  });

  it('no 409, relê a lista e cita a pessoa do cadastro recusado', async () => {
    const fixture = await prontoParaEnviar();
    const mudou = {
      code: `${PREFIXO}.atribuicao_mudou`,
      message: 'Mudou. Atualize a lista e repita.',
      field: 'avaliacaoIds[1]',
    };

    await enviarERecusar(fixture, 409, { code: mudou.code, errors: [mudou] });
    expect(textoDoDialogo(fixture)).not.toContain('A lista de cadastros foi atualizada.');
    expect(motivoDo(botaoDeConfirmar(fixture))).toContain('Aguarde a lista terminar de carregar.');
    await confirmar(fixture);
    http.expectNone((req) => req.method === 'POST');
    await responder(fixture, http, [cadastro({ avaliacaoId: 'a3' })], resumoDeQuemConduz());

    const escrito = textoDoDialogo(fixture);
    expect(escrito).toContain(
      'Inscrição 2027000003, Pessoa Candidata 3: Ampla concorrência, chamada 1. A atribuição deste cadastro mudou durante a operação.',
    );
    expect(escrito).toContain('A lista de cadastros foi atualizada.');
    expect(escrito).toContain('Cadastros marcados: 1');
  });

  it('se a releitura tira todos os marcados, não envia de novo e explica', async () => {
    const fixture = await prontoParaEnviar();
    await enviarERecusar(fixture, 404, { code: `${PREFIXO}.nao_encontrada` });
    await responder(fixture, http, [], resumoDeQuemConduz());

    expect(botaoDeConfirmar(fixture).getAttribute('aria-disabled')).toBe('true');
    expect(textoDoDialogo(fixture)).toContain('Nenhum dos cadastros marcados continua na lista.');
    await confirmar(fixture);
    http.expectNone((req) => req.method === 'POST');
  });

  it('a recusa de uma repetição devolve o formulário com o que tinha sido escrito', async () => {
    const fixture = await prontoParaEnviar();
    await confirmar(fixture);
    pedidoDaAtribuicao(http).error(new ProgressEvent('error'));
    await assentar(fixture);
    await clicar(fixture, 'Cancelar');
    await clicar(fixture, 'Repetir a atribuição');

    await clicar(fixture, 'Repetir envio');
    recusar(pedidoDaAtribuicao(http), 422, { detail: 'Prazo de envio aberto.' });
    await assentar(fixture);
    pedidoDasPessoas(http).flush(PESSOAS);
    await responder(fixture, http, cadastros(3), resumoDeQuemConduz());

    expect(textoDoDialogo(fixture)).toContain('Prazo de envio aberto.');
    expect(campoDaPessoa(fixture).value).toBe('d1');
    expect(campoDaJustificativa(fixture).value).toBe('Redistribuição por afastamento.');
  });

  it('ao trocar de banca, fecha, descarta o pedido e ignora a resposta tardia', async () => {
    const outra = { ...BANCA, bancaId: 'outra' };
    capacidadesDoTeste.set({ ...SEM_CAPACIDADES, bancasDeAvaliacao: [BANCA, outra] });
    const fixture = await prontoParaEnviar();
    await confirmar(fixture);
    const pendente = pedidoDaAtribuicao(http);
    const urlDaOutra = pendente.request.url.replace('/bancas/b/atribuicoes', '/bancas/outra');

    montagem.trocarDeBanca('outra');
    await assentar(fixture);
    pedidoDaLista(http, urlDaOutra).flush(cadastros(1));
    pedidoDoResumo(http, urlDaOutra).flush(resumoDeQuemConduz());
    responderReexamesVazios(http, urlDaOutra);
    pendente.flush({}, { status: 201, statusText: 'Created' });
    await assentar(fixture);

    expect(dialogo(fixture)?.open).toBe(false);
    expect(texto(fixture)).not.toContain('atribuídos a');
    expect(marcadas(fixture)).toEqual([]);
    expect(botoes(fixture, 'Repetir a atribuição')).toHaveLength(0);
  });
});
