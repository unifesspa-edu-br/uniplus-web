import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { CenarioDasPaginas, ENDERECO_DO_RECURSO, textoDe } from './recurso.page.testing';
import {
  CLASSIFICACAO,
  JUSTIFICATIVA,
  NOTA,
  PRAZO_TERMINADO,
  comprovante,
  naLista,
  naListaComRecurso,
  recusar,
} from './recurso.testing';

const TEXTO = 'Peço a revisão da nota de redação usada no cálculo.';
const AVISO_DE_PERDA =
  'Seu texto só fica guardado depois que você enviar o recurso. Se a sessão terminar antes disso, ele se perde. Se preferir, escreva em outro programa e cole aqui.';

describe('RecursoPage: abertura', () => {
  let cenario: CenarioDasPaginas;
  const titulo = () => textoDe(cenario.tela.querySelector('h1'));
  const caixas = () => [
    ...cenario.tela.querySelectorAll<HTMLInputElement>('ptl-decisoes-do-recurso input'),
  ];

  beforeEach(async () => {
    cenario = await CenarioDasPaginas.preparar();
  });

  afterEach(() => {
    cenario.api.verify();
    cenario.encerrar();
  });

  it('para apresentar, os avisos vêm antes do campo e descrevem o formulário', async () => {
    await cenario.abrirParaApresentar();

    const formulario = cenario.justificativa.closest('fieldset');
    expect(titulo()).toBe('Apresentar recurso');
    expect(textoDe(formulario?.querySelector('legend'))).toBe('Seu recurso');
    expect(cenario.descricaoDe(formulario)).toBe(
      `${AVISO_DE_PERDA} Você pode enviar agora e alterar até o fim do prazo.`,
    );
    const aviso = document.getElementById('recurso-aviso-de-perda');
    const posicao = aviso?.compareDocumentPosition(cenario.justificativa) ?? 0;
    expect(posicao & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('a justificativa é uma área de várias linhas, em que Enter não envia', async () => {
    await cenario.abrirParaApresentar();
    await cenario.escrever(TEXTO);
    await cenario.irAoEnvio();
    await cenario.clicar('Voltar para');
    const tecla = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });

    cenario.justificativa.dispatchEvent(tecla);
    await cenario.atualizar();

    expect(cenario.justificativa.rows).toBe(8);
    expect(tecla.defaultPrevented).toBe(false);
    cenario.api.expectNone(({ method }) => method !== 'GET');
  });

  it('não diz que nenhum documento é exigido', async () => {
    await cenario.abrirParaApresentar();

    expect(textoDe(cenario.tela)).toContain('até as 23h59 de 28/01/2027 (horário de Belém)');
    expect(textoDe(cenario.tela)).not.toMatch(/nenhum documento/i);
  });

  it('para alterar, traz o texto gravado e a decisão contestada fora das caixas', async () => {
    const decisoesContestaveis = [CLASSIFICACAO, NOTA];
    await cenario.abrirParaAlterar(2, naListaComRecurso(2, { decisoesContestaveis }));

    expect(titulo()).toBe('Alterar recurso');
    expect(cenario.justificativa.value).toBe('Texto gravado na versão 2.');
    const contestadas = cenario.tela.querySelector('[aria-labelledby="recurso-ja-contestadas"]');
    expect(textoDe(contestadas)).toBe('Classificação (Resultado Final)');
    expect(textoDe(document.getElementById('recurso-ja-contestadas'))).toBe(
      'Já contestadas, não podem ser retiradas:',
    );
    expect(caixas().map((c) => [textoDe(c.closest('label')), c.checked])).toEqual([
      ['Nota da etapa (Resultado Final)', false],
    ]);
  });

  it('com o prazo terminado, mostra o motivo, a versão que vale e todas as versões', async () => {
    await cenario.ir(ENDERECO_DO_RECURSO);
    cenario.responderLista(naListaComRecurso(2, PRAZO_TERMINADO));
    await cenario.atualizar();
    cenario.pedidoDoComprovante(2).flush(comprovante(2));
    const apresentadaEm = '2027-01-27T14:05:09Z';
    cenario.pedidoDasVersoes().flush([
      { versao: 2, apresentadaEm, vale: true },
      { versao: 1, apresentadaEm, vale: false },
    ]);
    await cenario.atualizar();

    expect(cenario.tela.querySelector('insc-formulario-do-candidato')).toBeNull();
    expect(textoDe(cenario.tela)).toContain('O prazo do recurso terminou. Vale a versão 2');
    expect(textoDe(cenario.tela.querySelector('ptl-recibo-do-recurso'))).toContain('2027000123');
    const versoes = [...cenario.tela.querySelectorAll('ptl-recurso-enviado li')].map(textoDe);
    expect(versoes[0]).toMatch(/^Versão 2, .*\(é a que vale\)$/);
    expect(versoes[1]).toMatch(/^Versão 1, .*Belém$/);
  });

  it('a consulta que falha não esconde o motivo e pode ser repetida', async () => {
    await cenario.ir(ENDERECO_DO_RECURSO);
    cenario.responderLista(naListaComRecurso(1, PRAZO_TERMINADO));
    await cenario.atualizar();
    cenario.pedidoDoComprovante(1).flush(comprovante(1));
    recusar(cenario.pedidoDasVersoes(), { status: 503 });
    await cenario.atualizar();

    expect(textoDe(cenario.tela)).toContain('O prazo do recurso terminou.');
    await cenario.clicar('Tentar novamente');
    cenario.pedidoDoComprovante(1).flush(comprovante(1));
    cenario.pedidoDasVersoes().flush([]);
    await cenario.atualizar();
    expect(cenario.tela.querySelector('ptl-recibo-do-recurso')).not.toBeNull();
  });

  it('com o prazo terminado e nada enviado, só diz o motivo', async () => {
    await cenario.ir(ENDERECO_DO_RECURSO);
    cenario.responderLista(naLista(PRAZO_TERMINADO));
    await cenario.atualizar();

    expect(textoDe(cenario.tela)).toContain('Nenhum recurso foi enviado.');
    expect(cenario.tela.querySelector('ptl-recurso-enviado')).toBeNull();
  });

  it('o prazo que não é da pessoa aparece como não encontrado, sem nova tentativa', async () => {
    await cenario.ir(ENDERECO_DO_RECURSO);
    cenario.responderLista();
    await cenario.atualizar();

    expect(textoDe(cenario.tela)).toContain('Não encontramos este prazo de recurso.');
    expect(cenario.acao('Tentar novamente')).toBeUndefined();
  });

  it('a falha passageira na abertura permite tentar de novo', async () => {
    await cenario.ir(ENDERECO_DO_RECURSO);
    cenario.pedidoDaLista().error(new ProgressEvent('error'));
    await cenario.atualizar();
    await cenario.clicar('Tentar novamente');
    cenario.responderAberturaParaApresentar();
    await cenario.atualizar();

    expect(cenario.justificativa.value).toBe('');
  });

  it('as decisões marcadas pela pessoa vão no envio', async () => {
    await cenario.abrirParaApresentar(naLista({ decisoesContestaveis: [CLASSIFICACAO, NOTA] }));
    expect(caixas().map((c) => c.checked)).toEqual([false, false]);
    for (const caixa of caixas()) caixa.click();
    await cenario.atualizar();
    caixas()[0].click();
    await cenario.escrever(TEXTO);
    await cenario.irAoEnvio();
    await cenario.clicar('Enviar recurso');

    const { body } = cenario.pedidoDeEnvio().request;
    expect(body.decisoes).toEqual([NOTA.decisao]);
    expect(body.respostas).toEqual({ [JUSTIFICATIVA]: TEXTO });
  });
});
