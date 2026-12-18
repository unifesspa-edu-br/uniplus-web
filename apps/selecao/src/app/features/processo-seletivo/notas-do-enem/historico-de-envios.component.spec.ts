import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { envioAoInep, identificador, parteDoEnvio } from './envios-ao-inep.testing';
import { NotasDoEnemPage } from './notas-do-enem.page';
import {
  abrirTela,
  escolherEdicao,
  providersDaTela,
  type TelaAberta,
} from './notas-do-enem.testing';

const RECEBIDO = ['2026-10-27T12:00:00Z'];

/** O texto de cada célula da linha, separado por espaço, sem a quebra do modelo. */
function textoDaLinha(linha: Element): string {
  const celulas = Array.from(linha.querySelectorAll('td'));
  return celulas.map((celula) => (celula.textContent ?? '').replace(/\s+/g, ' ').trim()).join(' ');
}

describe('HistoricoDeEnviosComponent', () => {
  let controller: HttpTestingController;
  let tela: TelaAberta;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [NotasDoEnemPage], providers: providersDaTela() });
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  const historico = (): HTMLElement => {
    const el = tela.host.querySelector<HTMLElement>('sel-historico-de-envios');
    if (el === null) throw new Error('O histórico de envios não foi renderizado.');
    return el;
  };
  const texto = (el: Element | null): string => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const abrirCom = async (...envios: object[]): Promise<void> => {
    tela = await abrirTela(controller);
    await escolherEdicao(controller, tela, 'envio', '2025', envios);
  };
  const linhasDoHistorico = (): string[] =>
    Array.from(historico().querySelectorAll('.notas__envios tbody tr')).map(textoDaLinha);
  const situacaoDaEdicao = (): string =>
    texto(historico().querySelector('.notas__situacao-da-edicao'));

  it('1001 inscrições viram partes de 1000 e de 1 CPF, com o retorno das duas pendente', async () => {
    await abrirCom(envioAoInep({ partes: [parteDoEnvio(1), parteDoEnvio(2, { totalDeCpfs: 1 })] }));

    expect(linhasDoHistorico()[0]).toContain('1.001 0 de 2 Retorno incompleto');
    expect(situacaoDaEdicao()).toBe(
      'Situação da edição: Retorno incompleto: faltam as partes 1 e 2',
    );
    const partes = Array.from(historico().querySelectorAll('sel-partes-do-envio tbody tr')).map(
      textoDaLinha,
    );
    expect(partes).toEqual([
      '1 de 2 1.000 Pendente Baixar parte 1',
      '2 de 2 1 Pendente Baixar parte 2',
    ]);
  });

  it('1000 inscrições viram uma parte só', async () => {
    await abrirCom(envioAoInep({ partes: [parteDoEnvio(1)] }));

    expect(linhasDoHistorico()[0]).toContain('1.000 0 de 1 Retorno incompleto');
    expect(situacaoDaEdicao()).toBe('Situação da edição: Retorno incompleto: falta a parte 1');
    expect(historico().querySelectorAll('sel-partes-do-envio tbody tr').length).toBe(1);
  });

  it('com só o retorno da parte 1, a edição está incompleta e a parte 2 pendente', async () => {
    await abrirCom(
      envioAoInep({
        partes: [parteDoEnvio(1, { recebidoEm: RECEBIDO }), parteDoEnvio(2, { totalDeCpfs: 1 })],
      }),
    );

    expect(linhasDoHistorico()[0]).toContain('1 de 2 Retorno incompleto');
    expect(situacaoDaEdicao()).toBe('Situação da edição: Retorno incompleto: falta a parte 2');
  });

  it('com o retorno de todas as partes, a edição está completa', async () => {
    await abrirCom(
      envioAoInep({
        partes: [
          parteDoEnvio(1, { recebidoEm: RECEBIDO }),
          parteDoEnvio(2, { totalDeCpfs: 1, recebidoEm: RECEBIDO }),
        ],
      }),
    );

    expect(linhasDoHistorico()[0]).toContain('2 de 2 Retorno completo');
    expect(situacaoDaEdicao()).toBe('Situação da edição: Retorno completo');
  });

  it('o envio anterior aparece como substituído e só o último oferece as partes', async () => {
    const anterior = envioAoInep({
      id: identificador(0x610),
      geradoEm: '2026-10-01T12:00:00Z',
      partes: [parteDoEnvio(1, { recebidoEm: RECEBIDO })],
    });
    const ultimo = envioAoInep({
      id: identificador(0x611),
      geradoEm: '2026-10-26T12:00:00Z',
      partes: [parteDoEnvio(1), parteDoEnvio(2)],
    });
    await abrirCom(ultimo, anterior);

    expect(linhasDoHistorico()[1]).toContain('Substituído por envio mais recente');
    expect(linhasDoHistorico()[0]).toContain('Retorno incompleto');
    expect(situacaoDaEdicao()).toBe(
      'Situação da edição: Retorno incompleto: faltam as partes 1 e 2',
    );
    expect(historico().querySelectorAll('sel-partes-do-envio tbody tr').length).toBe(2);
  });

  it('sem nenhum envio, não mostra situação nem partes', async () => {
    await abrirCom();

    expect(texto(historico())).toContain('Nenhum envio gerado para esta edição.');
    expect(historico().querySelector('.notas__situacao-da-edicao')).toBeNull();
    expect(historico().querySelector('sel-partes-do-envio')).toBeNull();
  });
});
