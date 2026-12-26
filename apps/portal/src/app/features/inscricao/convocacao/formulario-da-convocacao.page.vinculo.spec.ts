import type { TestRequest } from '@angular/common/http/testing';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type FormularioDaConvocacaoDto,
  SituacaoDoVinculoAtivoCodigo as Situacao,
} from '@uniplus/shared-data/selecao';

import { campoDe } from '../formulario/inscricao-do-candidato.page.testing';
import {
  ABERTO,
  ENCERRADO,
  OUTRA_CONVOCACAO,
  comEnvio,
  consultaDeVinculo,
  recusaDaApi,
} from './convocacao.testing';
import {
  PaginaDaConvocacao,
  abertoComFamilia,
  semEspacos,
} from './formulario-da-convocacao.page.testing';
import { abertoComDocumentos } from './documentos-da-convocacao.testing';

const VERIFICANDO = 'Verificando se você tem vínculo ativo de graduação na Unifesspa…';
const PENDENTE =
  'Ainda não conseguimos verificar se você tem vínculo ativo de graduação na Unifesspa. Você pode continuar preenchendo. Se algum documento obrigatório depender dessa resposta, o envio só será aceito depois da verificação: use «Verificar de novo».';
const COM_VINCULO =
  'Você tem vínculo ativo de graduação na Unifesspa, conforme verificação de 29/01/2027. Veja na lista de documentos o que o edital pede nesse caso.';
const SEM_VINCULO =
  'Verificação concluída. Não encontramos vínculo ativo de graduação na Unifesspa.';
const DEPOIS_DO_PRAZO =
  /^O prazo de envio terminou em 04\/02\/2027, 18:00, horário de Belém, e não/;
const FORA_DO_PRAZO = recusaDaApi(422, 'O envio do formulário está fora do prazo', {
  code: 'uniplus.selecao.formulario_processo.envio_fora_do_prazo',
});
const BOTAO = 'Verificar de novo';

const comVinculo = (codigo: Situacao, ajustes: Partial<FormularioDaConvocacaoDto> = {}) =>
  abertoComFamilia(1, { consultaDeVinculo: consultaDeVinculo(codigo), ...ajustes });

