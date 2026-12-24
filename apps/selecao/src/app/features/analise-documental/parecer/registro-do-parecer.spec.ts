import {
  RespostaDaConferenciaCodigo,
  SituacaoDoCadastroCodigo,
} from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { PARECER, ParecerNaTela, cadastroAberto } from './parecer.testing';

const CONCLUIDO = cadastroAberto({
  situacao: SituacaoDoCadastroCodigo.CONCLUIDA,
  atribuidaAMim: false,
  parecerVigente: PARECER,
  itensDeConferencia: [
    {
      chave: 'legivel',
      texto: 'Arquivo legível',
      resposta: RespostaDaConferenciaCodigo.NAO_ATENDIDO,
    },
  ],
});

describe('parecer registrado', () => {
  let tela: ParecerNaTela;

  beforeEach(() => {
    tela = new ParecerNaTela();
  });

  afterEach(() => {
    tela.desmontar();
  });

  it('o parecer registrado aparece em leitura, com o resultado que a API informou', async () => {
    await tela.abrir(CONCLUIDO);

    const parecer = tela.um('sel-parecer-registrado').textContent?.replace(/\s+/g, ' ');
    for (const trecho of [
      'Indeferida',
      'Pessoa Exemplo',
      'Motivo ilegivel',
      'Falta o verso.',
      '9.14',
      'Arquivo legível',
      'Não atendido',
    ]) {
      expect(parecer).toContain(trecho);
    }
    expect(tela.todos('input[type="radio"], sel-formulario-do-parecer')).toHaveLength(0);
  });
});
