import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type {
  ConvocacaoDaInscricaoDto,
  FormularioDaConvocacaoResumoDto,
} from '@uniplus/shared-data/selecao';

import {
  ABERTO,
  CONVOCACAO,
  CenarioDaConvocacao,
  ENCERRADO,
  OUTRA_CONVOCACAO,
  PEDIDO,
  comEnvio,
} from './convocacao.testing';
import { ConvitesDaInscricaoComponent } from './convites-da-inscricao.component';
import { semEspacos } from './formulario-da-convocacao.page.testing';

const NOME = `1ª chamada, ${CONVOCACAO.nomeDoCurso}`;

const comPedidos = (
  itensComPedidoDeReenvio: number,
  itensAReenviar: number,
  resumo = comEnvio(ABERTO),
): FormularioDaConvocacaoResumoDto => ({ ...resumo, itensComPedidoDeReenvio, itensAReenviar });
const convocacaoCom = (
  ...formularios: FormularioDaConvocacaoResumoDto[]
): ConvocacaoDaInscricaoDto => ({ ...CONVOCACAO, formularios });

describe('os itens pedidos de volta pela análise, nos convites da inscrição', () => {
  let cenario: CenarioDaConvocacao;
  let fixture: ComponentFixture<ConvitesDaInscricaoComponent>;
  let tela: HTMLElement;

  beforeEach(() => {
    cenario = new CenarioDaConvocacao();
    TestBed.configureTestingModule({ providers: [...cenario.provedores(), provideRouter([])] });
    fixture = TestBed.createComponent(ConvitesDaInscricaoComponent);
    tela = fixture.nativeElement as HTMLElement;
    document.body.append(tela);
    fixture.componentRef.setInput('processoId', PEDIDO.processoSeletivoId);
    fixture.componentRef.setInput('destinoDoFoco', document.body);
    fixture.detectChanges();
  });

  afterEach(() => {
    cenario.conferirPedidos();
    tela.remove();
  });

  const receber = async (...convocacoes: ConvocacaoDaInscricaoDto[]): Promise<void> => {
    cenario.pedidoDaLista().flush(convocacoes);
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const links = (): HTMLAnchorElement[] => [...tela.querySelectorAll('a')];
  const linksDoReenvio = (): HTMLAnchorElement[] =>
    links().filter((link) => link.getAttribute('href')?.endsWith('/pedidos-de-reenvio'));
  const avisos = (): string[] => [...tela.querySelectorAll('.alert__title')].map(semEspacos);

  it.each([
    [1, 'A análise pediu o reenvio de 1 item'],
    [3, 'A análise pediu o reenvio de 3 itens'],
  ])('com %i a reenviar, diz quantos são e leva à página', async (quantos, aviso) => {
    await receber(convocacaoCom(comPedidos(4, quantos)));

    expect(avisos()).toEqual([aviso]);
    expect(linksDoReenvio().map(semEspacos)).toEqual([
      `Ver e reenviar os itens pedidos da ${NOME}`,
    ]);
    expect(linksDoReenvio()[0].getAttribute('href')).toBe(
      `/inscricao/${PEDIDO.processoSeletivoId}/convocacoes/${PEDIDO.convocacaoId}/pedidos-de-reenvio`,
    );
  });

  it.each([
    ['aberto', ABERTO],
    ['encerrado', ENCERRADO],
  ])('sem item a reenviar e com o prazo %s, só leva aos pedidos', async (_, resumo) => {
    await receber(convocacaoCom(comPedidos(2, 0, comEnvio(resumo))));

    expect(avisos()).toEqual([]);
    expect(linksDoReenvio().map(semEspacos)).toEqual([`Ver os pedidos de reenvio da ${NOME}`]);
  });

  it.each([
    ['a contagem é zero', comPedidos(0, 0)],
    ['a API não informa a contagem', comEnvio(ABERTO)],
  ])('quando %s, não fala em reenvio', async (_, resumo) => {
    await receber(convocacaoCom(resumo));

    expect(semEspacos(tela)).toContain('Formulário enviado');
    expect(semEspacos(tela)).not.toMatch(/reenvi/i);
  });

  it('o prazo encerrado do formulário não impede o reenvio nem devolve o link do formulário', async () => {
    await receber(convocacaoCom(comPedidos(1, 1, comEnvio(ENCERRADO))));

    expect(linksDoReenvio()).toHaveLength(1);
    expect(links().filter((link) => semEspacos(link).includes('formulário da'))).toEqual([]);
  });

  it('dois formulários da mesma convocação somam os itens num só link', async () => {
    await receber(convocacaoCom(comPedidos(1, 1), { ...comPedidos(3, 2), codigo: 'OUTRO' }));

    expect(avisos()).toEqual(['A análise pediu o reenvio de 3 itens']);
    expect(linksDoReenvio()).toHaveLength(1);
  });

  it('cada convocação tem o seu link, com nome próprio', async () => {
    const formularios = [comPedidos(1, 1)];
    const naOutraModalidade = { ...OUTRA_CONVOCACAO, numeroDaChamada: 1, formularios };
    await receber({ ...CONVOCACAO, formularios }, naOutraModalidade);

    expect(linksDoReenvio().map(semEspacos)).toEqual([
      `Ver e reenviar os itens pedidos da ${NOME}, LB_EP — Escola pública com baixa renda`,
      `Ver e reenviar os itens pedidos da ${NOME}, LI_EP — Escola pública`,
    ]);
    expect(linksDoReenvio()[1].getAttribute('href')).toContain(OUTRA_CONVOCACAO.id);
  });

  it('só lê a lista: os pedidos e o texto deles ficam para a página do reenvio', async () => {
    await receber(convocacaoCom(comPedidos(1, 1)));

    expect(cenario.pedidos).toHaveLength(1);
  });

  it('não apresenta violação de acessibilidade', async () => {
    const soAtendidos = { ...OUTRA_CONVOCACAO, formularios: [comPedidos(1, 0)] };
    await receber(convocacaoCom(comPedidos(1, 1)), soAtendidos);

    expect(linksDoReenvio()).toHaveLength(2);
    const fragmento = { region: { enabled: false }, 'heading-order': { enabled: false } };
    expect((await axe.run(tela, { rules: fragmento })).violations).toEqual([]);
  });
});
