import { HttpHeaders } from '@angular/common/http';
import { HttpTestingController, type TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { NEVER, Subject, of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type ApiResult, apiOk } from '@uniplus/shared-core/http';
import type { MinhaInscricaoDto } from '@uniplus/shared-data/selecao';
import { passarOTempo } from '@uniplus/shared-testing';

import { MinhasInscricoesService } from '../minhas-inscricoes.service';
import { itemSimulado } from './minhas-inscricoes.testing';
import {
  botao,
  campoDe,
  CenarioDaInscricao,
  inscricao,
  problema,
  RESPONDIDA,
} from './inscricao-do-candidato.page.testing';

const NOME_DIGITADO = 'Fernanda Drumond';
const CONFLITO = problema(412, 'uniplus.selecao.inscricao.precondicao_falhou');
const ATE_O_AVISO_MS = 2000;

describe('recarga da inscrição depois de um conflito', () => {
  let cenario: CenarioDaInscricao;
  let tela: HTMLElement;

  beforeEach(async () => {
    cenario = CenarioDaInscricao.preparar();
    cenario.servico.inscricao = inscricao(RESPONDIDA);
    tela = await cenario.abrir();
    const campo = campoDe(tela, 'NOME');
    campo.value = NOME_DIGITADO;
    campo.dispatchEvent(new Event('input'));
    await assentar();
  });
  afterEach(() => cenario.encerrar());

  async function assentar(milissegundos = 0): Promise<void> {
    cenario.fixture.detectChanges();
    await passarOTempo(milissegundos);
    cenario.fixture.detectChanges();
  }
  const formularios = (): TestRequest =>
    TestBed.inject(HttpTestingController).expectOne((r) =>
      r.url.endsWith('/inscricao/formularios'),
    );
  const aviso = (): string =>
    tela.querySelector('ui-conferencia-da-gravacao [role="alert"]')?.textContent ?? '';

  /** Salva, recebe o conflito e deixa a recarga esperando a resposta. */
  async function salvarComConflito(): Promise<void> {
    cenario.servico.salvar = vi.fn(() => of(CONFLITO));
    cenario.servico.inscricao = inscricao({ ...RESPONDIDA, eTag: '"outra"' });
    botao(tela, 'Salvar rascunho').click();
    await assentar();
  }
  async function conferirDeNovo(): Promise<void> {
    botao(tela, 'Conferir de novo').click();
    await assentar();
  }
  async function responder(pedido: TestRequest): Promise<void> {
    pedido.flush(cenario.servico.formularios);
    await assentar();
  }

  it('que responde logo só mostra o carregamento de sempre', async () => {
    await salvarComConflito();
    await assentar(ATE_O_AVISO_MS - 1);

    expect(tela.textContent).toContain('Carregando a inscrição...');
    expect(aviso()).toBe('');
    await responder(formularios());

    expect(campoDe(tela, 'NOME').value).toBe(NOME_DIGITADO);
  });

  it('sem resposta, pode ser pedida de novo e devolve o que a pessoa digitou', async () => {
    await salvarComConflito();
    await assentar(ATE_O_AVISO_MS);
    expect(aviso()).toContain('Aguarde ou peça a conferência de novo.');
    expect(aviso()).not.toContain('o que você preencheu');
    const antiga = formularios();

    await conferirDeNovo();

    expect(antiga.cancelled).toBe(true);
    await responder(formularios());
    expect(aviso()).toBe('');
    expect(tela.textContent).not.toContain('Carregando a inscrição');
    expect(tela.textContent).toContain('A inscrição foi atualizada');
    expect(campoDe(tela, 'NOME').value).toBe(NOME_DIGITADO);
    expect(cenario.servico.salvar).toHaveBeenCalledOnce();
  });

  it('a resposta atrasada da recarga antiga não entra na tela', async () => {
    const antiga = new Subject<ApiResult<readonly MinhaInscricaoDto[]>>();
    const listar = vi
      .spyOn(TestBed.inject(MinhasInscricoesService), 'listar')
      .mockReturnValueOnce(antiga);
    await salvarComConflito();
    await assentar(ATE_O_AVISO_MS);

    await conferirDeNovo();
    antiga.next(apiOk([itemSimulado(cenario.servico.inscricao)], 200, new HttpHeaders()));
    await assentar();

    // Um pedido só dos formulários: o da recarga nova. A resposta antiga não começou outro.
    await responder(formularios());
    expect(listar).toHaveBeenCalledTimes(2);
    expect(campoDe(tela, 'NOME').value).toBe(NOME_DIGITADO);
  });

  it('ao terminar, leva ao título da página o foco que estava no botão', async () => {
    await salvarComConflito();
    await assentar(ATE_O_AVISO_MS);
    formularios();
    botao(tela, 'Conferir de novo').focus();
    await conferirDeNovo();
    expect(document.activeElement).toBe(botao(tela, 'Conferir de novo'));

    await responder(formularios());

    expect(document.activeElement).toBe(tela.querySelector('h1'));
  });

  it('a abertura da página, sem conflito, não fala em conferir o que foi gravado', async () => {
    TestBed.inject(MinhasInscricoesService).listar = () => NEVER;
    const leitura = cenario.abrirSemAtender();
    await assentar(ATE_O_AVISO_MS);

    expect(leitura.estado()).toBe('carregando');
    expect(cenario.fixture.nativeElement.textContent).not.toContain('Conferindo o que foi gravado');
  });
});
