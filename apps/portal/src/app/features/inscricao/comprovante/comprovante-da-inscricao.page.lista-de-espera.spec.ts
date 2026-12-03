import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  CenarioDoComprovante,
  COMPROVANTE_BASE,
  dado,
} from './comprovante-da-inscricao.page.testing';

const opcoes = [
  ...COMPROVANTE_BASE.escolhasDeCurso.opcoesDeCurso,
  { ordem: 2, nome: 'Medicina (Bacharelado) — Campus Marabá', modalidades: null },
];

describe('Lista de espera na inscrição enviada', () => {
  let cenario: CenarioDoComprovante;

  beforeEach(() => {
    cenario = CenarioDoComprovante.preparar();
    cenario.alteracoes = {
      inscricao: {
        prazoDaCorrecao: {
          fim: '2026-12-20T02:59:00Z',
          fusoHorario: { id: 'America/Belem', nome: 'Belém (PA)' },
          aberto: false,
        },
      },
      escolhasDeCurso: { numeroDeOpcoesDeCurso: 2, opcoesDeCurso: opcoes },
    };
  });

  afterEach(() => cenario.encerrar());

  it.each([1, 2] as const)('mostra o nome completo da %iª opção indicada', async (ordem) => {
    cenario.alteracoes = {
      ...cenario.alteracoes,
      escolhasDeCurso: {
        ...cenario.alteracoes.escolhasDeCurso,
        indicaCursoDaListaDeEspera: true,
        ordemDaOpcaoNaListaDeEspera: ordem,
      },
    };
    const tela = await cenario.abrir();

    expect(dado(tela, 'Lista de espera')).toBe(dado(tela, `${ordem}ª opção`));
    expect(dado(tela, 'Lista de espera')).toBe(opcoes[ordem - 1].nome);
    expect(tela.textContent).toContain('Não é mais possível corrigir esta inscrição.');
  });

  it('mostra que não participa quando não há curso indicado', async () => {
    cenario.alteracoes = {
      ...cenario.alteracoes,
      escolhasDeCurso: {
        ...cenario.alteracoes.escolhasDeCurso,
        indicaCursoDaListaDeEspera: true,
        ordemDaOpcaoNaListaDeEspera: null,
      },
    };
    const tela = await cenario.abrir();

    expect(dado(tela, 'Lista de espera')).toBe('Não participa');
  });

  it('não mostra a lista de espera quando o edital não pede', async () => {
    cenario.alteracoes = {
      ...cenario.alteracoes,
      escolhasDeCurso: { ...cenario.alteracoes.escolhasDeCurso, indicaCursoDaListaDeEspera: false },
    };
    const tela = await cenario.abrir();

    expect(dado(tela, 'Lista de espera')).toBeNull();
  });
});
