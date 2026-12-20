import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { usarFase, type ContextoDaFase } from '../fase-passo.testing';
import { abrirAFase, umaFaseQueHomologa, umaRegra } from '../secoes/homologacao-da-fase.testing';

describe('motivo da indisponibilidade das alternativas', () => {
  let tela: ContextoDaFase;
  const motivo = signal<string | null>(null);
  beforeEach(() => {
    motivo.set(null);
    TestBed.overrideProvider(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, { useValue: motivo });
  });
  usarFase((montada) => {
    tela = montada;
  });

  async function pararEdicao(): Promise<void> {
    await abrirAFase(
      tela,
      umaFaseQueHomologa({
        regraDeHomologacao: umaRegra({ alternativas: [{ condicoes: [] }, { condicoes: [] }] }),
      }),
    );
    const aviso = document.createElement('span');
    aviso.id = 'motivo-da-edicao';
    tela.nativo.append(aviso);
    motivo.set(aviso.id);
    tela.store.salvando.set(true);
    tela.detectar();
  }

  it('liga as alternativas ao mesmo motivo durante a gravação', async () => {
    await pararEdicao();
    const botoes = tela.nativo.querySelectorAll(
      'sel-alternativa-de-homologacao button[aria-label^="Remover a alternativa"]',
    );
    expect(botoes).toHaveLength(2);
    botoes.forEach((botao) =>
      expect(botao.getAttribute('aria-describedby')).toBe('motivo-da-edicao'),
    );
    expect(tela.nativo.querySelectorAll('#motivo-da-edicao')).toHaveLength(1);
  });
});