describe('o vínculo de graduação na página da convocação', () => {
  let pagina: PaginaDaConvocacao;

  beforeEach(() => {
    pagina = new PaginaDaConvocacao();
  });
  afterEach(() => pagina.encerrar());

  const quadro = (): HTMLElement | null => pagina.avisoDoVinculo();
  const texto = (): string => semEspacos(quadro()?.querySelector('p'));
  const verificacoes = (): number =>
    pagina.cenario.pedidos.filter((p) => p.url.endsWith('/consulta-de-vinculo')).length;

  /** Abre pendente e responde à verificação que a página pede sozinha. */
  function abrirPendente(): void {
    pagina.abrir(comVinculo(Situacao.PENDENTE));
    responderPedido(pagina.cenario.pedidoDeVerificar(), Situacao.PENDENTE);
  }

  function responderPedido(pedido: TestRequest, codigo: Situacao): void {
    pagina.responder(pedido, consultaDeVinculo(codigo));
  }

  /** Aciona o botão como quem usa o teclado: com o foco nele. */
  function verificarDeNovo(): TestRequest {
    pagina.botao(BOTAO)?.focus();
    pagina.clicar(BOTAO);
    return pagina.cenario.pedidoDeVerificar();
  }

  it('sem a consulta na resposta da API, não mostra nem pede nada', () => {
    pagina.abrir();

    expect(quadro()).toBeNull();
    expect(pagina.tela.querySelector('ptl-aviso-de-vinculo')?.hasAttribute('hidden')).toBe(true);
    expect(verificacoes()).toBe(0);
  });

  it.each([
    ['não se aplica', Situacao.NAO_SE_APLICA, ''],
    ['sem vínculo', Situacao.SEM_VINCULO, ''],
    ['com vínculo', Situacao.COM_VINCULO, COM_VINCULO],
  ])('abre com o resultado «%s» sem pedir outra verificação', (_, codigo, esperado) => {
    pagina.abrir(comVinculo(codigo));

    expect(texto()).toBe(esperado);
    expect(pagina.botao(BOTAO)).toBeUndefined();
    expect(verificacoes()).toBe(0);
  });

  it('pendente sem poder verificar, não pede a verificação nem mostra o botão', () => {
    const consulta = consultaDeVinculo(Situacao.PENDENTE, { podeVerificar: false });
    pagina.abrir(abertoComFamilia(1, { resumo: ENCERRADO, consultaDeVinculo: consulta }));

    expect(texto()).toMatch(DEPOIS_DO_PRAZO);
    expect(pagina.botao(BOTAO)).toBeUndefined();
    expect(verificacoes()).toBe(0);
  });

  it('ao abrir pendente, verifica uma vez sozinha e não repete quando continua pendente', () => {
    pagina.abrir(comVinculo(Situacao.PENDENTE));
    expect(texto()).toBe(VERIFICANDO);

    responderPedido(pagina.cenario.pedidoDeVerificar(), Situacao.PENDENTE);

    expect(texto()).toBe(PENDENTE);
    expect(pagina.botao(BOTAO)?.getAttribute('aria-disabled')).toBeNull();
    expect(verificacoes()).toBe(1);
  });

  it('durante a espera, o botão explica por que está indisponível e recusa o clique', () => {
    abrirPendente();
    const pedido = verificarDeNovo();
    const botao = pagina.botao(BOTAO);

    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    expect(botao?.getAttribute('aria-busy')).toBe('true');
    const motivo = document.getElementById(botao?.getAttribute('aria-describedby') ?? '');
    expect(semEspacos(motivo)).toBe(VERIFICANDO);
    botao?.click();

    expect(verificacoes()).toBe(2);
    responderPedido(pedido, Situacao.PENDENTE);
  });

  it('sem resposta em 20 segundos, volta ao pendente e deixa verificar de novo', () => {
    vi.useFakeTimers();
    pagina.abrir(comVinculo(Situacao.PENDENTE));
    const pedido = pagina.cenario.pedidoDeVerificar();

    vi.advanceTimersByTime(19_999);
    pagina.fixture.detectChanges();
    expect(texto()).toBe(VERIFICANDO);
    vi.advanceTimersByTime(1);
    pagina.fixture.detectChanges();

    expect(pedido.cancelled).toBe(true);
    expect(texto()).toBe(PENDENTE);
    expect(pagina.botao(BOTAO)?.getAttribute('aria-disabled')).toBeNull();
    expect(verificacoes()).toBe(1);
    vi.useRealTimers();
  });

  it('continuar pendente é anunciado de novo e deixa o foco no botão', () => {
    abrirPendente();
    const pedido = verificarDeNovo();
    expect(pagina.anuncios()).toContain(VERIFICANDO);
    responderPedido(pedido, Situacao.PENDENTE);

    expect(pagina.anuncios()).toContain(PENDENTE);
    expect(document.activeElement).toBe(pagina.botao(BOTAO));
  });

  it.each([
    ['com vínculo', Situacao.COM_VINCULO, COM_VINCULO],
    ['sem vínculo', Situacao.SEM_VINCULO, SEM_VINCULO],
  ])('o resultado «%s» é anunciado, e o foco do botão que saiu vai ao aviso', (_, codigo, dito) => {
    abrirPendente();
    responderPedido(verificarDeNovo(), codigo);

    expect(texto()).toBe(dito);
    expect(pagina.anuncios()).toContain(dito);
    expect(pagina.botao(BOTAO)).toBeUndefined();
    expect(document.activeElement).toBe(quadro());
  });

  it('o resultado não tira o foco de quem já voltou a preencher', () => {
    abrirPendente();
    const pedido = verificarDeNovo();
    campoDe(pagina.tela, 'ESCOLA').focus();
    responderPedido(pedido, Situacao.COM_VINCULO);

    expect(document.activeElement).toBe(campoDe(pagina.tela, 'ESCOLA'));
  });

  it('se não sobra aviso, o foco do botão vai ao título da página', () => {
    abrirPendente();
    responderPedido(verificarDeNovo(), Situacao.NAO_SE_APLICA);

    expect(quadro()).toBeNull();
    expect(document.activeElement).toBe(pagina.tela.querySelector('h1'));
  });

  it('verificar não desfaz o que foi digitado nem muda a versão do próximo salvamento', () => {
    abrirPendente();
    pagina.digitar('ESCOLA', 'Escola Nova');
    responderPedido(verificarDeNovo(), Situacao.SEM_VINCULO);

    expect(pagina.valorDe('ESCOLA')).toBe('Escola Nova');
    const salvamento = pagina.salvar();
    expect(salvamento.request.headers.get('If-Match')).toBe('"revisao-1"');
    pagina.responder(salvamento, comVinculo(Situacao.SEM_VINCULO));
  });

  describe('quando o pedido não dá certo, continua pendente', () => {
    beforeEach(() => abrirPendente());
    const esperarPendente = (): void => {
      expect(texto()).toBe(PENDENTE);
      expect(pagina.botao(BOTAO)?.getAttribute('aria-disabled')).toBeNull();
      expect(verificacoes()).toBe(2);
    };

    it('por falha de rede', () => {
      verificarDeNovo().error(new ProgressEvent('error'));
      pagina.fixture.detectChanges();

      esperarPendente();
    });

    it('por erro do servidor', () => {
      pagina.responder(verificarDeNovo(), ...recusaDaApi(503, 'Ocupado.'));

      esperarPendente();
    });

    it.each([
      [401, 'uniplus.auth.unauthorized'],
      [403, 'uniplus.selecao.outra_recusa'],
    ])('por recusa %i sem texto próprio, e ainda deixa salvar', (status, code) => {
      pagina.responder(verificarDeNovo(), ...recusaDaApi(status, 'Recusado.', { code }));

      esperarPendente();
      expect(pagina.botao('Salvar rascunho')).toBeDefined();
    });

    it.each([
      ['vazia', null],
      ['sem a situação', {}],
      ['com situação desconhecida', { situacao: { codigo: 'OUTRA', rotulo: 'Outra' } }],
    ])('por resposta %s, sem levar a resposta ao registro de erros', (_, corpo) => {
      pagina.responder(verificarDeNovo(), corpo);

      esperarPendente();
      expect(pagina.errosRegistrados).toHaveBeenCalledExactlyOnceWith(
        new Error('Não foi possível ler a resposta da verificação de vínculo.'),
      );
    });
  });

  it('fora do prazo, relê a situação do envio e mantém o que foi digitado', () => {
    abrirPendente();
    pagina.digitar('ESCOLA', 'Escola Nova');
    pagina.responder(verificarDeNovo(), ...FORA_DO_PRAZO);
    expect(texto()).toBe(VERIFICANDO);

    const consulta = consultaDeVinculo(Situacao.PENDENTE, { podeVerificar: false });
    pagina.responder(
      pagina.cenario.pedidoDoFormulario(),
      abertoComFamilia(1, { resumo: ENCERRADO, consultaDeVinculo: consulta }),
    );

    expect(texto()).toMatch(DEPOIS_DO_PRAZO);
    expect(document.activeElement).toBe(quadro());
    expect(semEspacos(pagina.tela)).toContain('O prazo terminou e o formulário não foi enviado');
    expect(pagina.botao('Salvar rascunho')).toBeUndefined();
    expect(pagina.valorDe('ESCOLA')).toBe('Escola Nova');
    expect(verificacoes()).toBe(2);
  });

  it('se a releitura do prazo falha, continua pendente e aceita outra tentativa', () => {
    abrirPendente();
    pagina.responder(verificarDeNovo(), ...FORA_DO_PRAZO);
    pagina.responder(pagina.cenario.pedidoDoFormulario(), ...recusaDaApi(503, 'Ocupado.'));

    expect(texto()).toBe(PENDENTE);
    expect(pagina.botao(BOTAO)?.getAttribute('aria-disabled')).toBeNull();
  });

  describe('o que o salvamento devolve', () => {
    it('atualiza o aviso', () => {
      abrirPendente();
      pagina.responder(pagina.salvar(), comVinculo(Situacao.COM_VINCULO));

      expect(texto()).toBe(COM_VINCULO);
      expect(pagina.anuncios()).toContain(COM_VINCULO);
      expect(verificacoes()).toBe(1);
    });

    it('não desfaz o resultado que chegou enquanto salvava', () => {
      pagina.abrir(comVinculo(Situacao.PENDENTE));
      const salvamento = pagina.salvar();
      responderPedido(pagina.cenario.pedidoDeVerificar(), Situacao.COM_VINCULO);
      pagina.responder(salvamento, comVinculo(Situacao.PENDENTE));

      expect(texto()).toBe(COM_VINCULO);
      expect(pagina.botao(BOTAO)).toBeUndefined();
    });

    it('vale ainda que a verificação em curso falhe depois', () => {
      pagina.abrir(comVinculo(Situacao.PENDENTE));
      pagina.responder(pagina.salvar(), comVinculo(Situacao.COM_VINCULO));
      pagina.cenario.pedidoDeVerificar().error(new ProgressEvent('error'));
      pagina.fixture.detectChanges();

      expect(texto()).toBe(COM_VINCULO);
    });
  });

  it('com o formulário já enviado e a verificação pendente, deixa verificar de novo', () => {
    pagina.abrir(comVinculo(Situacao.PENDENTE, { resumo: comEnvio(ABERTO) }));

    responderPedido(pagina.cenario.pedidoDeVerificar(), Situacao.PENDENTE);

    expect(texto()).toBe(PENDENTE);
    expect(pagina.botao(BOTAO)).toBeDefined();
  });

  it('a cada entrada nos documentos com a verificação pendente, pede outra sem clique', () => {
    const consulta = consultaDeVinculo(Situacao.PENDENTE);
    pagina.abrir(abertoComDocumentos(1, { consultaDeVinculo: consulta }));
    responderPedido(pagina.cenario.pedidoDeVerificar(), Situacao.PENDENTE);

    for (const passo of ['Documentos', 'Documentos']) {
      pagina.irAoPasso(passo);
      responderPedido(pagina.cenario.pedidoDeVerificar(), Situacao.PENDENTE);
      pagina.irAoPasso('Dados pessoais');
    }

    expect(verificacoes()).toBe(3);
  });

  it.each([
    ['continua pendente, pede outra', Situacao.PENDENTE, 2],
    ['resolve, não pede outra', Situacao.SEM_VINCULO, 1],
  ])('entrou nos documentos durante a verificação: se ela %s', (_, codigo, pedidos) => {
    pagina.abrir(
      abertoComDocumentos(1, { consultaDeVinculo: consultaDeVinculo(Situacao.PENDENTE) }),
    );
    const primeira = pagina.cenario.pedidoDeVerificar();
    pagina.irAoPasso('Documentos');
    expect(verificacoes()).toBe(1);

    responderPedido(primeira, codigo);
    if (pedidos > 1) responderPedido(pagina.cenario.pedidoDeVerificar(), Situacao.PENDENTE);

    expect(verificacoes()).toBe(pedidos);
  });

  it('ir para outra convocação abandona a verificação, e a nova tem a sua', () => {
    pagina.abrir(comVinculo(Situacao.PENDENTE));
    const anterior = pagina.cenario.pedidoDeVerificar();

    pagina.fixture.componentRef.setInput('convocacaoId', OUTRA_CONVOCACAO.id);
    pagina.fixture.detectChanges();
    expect(anterior.cancelled).toBe(true);
    expect(pagina.anuncios()).not.toContain('vínculo');

    pagina.cenario.responder(comVinculo(Situacao.PENDENTE), OUTRA_CONVOCACAO.id);
    pagina.fixture.detectChanges();
    responderPedido(pagina.cenario.pedidoDeVerificar(OUTRA_CONVOCACAO.id), Situacao.SEM_VINCULO);

    expect(texto()).toBe(SEM_VINCULO);
    expect(verificacoes()).toBe(2);
  });

  it('o resultado de uma convocação não vira novidade em outra', () => {
    abrirPendente();
    responderPedido(verificarDeNovo(), Situacao.SEM_VINCULO);

    pagina.fixture.componentRef.setInput('convocacaoId', OUTRA_CONVOCACAO.id);
    pagina.fixture.detectChanges();
    pagina.cenario.responder(comVinculo(Situacao.SEM_VINCULO), OUTRA_CONVOCACAO.id);
    pagina.fixture.detectChanges();

    expect(quadro()).toBeNull();
  });

  it.each([
    ['em curso', false],
    ['pendente', true],
  ])('não apresenta violação de acessibilidade com a verificação %s', async (_, respondida) => {
    pagina.abrir(comVinculo(Situacao.PENDENTE));
    const pedido = pagina.cenario.pedidoDeVerificar();
    if (respondida) responderPedido(pedido, Situacao.PENDENTE);

    const { violations } = await axe.run(pagina.tela, { rules: { region: { enabled: false } } });
    expect(violations).toEqual([]);
  });
});
