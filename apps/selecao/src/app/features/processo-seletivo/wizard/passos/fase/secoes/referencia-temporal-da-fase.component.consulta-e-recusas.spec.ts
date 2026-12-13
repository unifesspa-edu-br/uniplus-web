import { TestBed } from '@angular/core/testing';
import type { RecusaDoProblema } from '@uniplus/shared-core/http';
import {
  ReferenciaTipoCodigo,
  SituacaoDoProcessoSeletivoCodigo,
  type ProcessoSeletivoDto,
} from '@uniplus/shared-data/selecao';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { RecusasDoServidorNasFases } from '../../cronograma/servicos/recusas-do-servidor-nas-fases.service';
import { alvosDaRecusaDaFase } from '../alvo-da-recusa-da-fase';
import { ID_HOMOLOGACAO } from '../fase.testing';
import { usarFase, type ContextoDaFase } from '../fase-passo.testing';
import {
  abrirComReferencia,
  campoDaReferencia,
  escolher,
  faseAbertaNoRascunho,
  idDaReferencia,
} from './referencia-temporal-da-fase.testing';

const CODIGO = 'uniplus.selecao.referencia_temporal.fase_fora_do_cronograma';
const MENSAGEM = 'A fase citada não está no cronograma deste processo.';

const FIM_DE_FASE_FORA = {
  tipo: ReferenciaTipoCodigo.FIM_FASE,
  data: null,
  tipoFaseId: 'fase-fora-do-cronograma',
};

