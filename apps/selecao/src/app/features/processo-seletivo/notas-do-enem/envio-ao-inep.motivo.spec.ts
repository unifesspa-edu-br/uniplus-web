import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { NotasDoEnemPage } from './notas-do-enem.page';
import { envioAoInep } from './envios-ao-inep.testing';
import {
  ROTA_EDICAO,
  abrirTela,
  escolherEdicao,
  providersDaTela,
  tick,
  type TelaAberta,
} from './notas-do-enem.testing';

describe('Motivo da indisponibilidade do envio', () => {
  let controller: HttpTestingController;
  let tela: TelaAberta;
  const botao = (): HTMLButtonElement => {
    const elemento = tela.host.querySelector<HTMLButtonElement>(
      'sel-envio-ao-inep button.btn--primary',
    );
    if (elemento === null) throw new Error('Botão de envio não encontrado.');
    return elemento;
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({ imports: [NotasDoEnemPage], providers: providersDaTela() });
    controller = TestBed.inject(HttpTestingController);
    tela = await abrirTela(controller);
  });
  afterEach(() => controller.verify());

  it('apresenta a descrição visível e permite foco sem edição', () => {
    const controle = botao();
    const id = controle.getAttribute('aria-describedby');
    const motivo = tela.host.querySelector<HTMLElement>(`#${id}`);
    expect(motivo?.closest('.field__hint')).not.toBeNull();
    expect(motivo?.closest('.sr-only')).toBeNull();
    expect(document.querySelectorAll(`#${id}`)).toHaveLength(1);
    expect(controle.tabIndex).toBe(0);
    controle.focus();
    expect(document.activeElement).toBe(controle);
  });

  it('remove a descrição ao escolher a edição', async () => {
    await escolherEdicao(controller, tela, 'envio');
    expect(botao().getAttribute('aria-disabled')).toBeNull();
    expect(botao().getAttribute('aria-describedby')).toBeNull();
    expect(tela.host.querySelector('#notas-envio-motivo')).toBeNull();
  });

  it('descreve a geração e impede outro pedido até a resposta', async () => {
    await escolherEdicao(controller, tela, 'envio');
    botao().click();
    const pedido = controller.expectOne(`${ROTA_EDICAO}/envios-ao-inep`);
    tela.fixture.detectChanges();
    verificarGeracao();
    botao().click();
    controller.expectNone((requisicao) => requisicao.method === 'POST');
    pedido.flush(envioAoInep());
    await tick();
    controller.expectOne(`${ROTA_EDICAO}/envios-ao-inep`).flush([]);
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();
    verificarConclusao();
  });

  function verificarGeracao(): void {
    const controle = botao();
    const motivo = tela.host.querySelector<HTMLElement>('#notas-envio-andamento');
    expect(controle.getAttribute('aria-disabled')).toBe('true');
    expect(controle.disabled).toBe(false);
    expect(controle.getAttribute('aria-describedby')).toBe('notas-envio-andamento');
    expect(motivo?.textContent?.trim()).toBe('Aguarde a geração do envio ao INEP terminar.');
    expect(motivo?.closest('.field__hint')).not.toBeNull();
    expect(motivo?.closest('.sr-only')).toBeNull();
    expect(document.querySelectorAll('#notas-envio-andamento')).toHaveLength(1);
  }

  function verificarConclusao(): void {
    expect(botao().getAttribute('aria-disabled')).toBeNull();
    expect(botao().getAttribute('aria-describedby')).toBeNull();
    expect(tela.host.querySelector('#notas-envio-andamento')).toBeNull();
  }

  it('não apresenta violações de acessibilidade no estado indisponível', async () => {
    const secao = tela.host.querySelector<HTMLElement>('sel-envio-ao-inep');
    if (secao === null) throw new Error('Seção de envio não encontrada.');
    const resultado = await axe.run(secao, { rules: { region: { enabled: false } } });
    expect(resultado.violations).toEqual([]);
  });
});
