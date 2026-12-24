import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FormularioDaConvocacaoResumoDto } from '@uniplus/shared-data/selecao';

import { campoDe, passos } from '../formulario/inscricao-do-candidato.page.testing';
import {
  ABERTO,
  CenarioDaConvocacao,
  ENCERRADO,
  NAO_ABERTO,
  OUTRA_CONVOCACAO,
  PEDIDO,
  comEnderecoSoNaModalidade,
  comEnvio,
  formularioAberto,
} from './convocacao.testing';
import { FormularioDaConvocacaoPage } from './formulario-da-convocacao.page';
import { LeituraDaConvocacao } from './leitura-da-convocacao';

const SEM_RESPOSTA = 'O servidor não está respondendo no momento. Tente de novo em alguns minutos.';

describe('FormularioDaConvocacaoPage', () => {
  let cenario: CenarioDaConvocacao;
  let fixture: ComponentFixture<FormularioDaConvocacaoPage>;
  let tela: HTMLElement;

  beforeEach(() => {
    cenario = new CenarioDaConvocacao();
    TestBed.configureTestingModule({ providers: [...cenario.provedores(), provideRouter([])] });
    fixture = TestBed.createComponent(FormularioDaConvocacaoPage);
    tela = fixture.nativeElement as HTMLElement;
    document.body.append(tela);
    fixture.componentRef.setInput('processoId', PEDIDO.processoSeletivoId);
    fixture.componentRef.setInput('convocacaoId', PEDIDO.convocacaoId);
    fixture.componentRef.setInput('codigo', PEDIDO.formularioCodigo);
    fixture.detectChanges();
  });

  afterEach(() => {
    cenario.conferirPedidos();
    tela.remove();
  });

  const texto = (elemento: Element | null | undefined = tela): string =>
    elemento?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  const formulario = (): Element | null => tela.querySelector('insc-formulario-do-candidato');
  const botao = (nome: string): HTMLButtonElement | undefined =>
    [...tela.querySelectorAll('button')].find((b) => texto(b) === nome);
  const linkDasInscricoes = (): HTMLAnchorElement | null =>
    tela.querySelector('a[href="/inscricao"]');
  const aviso = (): Element | null => tela.querySelector('.alert');
  const abrirCom = (resumo: FormularioDaConvocacaoResumoDto): void => {
    cenario.responder(formularioAberto({ resumo }));
    fixture.detectChanges();
  };
  const nomesDosPassos = (): string =>
    passos(tela)
      .map((b) => texto(b))
      .join(' | ');
  const irAoPasso = (nome: string): void => {
    const passo = passos(tela).find((b) => texto(b).includes(nome));
    if (!passo) throw new Error(`Passo ${nome} não encontrado`);
    passo.click();
    fixture.detectChanges();
  };

  it('enquanto lê, diz que está carregando', () => {
    expect(texto(tela.querySelector('[role="status"][aria-busy="true"]'))).toBe(
      'Carregando o formulário...',
    );
    cenario.responder();
  });

  it('mostra a chamada, o curso e a modalidade da convocação', () => {
    abrirCom(ABERTO);

    expect([...tela.querySelectorAll('dt')].map((dt) => texto(dt))).toEqual([
      'Formulário',
      'Chamada',
      'Curso',
      'Modalidade',
    ]);
    expect([...tela.querySelectorAll('dd')].map((dd) => texto(dd))).toEqual([
      'Habilitação',
      '1ª chamada',
      'Física, licenciatura, Marabá, noturno',
      'LB_EP — Escola pública com baixa renda',
    ]);
  });

  it('com o prazo aberto, abre o formulário com as respostas e os termos já gravados', () => {
    abrirCom(ABERTO);

    expect(texto(aviso())).toContain('O prazo de envio está aberto');
    expect(campoDe(tela, 'DATA_NASCIMENTO').value).toBe('1970-02-02');
    irAoPasso('Revisão');
    expect(tela.querySelector<HTMLInputElement>('input[type="checkbox"]')?.checked).toBe(true);
  });

  it('relido depois do adiamento de 3 para 4 de fevereiro, mostra só o dia 4', () => {
    abrirCom({ ...ABERTO, fimDoEnvio: '2027-02-03T21:00:00Z' });
    expect(texto(aviso())).toContain('03/02/2027');

    fixture.debugElement.injector.get(LeituraDaConvocacao).abrir(PEDIDO);
    fixture.detectChanges();
    abrirCom(ABERTO);

    expect(texto(aviso())).toContain('04/02/2027');
    expect(texto(tela)).not.toContain('03/02/2027');
  });

  it('abrir só lê: nenhum pedido cria inscrição nem grava', () => {
    abrirCom(ABERTO);

    expect(cenario.pedidos.map((p) => p.method)).toEqual(['GET', 'GET']);
    expect(cenario.pedidos.every((p) => p.url.includes('/inscricao/convocacoes'))).toBe(true);
  });

  it('com o prazo aberto, oferece enviar só na última seção', () => {
    abrirCom(ABERTO);
    const enviar = (): boolean =>
      [...tela.querySelectorAll('button')].some((b) => texto(b) === 'Enviar formulário');
    expect(enviar()).toBe(false);

    irAoPasso('Revisão');
    expect(enviar()).toBe(true);
  });

  it('o que a API já sabe decide o que o formulário pergunta', () => {
    const formularioDeQuemTemBaixaRenda = comEnderecoSoNaModalidade('LB_EP');
    cenario.responder(formularioAberto({ formulario: formularioDeQuemTemBaixaRenda }));
    fixture.detectChanges();

    expect(nomesDosPassos()).toContain('Endereço');
  });

  it('a pergunta de outra modalidade não aparece', () => {
    const formularioDeOutraModalidade = comEnderecoSoNaModalidade('LI_EP');
    cenario.responder(formularioAberto({ formulario: formularioDeOutraModalidade }));
    fixture.detectChanges();

    expect(nomesDosPassos()).toContain('Revisão');
    expect(nomesDosPassos()).not.toContain('Endereço');
  });

  it('o CPF da própria pessoa abre mascarado, e mostrá-lo não faz pedido à API', () => {
    abrirCom(ABERTO);
    const cpf = campoDe(tela, 'CPF');
    expect(cpf.value).toBe('***.598.363-**');
    expect(cpf.readOnly).toBe(true);

    tela.querySelector<HTMLButtonElement>('button[aria-label="Mostrar CPF"]')?.click();
    fixture.detectChanges();

    expect(campoDe(tela, 'CPF').value).toBe('699.598.363-71');
    expect(cenario.pedidos).toHaveLength(2);
  });

  it('enviado com o prazo aberto, diz o envio e mantém o formulário', () => {
    abrirCom(comEnvio(ABERTO));

    expect(texto(aviso())).toContain('Formulário enviado');
    expect(formulario()).not.toBeNull();
    expect(linkDasInscricoes()).toBeNull();
  });

  it.each([
    ['não aberto', NAO_ABERTO, 'O prazo de envio ainda não começou'],
    ['encerrado e enviado', comEnvio(ENCERRADO), 'Formulário enviado'],
    ['encerrado sem envio', ENCERRADO, 'O prazo terminou e o formulário não foi enviado'],
  ])('com o prazo %s, explica e não mostra o formulário', (_, resumo, titulo) => {
    abrirCom(resumo);

    expect(texto(aviso())).toContain(titulo);
    expect(formulario()).toBeNull();
    expect(tela.querySelector('input, select, textarea')).toBeNull();
    expect(linkDasInscricoes()).not.toBeNull();
  });

  it('vale o prazo que a API informa, ainda que o relógio do aparelho diga outra coisa', () => {
    cenario.agora = new Date('2030-01-01T00:00:00Z');
    abrirCom(ABERTO);

    expect(formulario()).not.toBeNull();
  });

  it('a convocação inexistente mostra o título da API e o caminho de volta, sem nova tentativa', () => {
    cenario.recusar(404, 'Esta convocação não é da sua inscrição neste processo seletivo.');
    fixture.detectChanges();

    expect(texto(aviso()?.querySelector('.alert__title') ?? null)).toBe(
      'Esta convocação não é da sua inscrição neste processo seletivo.',
    );
    expect(linkDasInscricoes()?.textContent).toBe('Ver minhas inscrições');
    expect(botao('Tentar novamente')).toBeUndefined();
  });

  it('a falha com erro da API mostra só o título dela', () => {
    cenario.recusar(422, 'A inscrição foi cancelada.');
    fixture.detectChanges();

    expect(texto(tela.querySelector('[role="alert"]'))).toBe('A inscrição foi cancelada.');
  });

  it('a falha sem resposta mostra a mensagem padrão, e tentar de novo abre o formulário', async () => {
    cenario.pedidoDoFormulario().error(new ProgressEvent('error'));
    cenario.pedidoDaLista().error(new ProgressEvent('error'));
    fixture.detectChanges();
    expect(texto(tela.querySelector('[role="alert"]'))).toBe(SEM_RESPOSTA);

    botao('Tentar novamente')?.click();
    fixture.detectChanges();
    abrirCom(ABERTO);
    await fixture.whenStable();

    expect(formulario()).not.toBeNull();
    expect(aviso()?.getAttribute('class')).not.toContain('danger');
    expect(document.activeElement).toBe(tela.querySelector('h1'));
  });

  it('ao chegar, o foco vai ao título e a situação é anunciada ao leitor de tela', () => {
    expect(document.activeElement).toBe(tela.querySelector('h1'));
    expect(texto(tela.querySelector('h1'))).toBe('Formulário da convocação');

    abrirCom(ENCERRADO);

    expect(texto(tela.querySelector('ui-regiao-de-aviso[aria-live="polite"]'))).toMatch(
      /^O prazo terminou e o formulário não foi enviado\. O prazo de envio/,
    );
  });

  describe('com itens pedidos de volta', () => {
    const LINK = 'a[href$="/pedidos-de-reenvio"]';
    const avisoDoReenvio = (): Element | undefined =>
      [...tela.querySelectorAll('.alert')].find((a) =>
        texto(a.querySelector('.alert__title')).startsWith('Há itens para corrigir'),
      );
    const anunciado = (): string =>
      texto(tela.querySelector('ui-regiao-de-aviso[aria-live="polite"]'));

    it('diz até quando corrigir, anuncia e leva aos pedidos', async () => {
      abrirCom({ ...comEnvio(ABERTO), itensComPedidoDeReenvio: 2, itensAReenviar: 1 });
      cenario.pedidoDosPedidos().flush({ pedidos: [], pareceresPreliminares: [] });

      expect(texto(avisoDoReenvio())).toContain(
        'Corrija os itens pedidos neste formulário e envie de novo até 04/02/2027, 18:00, horário de Belém.',
      );
      expect(texto(tela.querySelector(LINK))).toBe('Ver os pedidos de reenvio');
      expect(tela.querySelector(LINK)?.getAttribute('href')).toBe(
        `/inscricao/${PEDIDO.processoSeletivoId}/convocacoes/${PEDIDO.convocacaoId}/pedidos-de-reenvio`,
      );
      expect(anunciado()).toMatch(/^Formulário enviado\. .* Há itens para corrigir\.$/);
      const { violations } = await axe.run(tela, { rules: { region: { enabled: false } } });
      expect(violations).toEqual([]);
    });

    it('com o envio impedido, diz o impedimento sem tirar o rascunho nem o envio', () => {
      const mensagem = 'O seu cadastro está em análise.';
      const impedimentosDoEnvio = [{ codigo: 'uniplus.selecao.um', mensagem }];
      abrirCom({ ...comEnvio(ABERTO), itensAReenviar: 1, impedimentosDoEnvio });
      cenario.pedidoDosPedidos().flush({ pedidos: [], pareceresPreliminares: [] });

      expect(texto(avisoDoReenvio())).toContain(mensagem);
      expect(texto(avisoDoReenvio())).not.toContain('envie de novo até');
      expect(anunciado()).toContain(`Há itens para corrigir. ${mensagem}`);
      expect(formulario()).not.toBeNull();
    });

    it('sem item a corrigir, não avisa', () => {
      abrirCom({ ...comEnvio(ABERTO), itensComPedidoDeReenvio: 2, itensAReenviar: 0 });

      expect(formulario()).not.toBeNull();
      expect(avisoDoReenvio()).toBeUndefined();
      expect(anunciado()).not.toContain('para corrigir');
    });
  });

  it('ir para outra convocação lê de novo e devolve o foco ao título', () => {
    abrirCom(ABERTO);
    campoDe(tela, 'DATA_NASCIMENTO').focus();

    fixture.componentRef.setInput('convocacaoId', OUTRA_CONVOCACAO.id);
    fixture.detectChanges();
    expect(formulario()).toBeNull();
    cenario.responder(formularioAberto({ resumo: NAO_ABERTO }), OUTRA_CONVOCACAO.id);
    fixture.detectChanges();

    expect(texto()).toContain('2ª chamada');
    expect(texto(aviso())).toContain('O prazo de envio ainda não começou');
    expect(document.activeElement).toBe(tela.querySelector('h1'));
  });

  it.each([
    ['aberto', ABERTO],
    ['encerrado', ENCERRADO],
  ])('não apresenta violação de acessibilidade com o prazo %s', async (_, resumo) => {
    abrirCom(resumo);

    const { violations } = await axe.run(tela, { rules: { region: { enabled: false } } });
    expect(violations).toEqual([]);
  });
});
