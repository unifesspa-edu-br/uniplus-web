import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { composicao, designacao, PRESIDENCIA, ROTA_DA_BANCA_DA_FASE } from '../bancas.testing';
import type { AnaliseDasBancasComponent } from './analise-das-bancas.component';
import {
  botaoDoPainel,
  IDENTIFICACAO,
  montarPainel,
  prepararPainel,
  textoDe,
} from './analise-das-bancas.testing';

const ACOES = [
  'Cadastrar banca em Homologação das inscrições',
  `Alterar dados da banca ${IDENTIFICACAO.nome}`,
  `Encerrar banca ${IDENTIFICACAO.nome}`,
];

describe('AnaliseDasBancasComponent — teclado e leitor de tela', () => {
  let fixture: ComponentFixture<AnaliseDasBancasComponent>;
  let raiz: HTMLElement;

  const assentar = async (): Promise<void> => {
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const titulo = () => raiz.querySelector('sel-banca-do-processo button') as HTMLButtonElement;
  const violacoes = async () =>
    (
      await axe.run(raiz, {
        rules: { region: { enabled: false }, 'color-contrast': { enabled: false } },
      })
    ).violations;
  const titulos = () =>
    [...raiz.querySelectorAll('h1, h2, h3, h4, h5, h6')].map((h) => `${h.tagName} ${textoDe(h)}`);
  const pedidoDaComposicao = () =>
    TestBed.inject(HttpTestingController).expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`);

  async function abrirComposicao(): Promise<void> {
    titulo().focus();
    titulo().click();
    pedidoDaComposicao().flush(composicao([designacao({ designacaoId: 'd1', ...PRESIDENCIA })]));
    await assentar();
  }

  beforeEach(async () => {
    prepararPainel();
    fixture = await montarPainel();
    raiz = fixture.nativeElement as HTMLElement;
    document.body.appendChild(raiz);
  });

  afterEach(() => {
    raiz.remove();
    TestBed.inject(HttpTestingController).verify();
  });

  it('não apresenta violações com a composição fechada', async () => {
    expect(await violacoes()).toEqual([]);
  });

  it('organiza os títulos em análise, regras do edital e banca', () => {
    expect(titulos()).toEqual([
      'H3 Homologação das inscrições',
      'H4 Regras do edital',
      'H4 Lista de conferência',
      `H4 ${IDENTIFICACAO.nome} (fechada)`,
    ]);
  });

  it('põe o título da banca antes das ações dela, com todos os botões visíveis e tabuláveis', () => {
    const botoes = [...raiz.querySelectorAll('button')];

    expect(botoes.map(textoDe)).toEqual([
      'Escolher lista de Homologação das inscrições',
      `${IDENTIFICACAO.nome} (fechada)`,
      ACOES[1],
      ACOES[2],
      ACOES[0],
    ]);
    expect(botoes.every((botao) => botao.type === 'button' && botao.tabIndex === 0)).toBe(true);
    expect(botoes.filter((botao) => botao.closest('[hidden]'))).toEqual([]);
  });

  it('mantém o foco no botão de cada ação acionada', () => {
    for (const nome of ACOES) {
      const botao = botaoDoPainel(raiz, nome) as HTMLButtonElement;
      botao.focus();
      botao.click();
      fixture.detectChanges();

      expect(document.activeElement).toBe(botao);
    }
  });

  it('mostra os dados da banca com a composição fechada', () => {
    const dados = raiz.querySelector('sel-banca-do-processo sel-dados-da-banca') as HTMLElement;

    expect(dados.closest('[hidden]')).toBeNull();
    expect(titulo().getAttribute('aria-expanded')).toBe('false');
  });

  it('abre a composição sem tirar o foco do título, com a tabela nomeada e sem violações', async () => {
    await abrirComposicao();

    expect(document.activeElement).toBe(titulo());
    expect(titulo().getAttribute('aria-expanded')).toBe('true');
    expect(textoDe(raiz.querySelector('table caption') as Element)).toContain(IDENTIFICACAO.nome);
    expect(await violacoes()).toEqual([]);
  });

  it('volta ao título da banca, e não a uma ação dela, depois de ler de novo a composição', async () => {
    titulo().click();
    pedidoDaComposicao().flush(
      { type: 'about:blank', title: 'Falha', status: 500 },
      {
        status: 500,
        statusText: 'Server Error',
        headers: { 'content-type': 'application/problem+json' },
      },
    );
    await assentar();
    const nova = botaoDoPainel(raiz, 'Tentar novamente') as HTMLButtonElement;
    nova.focus();
    nova.click();
    const pedido = pedidoDaComposicao();
    // A resposta só chega depois de a tela mostrar que a nova leitura está em curso, como na rede.
    await assentar();
    pedido.flush(composicao());
    await assentar();
    await assentar();

    expect(document.activeElement).toBe(titulo());
  });
});
