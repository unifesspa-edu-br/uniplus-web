import { TestBed } from '@angular/core/testing';
import type { RecusaDoProblema } from '@uniplus/shared-core/http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { RecusasDoServidorNasFases } from '../../cronograma/servicos/recusas-do-servidor-nas-fases.service';
import { usarFase, type ContextoDaFase } from '../fase-passo.testing';
import {
  aAlternativaDaEdicao,
  abrirAFase,
  elementoDe,
  idDe,
  umaFaseQueHomologa,
  umaRegra,
} from './homologacao-da-fase.testing';

const RAIZ = 'fases[0].regraDeHomologacao';
const CONDICAO = 'homologacao-alternativas-0-condicoes-0';
const CODIGO_DA_RECUSA = 'uniplus.selecao.homologacao_das_inscricoes.edicao_do_exame_invalida';

describe('HomologacaoDaFaseComponent: ids que descrevem os campos', () => {
  let tela: ContextoDaFase;

  usarFase((contexto) => {
    tela = contexto;
  });

  beforeEach(() => {
    document.body.appendChild(tela.nativo);
  });

  afterEach(() => {
    tela.nativo.remove();
  });

  const comUmaCondicao = (edicao: number | null) =>
    umaFaseQueHomologa({
      regraDeHomologacao: umaRegra({
        alternativas: [
          {
            condicoes: [
              { ...aAlternativaDaEdicao(edicao ?? 2025).condicoes[0], edicaoDoExame: edicao },
            ],
          },
        ],
      }),
    });
  const recusar = (campo: string): void => {
    const recusa: RecusaDoProblema = {
      campo,
      codigo: CODIGO_DA_RECUSA,
      mensagem: 'Campo recusado.',
      pagina: null,
      ordem: 0,
      identificadores: [],
    };
    const enviadas = tela.store.draft().cronograma.fases;
    TestBed.inject(RecusasDoServidorNasFases).registrar(1, enviadas, [recusa], () => true);
    tela.detectar();
  };
  const descricaoDe = (sufixo: string): string | null =>
    elementoDe(tela.nativo, sufixo).getAttribute('aria-describedby');
  const daCondicao = (controle: string): string => `${CONDICAO}-${controle}`;

  describe('o resultado que publica a lista', () => {
    beforeEach(async () => {
      await abrirAFase(tela, comUmaCondicao(2025));
    });

    it('cita só a ajuda quando o resultado não foi recusado', () => {
      expect(descricaoDe('homologacao-resultado')).toBe(idDe('homologacao-resultado-ajuda'));
    });

    it('cita a recusa e depois a ajuda quando o servidor recusa o resultado', () => {
      recusar(`${RAIZ}.resultadoAtoCodigo`);
      expect(descricaoDe('homologacao-resultado')).toBe(
        `${idDe('homologacao-resultado-recusa')} ${idDe('homologacao-resultado-ajuda')}`,
      );
    });
  });

  describe('os controles da condição', () => {
    it('não citam nada no tipo quando não há problema nem recusa', async () => {
      await abrirAFase(tela, comUmaCondicao(2025));
      expect(descricaoDe(daCondicao('tipo'))).toBeNull();
    });

    it('citam só a recusa no tipo quando o servidor o recusa', async () => {
      await abrirAFase(tela, comUmaCondicao(2025));
      recusar(`${RAIZ}.alternativas[0].condicoes[0].tipo`);
      expect(descricaoDe(daCondicao('tipo'))).toBe(idDe(`${daCondicao('tipo')}-recusa`));
    });

    it('citam a ajuda do motivo, e a recusa antes dela quando há', async () => {
      await abrirAFase(tela, comUmaCondicao(2025));
      const motivo = daCondicao('motivoDesfavoravelCodigo');
      expect(descricaoDe(motivo)).toBe(idDe(`${motivo}-ajuda`));
      recusar(`${RAIZ}.alternativas[0].condicoes[0].motivoDesfavoravelCodigo`);
      expect(descricaoDe(motivo)).toBe(`${idDe(`${motivo}-recusa`)} ${idDe(`${motivo}-ajuda`)}`);
    });

    it('citam o aviso das edições na edição do exame quando o processo não declara nenhuma', async () => {
      await abrirAFase(tela, comUmaCondicao(null), { edicoes: [] });
      expect(descricaoDe(daCondicao('edicaoDoExame'))).toBe(idDe('homologacao-sem-edicoes'));
    });

    it('citam a recusa e depois o aviso das edições na edição do exame', async () => {
      await abrirAFase(tela, comUmaCondicao(null), { edicoes: [] });
      recusar(`${RAIZ}.alternativas[0].condicoes[0].edicaoDoExame`);
      expect(descricaoDe(daCondicao('edicaoDoExame'))).toBe(
        `${idDe(`${daCondicao('edicaoDoExame')}-recusa`)} ${idDe('homologacao-sem-edicoes')}`,
      );
    });

    it('citam o problema e depois a recusa na edição do exame que o processo deixou de declarar', async () => {
      await abrirAFase(tela, comUmaCondicao(2023));
      recusar(`${RAIZ}.alternativas[0].condicoes[0].edicaoDoExame`);
      expect(descricaoDe(daCondicao('edicaoDoExame'))).toBe(
        `${idDe(`${daCondicao('edicaoDoExame')}-erro`)} ${idDe(`${daCondicao('edicaoDoExame')}-recusa`)}`,
      );
    });
  });
});
