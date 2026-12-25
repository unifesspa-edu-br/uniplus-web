import { HttpTestingController, type TestRequest } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ROTA_DA_BANCA_DA_FASE } from '../bancas.testing';
import {
  LOCAL_DA_FASE,
  assentar,
  clicar,
  escrever,
  provedoresDosDialogos,
  recusar,
  textoDe,
} from '../dialogos.testing';
import type { BancaParaAlterar } from './banca-para-alterar';
import { BancaDialogComponent } from './banca-dialog.component';

const CADASTRAR = `${ROTA_DA_BANCA_DA_FASE}/bancas-cadastradas`;
const ALTERAR = `${ROTA_DA_BANCA_DA_FASE}/cadastro`;
const PREFIXO = 'uniplus.selecao.cadastro_de_bancas.';

const BANCA: BancaParaAlterar = {
  local: LOCAL_DA_FASE,
  dados: { nome: 'Banca da manhã', local: 'Sala 1', periodosDeTrabalho: [] },
  revisao: '"3"',
};

describe('BancaDialogComponent', () => {
  let fixture: ComponentFixture<BancaDialogComponent>;
  let http: HttpTestingController;
  let atualizar: ReturnType<typeof vi.fn<() => void>>;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    atualizar = vi.fn<() => void>();
  });

  afterEach(() => http.verify());

  async function abrir(banca: BancaParaAlterar | null = null, comChamadas = false): Promise<void> {
    fixture = TestBed.createComponent(BancaDialogComponent);
    fixture.componentRef.setInput('analise', LOCAL_DA_FASE);
    fixture.componentRef.setInput('nomeDaAnalise', 'Heteroidentificação');
    fixture.componentRef.setInput('organizadaEmChamadas', comChamadas);
    fixture.componentRef.setInput('banca', banca);
    fixture.componentInstance.atualizar.subscribe(atualizar);
    fixture.componentInstance.aberto.set(true);
    await assentar(fixture);
  }

  const campos = () =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll('input')].map((c) => c.value);

  async function concluir(pedido: TestRequest, corpo: object | null = null): Promise<void> {
    pedido.flush(corpo, { status: 201, statusText: 'Created' });
    await assentar(fixture);
  }

  it('cadastra com o nome, o local e o período digitados', async () => {
    await abrir(null, true);
    await escrever(fixture, 'Nome', 'Banca da tarde');
    await escrever(fixture, 'Local de trabalho', 'Bloco A, sala 3');
    await clicar(fixture, 'Adicionar período');
    await escrever(fixture, 'Número da chamada', '1');
    await escrever(fixture, 'Início', '2027-01-25T14:00');
    await escrever(fixture, 'Término', '2027-01-25T18:00');
    await clicar(fixture, 'Cadastrar');

    const pedido = http.expectOne(CADASTRAR);
    expect(pedido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBeTruthy();
    expect(pedido.request.body).toMatchObject({
      nome: 'Banca da tarde',
      local: 'Bloco A, sala 3',
      periodosDeTrabalho: [{ numeroDaChamada: 1 }],
    });
    const [periodo] = pedido.request.body.periodosDeTrabalho;
    expect(Date.parse(periodo.iniciaEm)).toBe(Date.parse('2027-01-25T14:00:00-03:00'));
    await concluir(pedido, { bancaId: 'nova' });
    expect(fixture.componentInstance.aberto()).toBe(false);
    expect(atualizar).toHaveBeenCalledOnce();
  });

  it('não envia sem o nome e diz o que falta no campo e nos períodos', async () => {
    await abrir(null, true);
    await clicar(fixture, 'Adicionar período');
    await clicar(fixture, 'Cadastrar');

    expect(textoDe(fixture)).toContain('Informe o nome da banca.');
    expect(textoDe(fixture)).toContain('Informe o número da chamada, a partir de 1.');
    expect(textoDe(fixture)).toContain('Informe o início do período.');
    expect(textoDe(fixture)).toContain('Informe o término do período.');
  });

  it('mantém o digitado e marca o campo quando a API recusa', async () => {
    await abrir();
    await escrever(fixture, 'Nome', 'Banca da tarde');
    await clicar(fixture, 'Cadastrar');
    recusar(http.expectOne(CADASTRAR), 422, [`${PREFIXO}nome_acima_do_limite`]);
    await assentar(fixture);

    const nome = (fixture.nativeElement as HTMLElement).querySelector('input');
    expect(nome?.value).toBe('Banca da tarde');
    expect(nome?.getAttribute('aria-invalid')).toBe('true');
    expect(textoDe(fixture)).toContain('Mensagem da API');
    expect(fixture.componentInstance.aberto()).toBe(true);
  });

  it('mostra a recusa dos horários que coincidem e mantém o que foi preenchido', async () => {
    await abrir(BANCA);
    await clicar(fixture, 'Adicionar período');
    await escrever(fixture, 'Início', '2027-01-25T08:00');
    await escrever(fixture, 'Término', '2027-01-25T12:00');
    await clicar(fixture, 'Salvar');
    recusar(http.expectOne(ALTERAR), 422, [`${PREFIXO}integrante_com_horario_coincidente`]);
    await assentar(fixture);

    expect(textoDe(fixture)).toContain('Mensagem da API');
    expect(campos()).toContain('2027-01-25T08:00');
    expect(fixture.componentInstance.aberto()).toBe(true);
  });

  it('repete o mesmo pedido e a mesma chave depois de resposta incerta, mesmo reaberta', async () => {
    await abrir();
    await escrever(fixture, 'Nome', 'Banca da tarde');
    await clicar(fixture, 'Cadastrar');
    const primeiro = http.expectOne(CADASTRAR);
    recusar(primeiro, 503);
    await assentar(fixture);
    fixture.componentInstance.aberto.set(false);
    await assentar(fixture);
    fixture.componentInstance.aberto.set(true);
    await assentar(fixture);

    expect(campos()[0]).toBe('Banca da tarde');
    await clicar(fixture, 'Repetir envio');
    const repetido = http.expectOne(CADASTRAR);
    expect(repetido.request.body).toEqual(primeiro.request.body);
    expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    await concluir(repetido, { bancaId: 'nova' });
  });

  it('altera sobre a revisão lida, com o cadastro atual preenchido', async () => {
    await abrir(BANCA);
    expect(campos()).toEqual(['Banca da manhã', 'Sala 1']);
    await escrever(fixture, 'Local de trabalho', '');
    await clicar(fixture, 'Salvar');

    const pedido = http.expectOne(ALTERAR);
    expect(pedido.request.headers.get('If-Match')).toBe('"3"');
    expect(pedido.request.body).toEqual({
      nome: 'Banca da manhã',
      local: null,
      periodosDeTrabalho: [],
    });
    await concluir(pedido);
    expect(fixture.componentInstance.aberto()).toBe(false);
  });

  it('não sobrescreve o cadastro que mudou: mantém o digitado e a revisão antiga', async () => {
    await abrir(BANCA);
    await escrever(fixture, 'Nome', 'Banca da noite');
    await clicar(fixture, 'Salvar');
    recusar(http.expectOne(ALTERAR), 412, [`${PREFIXO}desatualizado`]);
    await assentar(fixture);
    expect(atualizar).toHaveBeenCalledOnce();

    fixture.componentRef.setInput('banca', { ...BANCA, revisao: '"4"' });
    await assentar(fixture);

    expect(campos()[0]).toBe('Banca da noite');
    expect(textoDe(fixture)).toContain('Feche a janela e abra de novo');
    expect(textoDe(fixture)).toContain('O que você digitou aqui não será mantido.');
  });

  it('associa ao período o aviso de que ele ficou fora do cronograma', async () => {
    const faixa = { iniciaEm: '2027-02-10T12:00:00Z', terminaEm: '2027-02-10T16:00:00Z' };
    const periodos = [{ numeroDaChamada: 1, ...faixa }];
    await abrir({ ...BANCA, dados: { ...BANCA.dados, periodosDeTrabalho: periodos } }, true);
    fixture.componentRef.setInput('cronograma', { inicio: null, fim: '2027-01-29T21:00:00Z' });
    await assentar(fixture);

    const linha = fixture.nativeElement.querySelector('.periodos__item') as HTMLElement;
    const aviso = linha.querySelector('[role="status"] p') as HTMLElement;
    expect(aviso.textContent).toContain(
      'Fora do período permitido pelo cronograma: até 29/01/2027',
    );
    expect(linha.getAttribute('aria-describedby')).toBe(aviso.id);
  });

  it('marca o período que a API recusou, e não os outros', async () => {
    const faixa = { iniciaEm: '2027-02-10T12:00:00Z', terminaEm: '2027-02-10T16:00:00Z' };
    const periodos = [{ numeroDaChamada: 1, ...faixa }];
    await abrir({ ...BANCA, dados: { ...BANCA.dados, periodosDeTrabalho: periodos } }, true);
    await clicar(fixture, 'Salvar');
    const mensagem = 'O período está fora do cronograma.';
    const code = `${PREFIXO}periodo_de_trabalho_fora_do_cronograma`;
    http.expectOne(ALTERAR).flush(
      {
        type: 'about:blank',
        title: 'Período inválido',
        status: 422,
        code,
        traceId: '00',
        errors: [{ field: 'periodosDeTrabalho[0]', code, message: mensagem }],
      },
      {
        status: 422,
        statusText: 'Unprocessable Entity',
        headers: { 'content-type': 'application/problem+json' },
      },
    );
    await assentar(fixture);

    const linhas = fixture.nativeElement.querySelectorAll('.periodos__item');
    expect(linhas[0].querySelector('.field__error')?.textContent).toBe(mensagem);
    expect(linhas[0].getAttribute('aria-describedby')).toContain('-recusa-0');
  });

  it('põe o foco no período adicionado e volta ao botão de adicionar ao remover', async () => {
    await abrir();
    document.body.appendChild(fixture.nativeElement);
    await clicar(fixture, 'Adicionar período');
    expect(document.activeElement?.closest('.periodos__item')).not.toBeNull();

    await clicar(fixture, 'Remover período 1');
    expect(document.activeElement?.textContent?.trim()).toBe('Adicionar período');
    fixture.nativeElement.remove();
  });
});
