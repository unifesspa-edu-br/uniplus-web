import { PlatformLocation } from '@angular/common';
import type { WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockValidationError } from '@uniplus/shared-testing';

import { CenarioDasPaginas, ENDERECO_DA_LISTA, textoDe } from './recurso.page.testing';
import {
  JUSTIFICATIVA,
  PRAZO_TERMINADO,
  comprovante,
  naListaComRecurso,
  recursoGravado,
} from './recurso.testing';

const PREFIXO = 'uniplus.selecao.recurso';
const TEXTO = 'Peço a revisão da nota de redação usada no cálculo.';

describe('RecursoPage: envio', () => {
  let cenario: CenarioDasPaginas;
  const botaoDeEnviar = () => cenario.tela.querySelector<HTMLElement>('.recurso-envio__botao');

  beforeEach(async () => {
    cenario = await CenarioDasPaginas.preparar();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    cenario.encerrar();
  });

  async function escreverEEnviar(): Promise<void> {
    await cenario.escrever(TEXTO);
    await cenario.irAoEnvio();
    botaoDeEnviar()?.focus();
    await cenario.clicar('Enviar');
  }

  async function serRecusado(status: number, codigo: string, extras = {}): Promise<void> {
    await cenario.recusarEnvio(status, `${PREFIXO}.${codigo}`, extras);
    await cenario.atualizar();
  }

  async function perderParaOutraVersao(): Promise<void> {
    await cenario.abrirParaAlterar(1);
    await escreverEEnviar();
    await serRecusado(412, 'precondicao_falhou');
    await cenario.responderConferencia(naListaComRecurso(2), recursoGravado(2));
    await cenario.atualizar();
  }

  async function esperarOTextoNaTela(): Promise<void> {
    await cenario.clicar('Voltar para');
    expect(cenario.justificativa.value).toBe(TEXTO);
  }

  it('com a releitura falhando, não afirma que a versão mostrada é a última enviada', async () => {
    await cenario.abrirParaAlterar(1);
    expect(textoDe(cenario.tela)).toContain('Última versão enviada');
    await escreverEEnviar();
    await serRecusado(412, 'precondicao_falhou');
    cenario.pedidoDaLista().error(new ProgressEvent('error'));
    await cenario.atualizar();

    expect(textoDe(cenario.tela)).toContain('Última versão conferida');
    expect(textoDe(cenario.tela)).toContain('Pode haver uma versão mais recente.');
    expect(textoDe(cenario.tela)).not.toContain('Última versão enviada');

    await cenario.clicar('Tentar de novo');
    await cenario.responderConferencia(naListaComRecurso(2), recursoGravado(2));
    await cenario.atualizar();
    expect(textoDe(cenario.tela)).toContain('Última versão enviada');
    expect(textoDe(cenario.tela)).not.toContain('Pode haver uma versão mais recente.');
  });

  it('sessão encerrada depois de um envio sem resposta não afirma que o texto não foi enviado', async () => {
    await cenario.abrirParaApresentar();
    await escreverEEnviar();
    cenario.pedidoDeEnvio().error(new ProgressEvent('error'));
    await cenario.atualizar();

    (cenario.sessaoEncerrada as WritableSignal<boolean>).set(true);
    await cenario.atualizar();

    const orientacao = cenario.tela.querySelector('ptl-orientacao-da-sessao-encerrada');
    expect(textoDe(orientacao)).toContain('confira nos recursos da inscrição o que foi recebido');
    expect(textoDe(orientacao)).not.toContain('não foi enviado');
    await esperarOTextoNaTela();
  });

  it('resposta perdida seguida de sessão encerrada: a tela inteira não afirma que não foi enviado', async () => {
    await cenario.abrirParaApresentar();
    await escreverEEnviar();
    cenario.pedidoDeEnvio().error(new ProgressEvent('error'));
    await cenario.atualizar();
    await cenario.clicar('Enviar');
    await serRecusado(401, 'sessao_encerrada');
    (cenario.sessaoEncerrada as WritableSignal<boolean>).set(true);
    await cenario.atualizar();

    expect(textoDe(cenario.tela)).toContain('Não conseguimos confirmar o envio');
    expect(textoDe(cenario.tela)).not.toContain('O recurso não foi enviado');
    await esperarOTextoNaTela();
  });

  it('com o recurso recebido, abre o comprovante com a confirmação, sem pôr nada no histórico', async () => {
    const historico = TestBed.inject(PlatformLocation);
    const registros = [vi.spyOn(historico, 'pushState'), vi.spyOn(historico, 'replaceState')];
    const gravar = vi.spyOn(Storage.prototype, 'setItem');
    await cenario.abrirParaApresentar();
    await escreverEEnviar();
    await cenario.aceitarEnvio(1);
    await cenario.esperarPagina('Comprovante do recurso');
    cenario.pedidoDoComprovante(1).flush(comprovante(1));
    await cenario.atualizar();

    expect(textoDe(cenario.tela)).toContain('Comprovante do recurso');
    expect(textoDe(cenario.tela)).toContain('Recurso apresentado. Recebemos a versão 1 em ');
    expect(gravar).not.toHaveBeenCalled();
    const registrado = JSON.stringify(registros.flatMap((r) => r.mock.calls));
    expect(registrado).toContain('versoes/1');
    expect(registrado).not.toContain('recursoRecebido');
    expect(registrado).not.toContain(TEXTO);
  });

  it('enquanto envia, bloqueia a edição e o botão continua com foco e diz o motivo', async () => {
    await cenario.abrirParaApresentar();
    await escreverEEnviar();

    const botao = botaoDeEnviar();
    expect(document.activeElement).toBe(botao);
    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    expect(cenario.descricaoDe(botao)).toBe('O recurso está sendo enviado.');
    const formulario = cenario.tela.querySelector<HTMLFieldSetElement>('.recurso-formulario');
    expect(formulario?.disabled).toBe(true);
    botao?.click();
    cenario.pedidoDeEnvio();
  });

  it('com campo por preencher, não envia e leva à pendência', async () => {
    await cenario.abrirParaApresentar();
    await cenario.escrever(TEXTO);
    await cenario.clicar('Avançar para');
    await cenario.clicar('Enviar recurso');

    cenario.api.expectNone(({ method }) => method !== 'GET');
    expect(document.activeElement?.closest('[data-campo]')).not.toBeNull();
  });

  it('a recusa de campo leva o foco a ele', async () => {
    await cenario.abrirParaApresentar();
    await escreverEEnviar();
    await serRecusado(422, 'sem_justificativa', {
      errors: [mockValidationError({ field: JUSTIFICATIVA, message: 'Escreva o motivo.' })],
    });

    expect(document.activeElement).toBe(cenario.justificativa);
    expect(textoDe(cenario.tela)).toContain('Escreva o motivo.');
  });

  it('com decisão e campo recusados, o foco vai à decisão, que vem antes', async () => {
    await cenario.abrirParaApresentar();
    await escreverEEnviar();
    await serRecusado(422, 'decisao_nao_contestavel', {
      errors: [
        mockValidationError({ field: JUSTIFICATIVA, message: 'Escreva o motivo.' }),
        mockValidationError({ field: 'decisoes[0]', message: 'Não contestável.' }),
      ],
    });

    expect(document.activeElement?.id).toBe('recurso-decisoes-recusas');
    expect(cenario.descricaoDe(document.activeElement)).toBe(
      'Classificação (Resultado Final): Não contestável.',
    );
    cenario.tela.querySelector<HTMLElement>('ptl-decisoes-do-recurso input')?.click();
    await cenario.atualizar();
    expect(document.getElementById('recurso-decisoes-recusas')).toBeNull();
  });

  it('a recusa geral aparece junto do botão, com o motivo da API', async () => {
    await cenario.abrirParaApresentar();
    await escreverEEnviar();
    await serRecusado(422, 'nao_participou_do_resultado', {
      detail: 'Só recorre quem participou.',
    });

    const recusa = cenario.tela.querySelector('.recurso-envio .alert--danger');
    expect(textoDe(recusa)).toContain('O recurso não foi enviado');
    expect(textoDe(recusa)).toContain('Só recorre quem participou.');
    expect(document.activeElement).toBe(botaoDeEnviar());
  });

  it('com outra versão gravada, mantém o texto e abre a versão em outra aba', async () => {
    await perderParaOutraVersao();

    expect(textoDe(cenario.tela)).toContain('Outra aba enviou a versão 2.');
    const link = cenario.acao('Ver a versão 2');
    expect(textoDe(link)).toBe('Ver a versão 2 (abre em outra aba)');
    expect(link?.getAttribute('target')).toBe('_blank');
    expect(link?.getAttribute('href')).toMatch(/\/versoes\/2$/);
    await esperarOTextoNaTela();
  });

  it('sem conseguir conferir, o botão explica e "Tentar de novo" confere sem perder o foco', async () => {
    await cenario.abrirParaAlterar(1);
    await escreverEEnviar();
    await serRecusado(412, 'precondicao_falhou');
    cenario.pedidoDaLista().error(new ProgressEvent('error'));
    await cenario.atualizar();
    expect(cenario.descricaoDe(botaoDeEnviar())).toContain('Não conseguimos conferir');

    await cenario.clicar('Tentar de novo');
    expect(document.activeElement?.id).toBe('recurso-envio-titulo');
    await cenario.responderConferencia(naListaComRecurso(2), recursoGravado(2));
    await cenario.atualizar();

    expect(cenario.acao('Tentar de novo')).toBeUndefined();
    expect(botaoDeEnviar()?.getAttribute('aria-disabled')).toBeNull();
    await esperarOTextoNaTela();
  });

  it('com o prazo terminado, tira o envio, leva o foco ao aviso e mantém o texto', async () => {
    await cenario.abrirParaApresentar();
    await escreverEEnviar();
    await serRecusado(422, 'fora_do_prazo', {
      errors: [
        mockValidationError({ field: JUSTIFICATIVA, message: 'Escreva o motivo.' }),
        { code: `${PREFIXO}.fora_do_prazo`, message: 'Fora do prazo.' },
      ],
    });

    const lido = cenario.descricaoDe(document.activeElement);
    expect(lido).toContain('O prazo do recurso terminou. Nenhum recurso foi enviado.');
    expect(lido).toContain('Justificativa: Escreva o motivo.');
    expect(botaoDeEnviar()).toBeNull();
    expect(textoDe(cenario.tela)).not.toContain('Você pode enviar agora');
    await esperarOTextoNaTela();
  });

  it('o prazo que terminou para a versão encontrada na conferência também encerra', async () => {
    await cenario.abrirParaAlterar(1);
    await escreverEEnviar();
    await serRecusado(412, 'precondicao_falhou');
    const encerrado = recursoGravado(2, { podeAlterar: false });
    await cenario.responderConferencia(naListaComRecurso(2, PRAZO_TERMINADO), encerrado);
    await cenario.atualizar();

    expect(cenario.descricaoDe(document.activeElement)).toContain('Vale a versão 2');
    await esperarOTextoNaTela();
  });

  describe('saída', () => {
    const dialogo = () => cenario.tela.querySelector('ptl-confirmacao-de-saida dialog');
    const fecharAAba = () => {
      const evento = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(evento);
      return evento.defaultPrevented;
    };

    it('sem texto escrito, sai sem perguntar', async () => {
      await cenario.abrirParaAlterar(1);
      expect(fecharAAba()).toBe(false);

      await cenario.ir(ENDERECO_DA_LISTA);

      expect(textoDe(cenario.tela.querySelector('h1'))).toBe('Recursos da inscrição');
    });

    it('com texto não enviado, pergunta; ficar mantém o texto e sair leva à lista', async () => {
      await cenario.abrirParaApresentar();
      await cenario.escrever(TEXTO);
      expect(fecharAAba()).toBe(true);

      await cenario.clicar('← Voltar aos recursos');
      expect(textoDe(dialogo())).toContain('Sair sem enviar o recurso?');
      await cenario.clicar('Continuar no recurso');
      expect(cenario.justificativa.value).toBe(TEXTO);

      await cenario.clicar('← Voltar aos recursos');
      await cenario.clicar('Sair');
      expect(textoDe(cenario.tela.querySelector('h1'))).toBe('Recursos da inscrição');
    });
  });
});