describe('ReferenciaTemporalDaFaseComponent: consulta, recusas e acessibilidade', () => {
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

  const emConsulta = () => {
    tela.store.remoteSnapshot.set({
      situacao: {
        codigo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
        rotulo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
      },
    } as unknown as ProcessoSeletivoDto);
    tela.detectar();
  };
  const leitura = () =>
    (tela.nativo.querySelector('sel-referencia-temporal-da-fase')?.textContent ?? '').replace(
      /\s+/g,
      ' ',
    );
  const recusar = (campo: string): void => {
    const recusa: RecusaDoProblema = {
      campo,
      codigo: CODIGO,
      mensagem: MENSAGEM,
      pagina: null,
      ordem: 0,
      identificadores: [],
    };
    const enviadas = tela.store.draft().cronograma.fases;
    TestBed.inject(RecusasDoServidorNasFases).registrar(1, enviadas, [recusa], () => true);
    tela.detectar();
  };
  const violacoes = async () =>
    (
      await axe.run(tela.nativo.querySelector('sel-referencia-temporal-da-fase') as HTMLElement, {
        rules: { region: { enabled: false } },
      })
    ).violations;

  describe('consulta', () => {
    it('mostra que a fase usa a data do processo', () => {
      abrirComReferencia(tela);
      emConsulta();

      expect(leitura()).toContain('Usa a data de referência do processo');
    });

    it('mostra o início da fase citada, pelo nome', () => {
      abrirComReferencia(tela, {
        tipo: ReferenciaTipoCodigo.INICIO_FASE,
        data: null,
        tipoFaseId: ID_HOMOLOGACAO,
      });
      emConsulta();

      expect(leitura()).toContain('Início de uma fase: Homologação das inscrições');
    });

    it('mostra a data específica no formato do Brasil', () => {
      abrirComReferencia(tela, {
        tipo: ReferenciaTipoCodigo.DATA_ESPECIFICA,
        data: '2027-03-15',
        tipoFaseId: null,
      });
      emConsulta();

      expect(leitura()).toContain('Uma data específica: 15/03/2027');
    });
  });

  describe('recusas da API', () => {
    it('anuncia a recusa recebida após a abertura na região viva existente', () => {
      abrirComReferencia(tela, FIM_DE_FASE_FORA);
      const regiao = campoDaReferencia(tela, 'recusa');
      expect(regiao.getAttribute('role')).toBe('alert');
      expect(regiao.textContent?.trim()).toBe('');

      recusar('fases[0].referenciaTemporalDosDados.tipoFaseId');

      expect(campoDaReferencia(tela, 'recusa')).toBe(regiao);
      expect(regiao.textContent).toContain(MENSAGEM);
    });

    it('mostra a recusa da fase citada junto do campo, com o texto da API', () => {
      abrirComReferencia(tela, FIM_DE_FASE_FORA);

      recusar('fases[0].referenciaTemporalDosDados.tipoFaseId');

      const bloco = campoDaReferencia(tela, 'recusa');
      const forma = campoDaReferencia(tela, 'tipo');
      expect(bloco.textContent).toContain(MENSAGEM);
      expect(bloco.textContent).not.toContain(CODIGO);
      expect(forma.getAttribute('aria-invalid')).toBe('true');
      expect(forma.getAttribute('aria-describedby')?.split(' ')).toEqual([
        idDaReferencia('ajuda'),
        idDaReferencia('recusa'),
      ]);
      expect(faseAbertaNoRascunho(tela).referenciaTemporalDosDados).toEqual(FIM_DE_FASE_FORA);
    });

    it('mostra a recusa da publicação à data da fase no mesmo campo', () => {
      abrirComReferencia(tela);

      recusar('fases[0].referenciaTemporalDosDados');

      expect(campoDaReferencia(tela, 'recusa').textContent).toContain(MENSAGEM);
    });

    it('leva o foco primeiro ao campo e, sem ele, ao bloco da recusa', () => {
      abrirComReferencia(tela);

      expect(
        alvosDaRecusaDaFase('referenciaTemporalDosDados', faseAbertaNoRascunho(tela), 0),
      ).toEqual([idDaReferencia('tipo'), idDaReferencia('recusa')]);
    });

    it('alterar outra parte da fase não passa a recusa da data a conferir de novo', () => {
      abrirComReferencia(tela, FIM_DE_FASE_FORA);
      recusar('fases[0].referenciaTemporalDosDados.tipoFaseId');

      tela.componente.formulario()?.controls.fim.setValue('2026-03-20T18:00:00-03:00');
      tela.detectar();

      expect(campoDaReferencia(tela, 'tipo').getAttribute('aria-invalid')).toBe('true');
    });

    it('alterar a data passa a recusa a conferir de novo, sem marcar o campo', () => {
      abrirComReferencia(tela, FIM_DE_FASE_FORA);
      recusar('fases[0].referenciaTemporalDosDados.tipoFaseId');

      escolher(tela, 'fase', ID_HOMOLOGACAO);

      expect(campoDaReferencia(tela, 'tipo').getAttribute('aria-invalid')).toBeNull();
      expect(campoDaReferencia(tela, 'recusa').textContent).toContain(MENSAGEM);
    });
  });

  describe('acessibilidade', () => {
    it('não tem violações em cada forma do campo', async () => {
      abrirComReferencia(tela);
      for (const tipo of ['', 'FIM_INSCRICAO', 'INICIO_FASE', 'FIM_FASE', 'DATA_ESPECIFICA']) {
        escolher(tela, 'tipo', tipo);
        expect(await violacoes()).toEqual([]);
      }
    });

    it('não tem violações com a recusa à vista', async () => {
      abrirComReferencia(tela, FIM_DE_FASE_FORA);
      recusar('fases[0].referenciaTemporalDosDados.tipoFaseId');

      expect(await violacoes()).toEqual([]);
    });

    it('o rótulo nomeia o campo e a ajuda o descreve', () => {
      abrirComReferencia(tela);

      const forma = campoDaReferencia(tela, 'tipo');
      const rotulo = tela.nativo.querySelector(`label[for="${forma.id}"]`);
      expect(rotulo?.textContent?.trim()).toBe('Data de referência dos dados desta fase');
      expect(forma.getAttribute('aria-describedby')).toBe(idDaReferencia('ajuda'));
    });
  });
});
