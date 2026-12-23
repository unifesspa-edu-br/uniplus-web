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

describe('os itens pedidos de volta, nos convites da inscrição', () => {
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
    [1, 'Há 1 item para corrigir no formulário'],
    [3, 'Há 3 itens para corrigir no formulário'],
  ])('com %i a corrigir, diz quantos são e leva à página', async (quantos, aviso) => {
    await receber(convocacaoCom(comPedidos(4, quantos)));

    expect(avisos()).toEqual([aviso]);
    expect(linksDoReenvio().map(semEspacos)).toEqual([`Ver os pedidos de reenvio da ${NOME}`]);
    expect(linksDoReenvio()[0].getAttribute('href')).toBe(
      `/inscricao/${PEDIDO.processoSeletivoId}/convocacoes/${PEDIDO.convocacaoId}/pedidos-de-reenvio`,
    );
  });

  it.each([
    ['aberto', ABERTO],
    ['encerrado', ENCERRADO],
  ])('sem item a corrigir e com o prazo %s, só leva aos pedidos', async (_, resumo) => {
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
    expect(semEspacos(tela)).not.toMatch(/reenvi|para corrigir/i);
  });

  it('o prazo encerrado do formulário não tira o aviso nem devolve o link do formulário', async () => {
    await receber(convocacaoCom(comPedidos(1, 1, comEnvio(ENCERRADO))));

    expect(linksDoReenvio()).toHaveLength(1);
    expect(links().filter((link) => semEspacos(link).includes('formulário da'))).toEqual([]);
  });

  it('dois formulários da mesma convocação somam os itens num só link', async () => {
    await receber(convocacaoCom(comPedidos(1, 1), { ...comPedidos(3, 2), codigo: 'OUTRO' }));

    expect(avisos()).toEqual(['Há 3 itens para corrigir no formulário']);
    expect(linksDoReenvio()).toHaveLength(1);
  });

  it('cada convocação tem o seu link, com nome próprio', async () => {
    const formularios = [comPedidos(1, 1)];
    const naOutraModalidade = { ...OUTRA_CONVOCACAO, numeroDaChamada: 1, formularios };
    await receber({ ...CONVOCACAO, formularios }, naOutraModalidade);

    expect(linksDoReenvio().map(semEspacos)).toEqual([
      `Ver os pedidos de reenvio da ${NOME}, LB_EP — Escola pública com baixa renda`,
      `Ver os pedidos de reenvio da ${NOME}, LI_EP — Escola pública`,
    ]);
    expect(linksDoReenvio()[1].getAttribute('href')).toContain(OUTRA_CONVOCACAO.id);
  });

  it.each([
    ['sem pedido', comPedidos(0, 0), 'Ver o parecer preliminar'],
    ['com pedido', comPedidos(1, 1), 'Ver os pedidos de reenvio e o parecer preliminar'],
  ])('com parecer preliminar e %s, um só link leva à página', async (_, resumo, acao) => {
    await receber({ ...convocacaoCom(resumo), temParecerPreliminar: true });

    expect(linksDoReenvio().map(semEspacos)).toEqual([`${acao} da ${NOME}`]);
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
