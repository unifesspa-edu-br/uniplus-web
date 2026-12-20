import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  acrescentarAvisoDaEdicao,
  verificarMotivoNosParametros,
} from '../../../shared/configuracao-do-recurso/parametros-do-recurso.testing';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { type ContextoDaFase, usarFase } from '../fase-passo.testing';
import { faseComRegra } from './regra-de-recurso-da-fase.testing';

describe('Motivo da configuração do recurso da fase', () => {
  let tela: ContextoDaFase;
  const motivo = signal<string | null>(null);
  beforeEach(() => {
    motivo.set(null);
    TestBed.overrideProvider(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, { useValue: motivo });
  });
  usarFase((contexto) => {
    tela = contexto;
  });

  function abrir(): void {
    tela.comCronograma(faseComRegra());
    acrescentarAvisoDaEdicao(tela.nativo);
  }

  it('descreve os controles durante a gravação e libera ao terminar', () => {
    abrir();
    motivo.set('motivo-da-edicao');
    tela.store.salvando.set(true);
    tela.detectar();
    verificarMotivoNosParametros(tela.nativo, true);
    expect(tela.nativo.querySelectorAll('#motivo-da-edicao')).toHaveLength(1);
    motivo.set(null);
    tela.store.salvando.set(false);
    tela.detectar();
    verificarMotivoNosParametros(tela.nativo, false);
    expect(
      tela.nativo.querySelector('sel-parametros-do-recurso [aria-describedby~="motivo-da-edicao"]'),
    ).toBeNull();
  });
});
