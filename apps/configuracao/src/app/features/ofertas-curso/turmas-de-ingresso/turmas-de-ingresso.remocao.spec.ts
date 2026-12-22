import { TestBed } from '@angular/core/testing';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { problema } from '../ofertas-curso.testing';
import {
  PRIMEIRA_TURMA,
  PaginaDasTurmas,
  SEGUNDA_TURMA,
  URL_DA_ESCRITA,
  URL_DA_OFERTA,
  URL_DAS_TURMAS,
  abrirTurmas,
} from './turmas-de-ingresso.testing';

const URL_DA_PRIMEIRA = `${URL_DA_ESCRITA}/${PRIMEIRA_TURMA.id}`;
const OFERTA_NAO_ENCONTRADA = 'uniplus.configuracao.oferta_curso.nao_encontrada';
const TURMA_NAO_ENCONTRADA = 'uniplus.configuracao.turma_de_ingresso.nao_encontrada';
const JA_NAO_EXISTIA = 'A turma 1 de 2027 já não existia nesta oferta';

const semConteudo = () => [null, { status: 204, statusText: 'No Content' }] as const;

describe('turmas de ingresso — remoção', () => {
  let pagina: PaginaDasTurmas;

  beforeEach(async () => {
    pagina = await abrirTurmas();
    await pagina.responder();
  });
  afterEach(() => pagina.http.verify());

  const confirmarRemocao = () => pagina.confirmarRemocao(1, URL_DA_PRIMEIRA);
  const avisos = (tipo: 'success' | 'warning' | 'errorFromProblem') =>
    vi.spyOn(TestBed.inject(NotificationService), tipo);
  const recusaNaConfirmacao = () =>
    pagina.elemento('cfg-confirmacao-de-remocao .field__error').textContent?.trim();

  it('pede confirmação com o nome da turma, e desistir não remove', async () => {
    await pagina.clicar(pagina.remover(1));

    expect(pagina.confirmacao().open).toBe(true);
    expect(pagina.confirmacao().textContent?.replace(/\s+/g, ' ')).toContain(
      'Deseja remover a turma 1 de 2027 (Medicina 2027 — turma 1)? Ela é apagada em definitivo, ' +
        'e o número e o nome podem ser usados de novo.',
    );
    await pagina.clicar(pagina.desistir());

    expect(pagina.confirmacao().open).toBe(false);
    expect(document.activeElement).toBe(pagina.remover(1));
  });

  it('remove sem chave de repetição, avisa, relê a lista e leva o foco ao título', async () => {
    const sucesso = avisos('success');

    const remocao = await confirmarRemocao();
    expect(remocao.request.method).toBe('DELETE');
    expect(remocao.request.headers.has('Idempotency-Key')).toBe(false);
    remocao.flush(...semConteudo());
    await pagina.propagar();
    await pagina.responder([SEGUNDA_TURMA]);

    expect(sucesso).toHaveBeenCalledWith('Turma removida');
    expect(pagina.confirmacao().open).toBe(false);
    expect(pagina.anuncioDaPagina()).toBe('Turma 1 de 2027 removida.');
    expect(pagina.linhas()).toHaveLength(1);
    expect(document.activeElement).toBe(pagina.elemento('h1'));
  });

  it('durante a remoção e a releitura, não remove de novo nem abre outra escrita', async () => {
    const remocao = await confirmarRemocao();
    await pagina.clicar(pagina.confirmar());
    await pagina.clicar(pagina.desistir());

    expect(pagina.confirmar().getAttribute('aria-disabled')).toBe('true');
    expect(pagina.confirmacao().open).toBe(true);
    await pagina.clicar(pagina.nova());
    await pagina.clicar(pagina.editar(2));
    expect(pagina.drawer().open).toBe(false);

    remocao.flush(...semConteudo());
    await pagina.propagar();
    await pagina.clicar(pagina.nova());
    expect(pagina.drawer().open).toBe(false);
    await pagina.responder([SEGUNDA_TURMA]);
  });

  it('durante o salvamento e a releitura dele, não abre a confirmação de remoção', async () => {
    await pagina.clicar(pagina.editar(2));
    const envio = await pagina.enviar(`${URL_DA_ESCRITA}/${SEGUNDA_TURMA.id}`);
    await pagina.clicar(pagina.remover(1));
    expect(pagina.confirmacao().open).toBe(false);

    envio.flush(...semConteudo());
    await pagina.propagar();
    await pagina.clicar(pagina.remover(1));
    expect(pagina.confirmacao().open).toBe(false);
    await pagina.responder();
  });

  it('a turma que já não existia é avisada pelo nome, e a lista é relida', async () => {
    const aviso = avisos('warning');
    const causas = [{ code: TURMA_NAO_ENCONTRADA, message: 'Turma não encontrada.' }];

    (await confirmarRemocao()).flush(...problema(422, { code: 'uniplus.x', errors: causas }));
    await pagina.propagar();
    await pagina.responder([SEGUNDA_TURMA]);

    expect(aviso).toHaveBeenCalledWith(JA_NAO_EXISTIA, undefined);
    expect(pagina.confirmacao().open).toBe(false);
    expect(pagina.anuncioDaPagina()).toBe(`${JA_NAO_EXISTIA}.`);
    expect(pagina.linhas()).toHaveLength(1);
  });

  it('a oferta removida é avisada, a tela diz que ela não existe e o foco vai ao título', async () => {
    const aviso = avisos('warning');

    (await confirmarRemocao()).flush(...problema(404, { code: OFERTA_NAO_ENCONTRADA }));
    await pagina.propagar();
    const inexistente = problema(404, { code: OFERTA_NAO_ENCONTRADA });
    pagina.http.expectOne(URL_DA_OFERTA).flush(...inexistente);
    pagina.http.expectOne(URL_DAS_TURMAS).flush(...inexistente);
    await pagina.propagar();

    expect(aviso).toHaveBeenCalledWith('A oferta de curso não existe mais', undefined);
    expect(pagina.anuncioDaPagina()).toBe('A oferta de curso não existe mais.');
    expect(pagina.texto()).toContain('Oferta de curso não encontrada');
    expect(document.activeElement).toBe(pagina.elemento('h1'));
  });

  it('a falta de permissão fica na confirmação, sem aviso flutuante nem releitura', async () => {
    const falhas = avisos('errorFromProblem');

    (await confirmarRemocao()).flush(...problema(403, { code: 'uniplus.authz.forbidden' }));
    await pagina.propagar();

    expect(pagina.confirmacao().open).toBe(true);
    expect(recusaNaConfirmacao()).toBeTruthy();
    expect(pagina.elemento('cfg-confirmacao-de-remocao [role="status"]').textContent).toContain(
      'Não foi possível remover a turma 1 de 2027.',
    );
    expect(falhas).not.toHaveBeenCalled();
    pagina.http.expectNone(URL_DA_OFERTA);
    expect(pagina.linhas()).toHaveLength(2);
  });

  it('a falha do servidor avisa, mantém a confirmação e permite tentar de novo', async () => {
    const falhas = avisos('errorFromProblem');

    (await confirmarRemocao()).flush(...problema(500));
    await pagina.propagar();
    expect(pagina.confirmacao().open).toBe(true);
    expect(recusaNaConfirmacao()).toBeTruthy();
    expect(falhas).toHaveBeenCalledTimes(1);

    await pagina.clicar(pagina.confirmar());
    pagina.http.expectOne(URL_DA_PRIMEIRA).flush(...semConteudo());
    await pagina.propagar();
    await pagina.responder([SEGUNDA_TURMA]);
    expect(pagina.confirmacao().open).toBe(false);
  });

  it('pedir outra remoção apaga o anúncio anterior', async () => {
    (await confirmarRemocao()).flush(...semConteudo());
    await pagina.propagar();
    await pagina.responder([SEGUNDA_TURMA]);

    await pagina.clicar(pagina.remover(2));
    await pagina.clicar(pagina.desistir());

    expect(pagina.anuncioDaPagina()).toBe('');
  });
});
