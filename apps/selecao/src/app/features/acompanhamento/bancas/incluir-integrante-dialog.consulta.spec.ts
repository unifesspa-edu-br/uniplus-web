import { HttpTestingController } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA } from '@uniplus/shared-core/http';
import type { LocalDaBanca } from '@uniplus/shared-data/selecao';

import {
  BANCA_DA_ETAPA,
  ETAPA,
  ROTA_DA_BANCA_DA_ETAPA,
  ROTA_DA_BANCA_DA_FASE,
} from './bancas.testing';
import {
  CONTA_ENCONTRADA,
  CPF_FICTICIO,
  CPF_FICTICIO_COM_MASCARA,
  LOCAL_DA_FASE,
  assentar,
  clicar,
  escrever,
  textoDe,
} from './dialogos.testing';
import {
  CPF_DIGITADO,
  ROTA_DA_CONSULTA,
  abrirDialogoDeInclusao,
  botaoDeConsultar,
  botaoDeIncluir,
  campoDoCpf as campoDoCpfDe,
  consultarComSucesso,
  cpfForaDoNavegador,
  espiarOConsole,
  pedirConsulta,
  violacoesDeAcessibilidade,
  type DialogoDeInclusao,
} from './incluir-integrante-dialog.testing';

const ROTA = `${ROTA_DA_BANCA_DA_FASE}/designacoes`;
const LOCAL_DA_ETAPA: LocalDaBanca = { ...LOCAL_DA_FASE, etapaId: ETAPA, bancaId: BANCA_DA_ETAPA };
const OUTRO_CPF = '11144477735';

describe('IncluirIntegranteDialogComponent: consulta da conta pelo CPF', () => {
  let fixture: DialogoDeInclusao;
  let http: HttpTestingController;

  const campoDoCpf = () => campoDoCpfDe(fixture);
  const pedir = (cpf?: string) => pedirConsulta(fixture, cpf);
  const consultar = () => consultarComSucesso(fixture, http);
  const mudarOCpf = () => escrever(fixture, CPF_DIGITADO, OUTRO_CPF);

  beforeEach(async () => {
    ({ fixture, http } = await abrirDialogoDeInclusao());
  });

  afterEach(() => http.verify());

  it('envia só o CPF no corpo, sem chave de idempotência e sem o CPF na rota', async () => {
    await pedir(CPF_FICTICIO_COM_MASCARA);
    const req = http.expectOne(ROTA_DA_CONSULTA);

    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ cpf: CPF_FICTICIO });
    expect(req.request.headers.has('Idempotency-Key')).toBe(false);
    expect(req.request.urlWithParams).not.toContain(CPF_FICTICIO);
    expect(req.request.context.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
    req.flush(CONTA_ENCONTRADA);
  });

  it('mostra o nome e o CPF da conta encontrada e anuncia a conta para leitor de tela', async () => {
    await consultar();

    expect(textoDe(fixture)).toContain('Conta encontrada');
    expect(textoDe(fixture)).toContain('Fernanda Teste');
    expect(textoDe(fixture)).toContain(CPF_FICTICIO_COM_MASCARA);
    const anuncio = (fixture.nativeElement as HTMLElement).querySelector('[role="status"]');
    expect(anuncio?.textContent).toBe('Conta encontrada: Fernanda Teste');
  });

  it('anuncia a consulta em andamento e marca o botão como ocupado', async () => {
    await pedir();

    expect(botaoDeConsultar(fixture)?.getAttribute('aria-busy')).toBe('true');
    expect(textoDe(fixture)).toContain('Consultando a conta…');
    http.expectOne(ROTA_DA_CONSULTA).flush(CONTA_ENCONTRADA);
  });

  it('marca o botão de incluir como ocupado enquanto a consulta corre, e o libera depois', async () => {
    await pedir();

    expect(botaoDeIncluir(fixture)?.getAttribute('aria-disabled')).toBe('true');
    expect(botaoDeIncluir(fixture)?.getAttribute('aria-busy')).toBe('true');
    http.expectOne(ROTA_DA_CONSULTA).flush(CONTA_ENCONTRADA);
    await assentar(fixture);
    expect(botaoDeIncluir(fixture)?.getAttribute('aria-disabled')).toBeNull();
  });

  it('consulta pelo Enter no campo, sem enviar a inclusão', async () => {
    await escrever(fixture, CPF_DIGITADO, CPF_FICTICIO);

    campoDoCpf().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await assentar(fixture);

    http.expectOne(ROTA_DA_CONSULTA).flush(CONTA_ENCONTRADA);
    http.expectNone(ROTA);
  });

  it('usa a rota da etapa na banca da etapa', async () => {
    fixture.componentRef.setInput('local', LOCAL_DA_ETAPA);
    await assentar(fixture);

    await pedir();

    http.expectOne(`${ROTA_DA_BANCA_DA_ETAPA}/consulta-de-conta`).flush(CONTA_ENCONTRADA);
  });

  it('não consulta com o CPF vazio e diz o que falta junto do campo', async () => {
    await clicar(fixture, 'Consultar conta');

    http.expectNone(ROTA_DA_CONSULTA);
    expect(textoDe(fixture)).toContain('Informe o CPF da pessoa.');
    expect(campoDoCpf().getAttribute('aria-invalid')).toBe('true');
  });

  it('não consulta com CPF de dígitos verificadores errados', async () => {
    await pedir('52998224726');

    http.expectNone(ROTA_DA_CONSULTA);
    expect(textoDe(fixture)).toContain('Informe um CPF válido.');
  });

  it('descarta a conta quando o CPF muda depois da consulta', async () => {
    await consultar();

    await mudarOCpf();
    await clicar(fixture, 'Incluir pessoa');

    expect(textoDe(fixture)).not.toContain('Fernanda Teste');
    http.expectNone(ROTA);
    expect(textoDe(fixture)).toContain('Consulte a conta pelo CPF antes de incluir.');
  });

  it('descarta a resposta de uma consulta cujo CPF mudou antes da resposta chegar', async () => {
    await pedir();
    const antiga = http.expectOne(ROTA_DA_CONSULTA);

    await mudarOCpf();
    antiga.flush(CONTA_ENCONTRADA);
    await assentar(fixture);

    expect(textoDe(fixture)).not.toContain('Fernanda Teste');
    expect(textoDe(fixture)).not.toContain('Consultando a conta…');
  });

  it('limpa o CPF e a conta ao fechar o diálogo', async () => {
    await consultar();

    fixture.componentInstance.aberto.set(false);
    await assentar(fixture);
    fixture.componentInstance.aberto.set(true);
    await assentar(fixture);

    expect(campoDoCpf().value).toBe('');
    expect(textoDe(fixture)).not.toContain('Fernanda Teste');
  });

  it('limpa o CPF e a conta ao trocar de banca', async () => {
    await consultar();

    fixture.componentRef.setInput('local', LOCAL_DA_ETAPA);
    await assentar(fixture);

    expect(campoDoCpf().value).toBe('');
    expect(textoDe(fixture)).not.toContain('Fernanda Teste');
  });

  it('não grava o CPF em armazenamento do navegador nem no console', async () => {
    const espioes = espiarOConsole();

    await consultar();

    expect(cpfForaDoNavegador(espioes)).toBe(true);
  });

  it('não apresenta violação de acessibilidade com a conta encontrada', async () => {
    await consultar();

    expect(await violacoesDeAcessibilidade(fixture)).toEqual([]);
  });
});
