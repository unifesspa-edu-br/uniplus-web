import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { envioAoInep, parteDoEnvio } from './envios-ao-inep.testing';
import { NotasDoEnemPage } from './notas-do-enem.page';
import {
  ROTA_EDICAO,
  TODAS_AS_CAPACIDADES,
  abrirTela,
  capacidadesDaTela,
  escolherEdicao,
  providersDaTela,
  selecionarEdicao,
  tick,
  type TelaAberta,
} from './notas-do-enem.testing';

const ENVIO = envioAoInep({ partes: [parteDoEnvio(1), parteDoEnvio(2)] });
const ROTA = `${ROTA_EDICAO}/envios-ao-inep/${ENVIO.id}/partes/1/arquivo`;

describe('Motivo da baixa das partes', () => {
  let controller: HttpTestingController;
  let tela: TelaAberta;
  const botoes = () =>
    Array.from(tela.host.querySelectorAll<HTMLButtonElement>('sel-partes-do-envio button'));
  const partes = () => {
    const elemento = tela.host.querySelector<HTMLElement>('sel-partes-do-envio');
    if (!elemento) throw new Error('Partes não encontradas.');
    return elemento;
  };
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [NotasDoEnemPage], providers: providersDaTela() });
    controller = TestBed.inject(HttpTestingController);
  });
  afterEach(() => {
    controller.verify();
    capacidadesDaTela.set(TODAS_AS_CAPACIDADES);
  });
  async function abrir(consultar: boolean): Promise<void> {
    capacidadesDaTela.set(TODAS_AS_CAPACIDADES);
    tela = await abrirTela(controller);
    capacidadesDaTela.set({ ...TODAS_AS_CAPACIDADES, consultarEnviosDoInep: consultar });
    if (consultar) await escolherEdicao(controller, tela, 'envio', '2025', [ENVIO]);
    else await gerar();
  }
  async function gerar(): Promise<void> {
    selecionarEdicao(tela.host, 'envio', '2025');
    tela.fixture.detectChanges();
    const botao = tela.host.querySelector<HTMLButtonElement>(
      'sel-envio-ao-inep button.btn--primary',
    );
    if (!botao) throw new Error('Botão não encontrado.');
    botao.click();
    controller.expectOne(`${ROTA_EDICAO}/envios-ao-inep`).flush(ENVIO);
    await tick();
    tela.fixture.detectChanges();
  }
  function iniciar(): void {
    botoes()[0].click();
    tela.fixture.detectChanges();
  }
  async function terminar(): Promise<void> {
    controller.expectOne(ROTA).flush(null, { status: 503, statusText: 'Erro' });
    await tick();
    tela.fixture.detectChanges();
  }
  function conferirMotivo(): void {
    const id = botoes()[1].getAttribute('aria-describedby');
    expect(botoes()[0].hasAttribute('aria-describedby')).toBe(false);
    expect(botoes().every((botao) => botao.getAttribute('aria-disabled') === 'true')).toBe(true);
    expect(botoes().every((botao) => !botao.disabled)).toBe(true);
    expect(partes().querySelectorAll('sel-motivo-da-indisponibilidade')).toHaveLength(1);
    expect(document.querySelectorAll(`#${id}`)).toHaveLength(1);
    expect(partes().querySelector(`#${id}`)?.textContent).toBe(
      'Aguarde terminar de baixar a parte em andamento.',
    );
  }
  for (const consultar of [false, true]) {
    it(`descreve a espera com consulta ${consultar}`, async () => {
      await abrir(consultar);
      expect(
        partes().closest(consultar ? 'sel-historico-de-envios' : 'sel-envio-ao-inep'),
      ).not.toBeNull();
      iniciar();
      conferirMotivo();
      await terminar();
    });
    it(`recusa o clique em outra parte com consulta ${consultar}`, async () => {
      await abrir(consultar);
      iniciar();
      botoes()[1].click();
      controller.expectNone(`${ROTA_EDICAO}/envios-ao-inep/${ENVIO.id}/partes/2/arquivo`);
      await terminar();
    });
    it(`remove o motivo após a baixa com consulta ${consultar}`, async () => {
      await abrir(consultar);
      iniciar();
      await terminar();
      expect(partes().querySelector('sel-motivo-da-indisponibilidade')).toBeNull();
    });
  }
  it('não apresenta violações de acessibilidade durante a baixa', async () => {
    await abrir(true);
    iniciar();
    const resultado = await axe.run(partes(), { rules: { region: { enabled: false } } });
    expect(resultado.violations).toEqual([]);
    await terminar();
  });
});
