import type { TestRequest } from '@angular/common/http/testing';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FormularioDaConvocacaoDto } from '@uniplus/shared-data/selecao';

import {
  ABERTO,
  ENCERRADO,
  OUTRA_CONVOCACAO,
  comEnvio,
  recusaDaApi,
  reciboDoEnvio,
} from './convocacao.testing';
import {
  PaginaDaConvocacao,
  abertoComFamilia,
  corpoDe,
  semEspacos,
} from './formulario-da-convocacao.page.testing';

const ENVIADO = comEnvio(ABERTO);
const SEM_CONFIRMACAO = 'Não foi possível confirmar se o formulário foi enviado. Envie de novo';
const chaveDe = (pedido: TestRequest): string | null =>
  pedido.request.headers.get('Idempotency-Key');
const versaoDe = (pedido: TestRequest): string | null => pedido.request.headers.get('If-Match');

describe('enviar o formulário da convocação', () => {
  let pagina: PaginaDaConvocacao;

  beforeEach(() => {
    pagina = new PaginaDaConvocacao();
    pagina.abrir();
  });
  afterEach(() => pagina.encerrar());

  const envios = (): number => pagina.cenario.pedidos.filter((p) => p.method === 'POST').length;
  const reler = (relido: FormularioDaConvocacaoDto): void =>
    pagina.responder(pagina.cenario.pedidoDoFormulario(), relido);
  const resultado = (): HTMLElement | null => pagina.resultado('Resultado do envio');
  const enviarESerAceito = (): void => {
    pagina.digitar('ESCOLA', 'Escola Nova');
    pagina.responder(pagina.enviar(), ...reciboDoEnvio(1, 2));
  };

  it('manda o mesmo corpo do rascunho, com a versão lida e uma chave própria', () => {
    pagina.digitar('ESCOLA', 'Escola Nova');
    const rascunho = pagina.salvar();
    const doRascunho = corpoDe(rascunho);
    pagina.responder(rascunho, abertoComFamilia(2, { respostas: { ESCOLA: 'Escola Nova' } }));

    const pedido = pagina.enviar();

    expect(corpoDe(pedido)).toEqual(doRascunho);
    expect(versaoDe(pedido)).toBe('"revisao-2"');
    expect(chaveDe(pedido)).toBeTruthy();
    pagina.responder(pedido, ...recusaDaApi(422, 'Recusado'));
  });

  it('aceito, mostra o recibo com o foco nele, relê e passa ao formulário enviado', () => {
    enviarESerAceito();

    expect(pagina.alerta('Recebemos o seu formulário')).toBeDefined();
    expect(semEspacos(resultado())).toContain(
      'Número do comprovante 1 Enviado em 03/02/2027, 10:22, horário de Belém',
    );
    expect(resultado()?.querySelector('a')?.getAttribute('href')).toMatch(/\/comprovantes\/1$/);
    expect(document.activeElement).toBe(resultado());

    reler(abertoComFamilia(2, { resumo: ENVIADO, respostas: { ESCOLA: 'Escola Nova' } }));
    expect(pagina.alerta('Formulário enviado')).toBeDefined();
    expect(pagina.botao('Salvar rascunho')).toBeUndefined();
    expect(pagina.botao('Enviar de novo')).toBeDefined();
    expect(pagina.alerta('O formulário foi atualizado')).toBeUndefined();
    expect(semEspacos(resultado())).toContain('Número do comprovante 1');
    expect(pagina.fixture.componentInstance.confirmarSaida()).toBe(true);
  });

  it('entre o envio e a releitura, nada mais é gravado', () => {
    enviarESerAceito();

    for (const nome of ['Salvar rascunho', 'Enviar formulário']) {
      expect(pagina.botao(nome)?.getAttribute('aria-disabled')).toBe('true');
      pagina.clicar(nome);
    }
    expect(semEspacos(pagina.tela)).toContain(
      'Aguarde a atualização do formulário para salvar o rascunho ou enviar o formulário.',
    );
    expect(envios()).toBe(1);
    reler(abertoComFamilia(2, { resumo: ENVIADO }));
  });

  it('se a releitura falha, o recibo fica, e tentar de novo libera o formulário', () => {
    enviarESerAceito();
    pagina.responder(pagina.cenario.pedidoDoFormulario(), ...recusaDaApi(503, 'Ocupado.'));

    expect(semEspacos(resultado())).toContain('Número do comprovante 1');
    expect(pagina.botao('Enviar formulário')?.getAttribute('aria-disabled')).toBe('true');

    pagina.clicar('Tentar novamente');
    reler(abertoComFamilia(2, { resumo: ENVIADO, respostas: { ESCOLA: 'Escola Nova' } }));
    expect(pagina.botao('Enviar de novo')?.getAttribute('aria-disabled')).toBeNull();
  });

  it('o que outra janela mudou logo depois do envio pede conferência, sem tirar o recibo', () => {
    enviarESerAceito();
    reler(abertoComFamilia(3, { resumo: ENVIADO, respostas: { DATA_NASCIMENTO: '1970-02-03' } }));

    const mudanca = pagina.resultado('Atualização do formulário');
    expect(semEspacos(mudanca)).toContain('O formulário mudou em outra janela ou aparelho');
    expect(semEspacos(mudanca)).toContain('Confira suas respostas e envie de novo.');
    expect(semEspacos(mudanca)).toContain('Número do comprovante 1');
    expect(pagina.valorDe('DATA_NASCIMENTO')).toBe('1970-02-03');
  });

  it('o segundo clique não envia outra vez, e o botão diz que está enviando', () => {
    const pedido = pagina.enviar();
    pagina.clicar('Enviando…');

    expect(envios()).toBe(1);
    expect(pagina.botao('Enviando…')?.getAttribute('aria-busy')).toBe('true');
    pagina.responder(pedido, ...recusaDaApi(422, 'Recusado'));
  });

  it('com resposta faltando, leva a ela e não envia', () => {
    pagina.digitar('DATA_NASCIMENTO', '');
    pagina.irAoPasso('Revisão');
    pagina.tela.querySelector<HTMLButtonElement>('ptl-acoes-da-inscricao .btn--primary')?.click();
    pagina.fixture.detectChanges();

    expect(envios()).toBe(0);
    expect(document.activeElement?.closest('[data-campo]')?.getAttribute('data-campo')).toBe(
      'DATA_NASCIMENTO',
    );
  });

  describe('sem saber se o envio chegou', () => {
    const perderARede = (pedido: TestRequest): void => {
      pedido.error(new ProgressEvent('error'), { status: 0, statusText: '' });
      pagina.fixture.detectChanges();
    };

    it('explica que pode repetir, e repetir usa a mesma chave e o mesmo corpo', () => {
      const primeiro = pagina.enviar();
      perderARede(primeiro);

      expect(semEspacos(resultado())).toContain(SEM_CONFIRMACAO);
      expect(document.activeElement).toBe(resultado());

      const segundo = pagina.enviar();
      expect(chaveDe(segundo)).toBe(chaveDe(primeiro));
      expect(corpoDe(segundo)).toEqual(corpoDe(primeiro));
      expect(versaoDe(segundo)).toBe(versaoDe(primeiro));
      pagina.responder(segundo, ...reciboDoEnvio(1, 2));
      reler(abertoComFamilia(2, { resumo: ENVIADO }));
    });

    it('com a resposta mudada, o envio seguinte tem chave nova', () => {
      const primeiro = pagina.enviar();
      perderARede(primeiro);
      pagina.irAoPasso('Dados pessoais');
      pagina.digitar('ESCOLA', 'Escola Nova');

      const segundo = pagina.enviar();
      expect(chaveDe(segundo)).not.toBe(chaveDe(primeiro));
      pagina.responder(segundo, ...recusaDaApi(422, 'Recusado'));
    });

    it('o erro do servidor também pode ser repetido com a mesma chave', () => {
      const primeiro = pagina.enviar();
      pagina.responder(primeiro, ...recusaDaApi(500, 'Falha no servidor'));
      expect(semEspacos(resultado())).toContain(SEM_CONFIRMACAO);

      const segundo = pagina.enviar();
      expect(chaveDe(segundo)).toBe(chaveDe(primeiro));
      pagina.responder(segundo, ...recusaDaApi(422, 'Recusado'));
    });
  });

  it('com a conferência de endereços fora do ar, diz que não enviou, porque nada foi gravado', () => {
    const titulo = 'Não foi possível conferir os municípios e endereços agora';
    const code = 'uniplus.selecao.conferencia_endereco_geo.geo_indisponivel';
    pagina.responder(pagina.enviar(), ...recusaDaApi(503, titulo, { code }));

    expect(semEspacos(resultado())).toContain(titulo);
    expect(semEspacos(resultado())).not.toContain(SEM_CONFIRMACAO);
  });

  it('a recusa troca a chave do envio seguinte', () => {
    const primeiro = pagina.enviar();
    pagina.responder(primeiro, ...recusaDaApi(422, 'Recusado'));
    expect(semEspacos(resultado())).not.toContain(SEM_CONFIRMACAO);

    const segundo = pagina.enviar();
    expect(chaveDe(segundo)).not.toBe(chaveDe(primeiro));
    pagina.responder(segundo, ...recusaDaApi(422, 'Recusado'));
  });

  it.each([
    [412, 'uniplus.selecao.inscricao.precondicao_falhou'],
    [409, 'uniplus.selecao.inscricao.conflito_de_concorrencia'],
  ])('com a versão antiga (%i), relê, mantém o digitado e não reenvia sozinho', (status, code) => {
    pagina.digitar('ESCOLA', 'Escola Nova');
    pagina.responder(pagina.enviar(), ...recusaDaApi(status, 'Mudou', { code }));
    reler(abertoComFamilia(5, { resumo: ENVIADO, respostas: { DATA_NASCIMENTO: '1970-02-03' } }));

    expect(envios()).toBe(1);
    expect(semEspacos(resultado())).toContain(
      'O envio não foi feito, porque o formulário mudou depois que você o abriu. ' +
        'O que você digitou continua na tela. Confira suas respostas e envie de novo.',
    );
    expect(pagina.valorDe('ESCOLA')).toBe('Escola Nova');

    const novo = pagina.enviar('Enviar as alterações');
    expect(versaoDe(novo)).toBe('"revisao-5"');
    expect(corpoDe(novo).respostas).toMatchObject({
      ESCOLA: 'Escola Nova',
      DATA_NASCIMENTO: '1970-02-03',
    });
    pagina.responder(novo, ...recusaDaApi(422, 'Recusado'));
  });

  it('com o prazo encerrado no meio, diz por que não enviou e tira os botões', () => {
    const FORA_DO_PRAZO = 'uniplus.selecao.formulario_processo.envio_fora_do_prazo';
    pagina.digitar('ESCOLA', 'Escola Nova');
    const recusa = recusaDaApi(422, 'Fora do prazo', { code: FORA_DO_PRAZO, detail: 'Encerrou.' });
    pagina.responder(pagina.enviar(), ...recusa);
    reler(abertoComFamilia(1, { resumo: ENCERRADO }));

    expect(semEspacos(pagina.alerta('Fora do prazo'))).toContain('Encerrou.');
    expect(pagina.tela.querySelector('ptl-acoes-da-inscricao')).toBeNull();
    pagina.irAoPasso('Dados pessoais');
    expect(pagina.valorDe('ESCOLA')).toBe('Escola Nova');
  });

  it('ir para outra convocação abandona o envio e não leva o resultado', () => {
    const pedido = pagina.enviar();
    pagina.fixture.componentRef.setInput('convocacaoId', OUTRA_CONVOCACAO.id);
    pagina.fixture.detectChanges();

    expect(pedido.cancelled).toBe(true);
    pagina.cenario.responder(abertoComFamilia(7), OUTRA_CONVOCACAO.id);
    pagina.fixture.detectChanges();
    expect(resultado()).toBeNull();
    expect(pagina.botao('Salvar rascunho')?.getAttribute('aria-disabled')).toBeNull();
  });

  it('não apresenta violação de acessibilidade com o recibo na tela', async () => {
    enviarESerAceito();
    reler(abertoComFamilia(2, { resumo: ENVIADO, respostas: { ESCOLA: 'Escola Nova' } }));

    const { violations } = await axe.run(pagina.tela, { rules: { region: { enabled: false } } });
    expect(violations).toEqual([]);
  });
});
