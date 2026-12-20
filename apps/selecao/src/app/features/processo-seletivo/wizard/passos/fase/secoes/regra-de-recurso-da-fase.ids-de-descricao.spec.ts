import type { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { RecusaDoProblema } from '@uniplus/shared-core/http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { FaseDoCronograma } from '../../../processo-seletivo.models';
import type { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { RecusasDoServidorNasFases } from '../../cronograma/servicos/recusas-do-servidor-nas-fases.service';
import { montarFase } from '../fase.testing';
import { conferirSemPendenciasDosMotivos } from '../motivos/motivos-nos-passos.testing';
import { faseComRegra } from './regra-de-recurso-da-fase.testing';

describe('RegraDeRecursoDaFaseComponent: ids que descrevem os campos', () => {
  let controller: HttpTestingController;
  let nativo: HTMLElement;
  let store: ProcessoSeletivoStore;
  let detectar: () => void;
  let comCronograma: (...fases: readonly FaseDoCronograma[]) => void;

  beforeEach(async () => {
    ({ controller, nativo, comCronograma, store, detectar } = await montarFase());
    comCronograma(faseComRegra());
    detectar();
  });

  afterEach(() => conferirSemPendenciasDosMotivos(controller));

  const recusar = (campo: string): void => {
    const recusa: RecusaDoProblema = {
      campo,
      codigo: 'uniplus.selecao.codigo_a',
      mensagem: 'Campo recusado.',
      pagina: null,
      ordem: 0,
      identificadores: [],
    };
    const enviadas = store.draft().cronograma.fases;
    TestBed.inject(RecusasDoServidorNasFases).registrar(1, enviadas, [recusa], () => true);
    detectar();
  };
  const descricaoDe = (idDoCampo: string): string | null => {
    const campo = nativo.querySelector(`#${idDoCampo}`);
    expect(campo).not.toBeNull();
    return campo?.getAttribute('aria-describedby') ?? null;
  };

  describe('a regra de contagem', () => {
    it('não cita nada quando não há problema nem recusa', () => {
      expect(descricaoDe('fase-AVALIACAO-regra')).toBeNull();
    });

    it('cita só a recusa do servidor', () => {
      recusar('fases[0].regraRecurso.regraCodigo');
      expect(descricaoDe('fase-AVALIACAO-regra')).toBe('fase-AVALIACAO-recusa-recurso-regra');
    });
  });

  describe('a publicação de que o prazo corre', () => {
    const idDoCampoDaPublicacao = (): string => {
      const rotulo = [...nativo.querySelectorAll('label')].find((item) =>
        item.textContent?.includes('Publicação de que o prazo corre'),
      );
      return rotulo?.getAttribute('for') ?? '';
    };

    it('cita só a ajuda quando não há problema nem recusa', () => {
      const id = idDoCampoDaPublicacao();
      expect(descricaoDe(id)).toBe(`${id}-ajuda`);
    });

    it('cita a recusa do servidor e depois a ajuda', () => {
      recusar('fases[0].regraRecurso.atoAncoraCodigo');
      const id = idDoCampoDaPublicacao();
      const sufixo = id.replace('fase-AVALIACAO-', '');
      expect(descricaoDe(id)).toBe(`fase-AVALIACAO-recusa-recurso-${sufixo} ${id}-ajuda`);
    });
  });
});
