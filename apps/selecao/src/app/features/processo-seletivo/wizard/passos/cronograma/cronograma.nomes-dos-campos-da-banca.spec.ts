import { describe, expect, it } from 'vitest';

import type { RegraDeDeliberacaoDaBanca } from '../../modelos/deliberacao.models';
import { NOME_DO_CAMPO_DA_BANCA } from '../../shared/bancas/nome-do-campo-da-banca';
import {
  COLEGIADA,
  CRITERIOS,
  comRegra,
} from '../../shared/deliberacao/regra-de-deliberacao.testing';
import { ID_AVALIACAO, ID_BANCA_HETERO } from './cronograma.testing';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';

const ID_BASE = `fase-AVALIACAO-regra-${ID_BANCA_HETERO}`;
const DA_CATEGORIAS = `fase-AVALIACAO-bancas-${ID_BANCA_HETERO}-categorias`;

describe('Nomes dos campos da banca', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((contexto) => {
    tela = contexto;
  });

  const comBanca = (regra: RegraDeDeliberacaoDaBanca): void => {
    tela.comFases(ID_AVALIACAO);
    const [fase] = tela.store.draft().cronograma.fases;
    tela.store.patchObjectSection('cronograma', {
      fases: [
        {
          ...fase,
          bancasRequeridas: [
            {
              id: null,
              identificadorLocal: ID_BANCA_HETERO,
              tipoBancaId: ID_BANCA_HETERO,
              consequenciaDaAusencia: null,
              copiaDoTipo: null,
              categoriasDocumentoIds: [],
              regraDeDeliberacao: regra,
            },
          ],
        },
      ],
    });
    tela.expansao.abrirFases([0]);
    tela.detectar();
  };

  const rotuloDe = (campo: string): string | null =>
    tela.nativo.querySelector(`label[for="${ID_BASE}-${campo}"]`)?.textContent?.trim() ?? null;

  it('mostra em cada rótulo o nome da tabela', () => {
    comBanca(COLEGIADA);

    const campos = [
      'modo',
      'integrantes',
      'suplentes',
      'encerramento',
      'quorum',
      'criterio',
      'desempate',
    ] as const;
    for (const campo of campos) {
      expect(tela.nativo.querySelector(`[id="${ID_BASE}-${campo}"]`)).not.toBeNull();
      expect(rotuloDe(campo)).toBe(NOME_DO_CAMPO_DA_BANCA[campo]);
    }
    const legend =
      tela.nativo.querySelector(`#${DA_CATEGORIAS} legend`)?.textContent?.trim() ?? null;
    expect(legend).toBe(NOME_DO_CAMPO_DA_BANCA.categoriasDocumentoIds);

    comBanca(comRegra({ criterio: CRITERIOS.unanimidade.codigo, integrantes: '3' }));
    expect(rotuloDe('semUnanimidade')).toBe(NOME_DO_CAMPO_DA_BANCA.semUnanimidade);
  });
});
