import type { TestRequest } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FormularioDaConvocacaoDto } from '@uniplus/shared-data/selecao';
import { ligarRelogioControlado } from '@uniplus/shared-testing';

import { recusaDaApi } from './convocacao.testing';
import {
  PaginaDaConvocacao,
  abertoComFamilia,
  semEspacos,
} from './formulario-da-convocacao.page.testing';

const VERSAO_ANTIGA = recusaDaApi(412, 'A inscrição foi alterada depois que você a abriu', {
  code: 'uniplus.selecao.inscricao.precondicao_falhou',
});
const FORA_DO_PRAZO = recusaDaApi(422, 'O prazo de envio terminou', {
  code: 'uniplus.selecao.formulario_processo.envio_fora_do_prazo',
});
const ATE_O_AVISO_MS = 2000;

describe.each([
  ['conflito', VERSAO_ANTIGA],
  ['situação desatualizada', FORA_DO_PRAZO],
])('a leitura do formulário da convocação depois de uma recusa por %s', (_, recusa) => {
  let pagina: PaginaDaConvocacao;

  beforeEach(() => {
    ligarRelogioControlado();
    pagina = new PaginaDaConvocacao();
    pagina.abrir();
    pagina.digitar('ESCOLA', 'Escola Nova');
  });
  afterEach(() => {
    pagina.encerrar();
    vi.useRealTimers();
  });

  function passar(milissegundos: number): void {
    vi.advanceTimersByTime(milissegundos);
    pagina.fixture.detectChanges();
  }
  const leitura = (): TestRequest => pagina.cenario.pedidoDoFormulario();
  const relido = (ajustes: Partial<FormularioDaConvocacaoDto> = {}): FormularioDaConvocacaoDto =>
    abertoComFamilia(5, ajustes);
  const aviso = (): string =>
    semEspacos(pagina.tela.querySelector('ui-conferencia-da-gravacao [role="alert"]'));
  const camposBloqueados = (): boolean | undefined =>
    pagina.tela.querySelector<HTMLFieldSetElement>('fieldset.convocacao-formulario')?.disabled;

  /** Salva, recebe a recusa e devolve a leitura que a segue, sem resposta. */
  function salvarComRecusa(): TestRequest {
    pagina.responder(pagina.salvar(), ...recusa);
    return leitura();
  }

  it('que responde logo não mostra o aviso, e a tela segue bloqueada até ela', () => {
    const consulta = salvarComRecusa();
    passar(ATE_O_AVISO_MS - 1);

    expect(aviso()).toBe('');
    expect(camposBloqueados()).toBe(true);
    const salvando = pagina.botao('Salvando o rascunho…');
    expect(salvando?.getAttribute('aria-disabled')).toBe('true');
    expect(salvando?.hasAttribute('aria-describedby')).toBe(false);

    pagina.responder(consulta, relido());
    passar(ATE_O_AVISO_MS);
    expect(aviso()).toBe('');
    expect(camposBloqueados()).toBe(false);
  });

  it('sem resposta, pode ser pedida de novo e libera a tela com o que a pessoa digitou', () => {
    const antiga = salvarComRecusa();
    passar(ATE_O_AVISO_MS);
    expect(aviso()).toContain('Conferindo o que foi gravado');
    const motivo = pagina.botao('Salvando o rascunho…')?.getAttribute('aria-describedby');
    expect(semEspacos(pagina.tela.querySelector(`[id="${motivo}"]`))).toBe(
      'A conferência está demorando. Aguarde ou peça a conferência de novo.',
    );

    pagina.clicar('Conferir de novo');
    expect(antiga.cancelled).toBe(true);
    expect(camposBloqueados()).toBe(true);
    pagina.responder(leitura(), relido());

    expect(aviso()).toBe('');
    expect(camposBloqueados()).toBe(false);
    expect(pagina.valorDe('ESCOLA')).toBe('Escola Nova');
    expect(pagina.cenario.pedidos.filter((p) => p.method === 'PUT')).toHaveLength(1);
  });

  it('a que falha depois do novo pedido libera a tela com o que a pessoa digitou', () => {
    salvarComRecusa();
    passar(ATE_O_AVISO_MS);
    pagina.clicar('Conferir de novo');

    pagina.responder(leitura(), ...recusaDaApi(503, 'O sistema está ocupado.'));

    expect(aviso()).toBe('');
    expect(camposBloqueados()).toBe(false);
    expect(pagina.valorDe('ESCOLA')).toBe('Escola Nova');
  });

  it('ao terminar, não deixa perdido o foco que estava no botão', () => {
    salvarComRecusa();
    passar(ATE_O_AVISO_MS);
    pagina.botao('Conferir de novo')?.focus();
    pagina.clicar('Conferir de novo');

    pagina.responder(leitura(), relido());

    const destinos = [pagina.resultado(), pagina.tela.querySelector('h1')];
    expect(destinos).toContain(document.activeElement);
  });
});
