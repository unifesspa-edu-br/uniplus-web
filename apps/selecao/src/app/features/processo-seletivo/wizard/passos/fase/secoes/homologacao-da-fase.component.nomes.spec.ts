import { describe, expect, it } from 'vitest';
import { usarFase, type ContextoDaFase } from '../fase-passo.testing';
import { NOME_DO_CONTROLE_DA_HOMOLOGACAO } from '../homologacao/nome-do-controle-da-homologacao';
import {
  aAlternativaDaEdicao,
  abrirAFase,
  umaFaseQueHomologa,
  umaRegra,
} from './homologacao-da-fase.testing';

describe('nomes dos controles da homologação na edição', () => {
  let tela: ContextoDaFase;
  usarFase((contexto) => {
    tela = contexto;
  });

  it.each(Object.entries(NOME_DO_CONTROLE_DA_HOMOLOGACAO))(
    'mostra o nome de %s',
    async (_controle, nome) => {
      await abrirAFase(
        tela,
        umaFaseQueHomologa({
          regraDeHomologacao: umaRegra({ alternativas: [aAlternativaDaEdicao(2025)] }),
        }),
      );
      const rotulos = Array.from(tela.nativo.querySelectorAll('label, legend'));
      expect(rotulos.some((rotulo) => rotulo.textContent?.trim() === nome)).toBe(true);
    },
  );
});
