import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ReferenciaTipoCodigo } from '@uniplus/shared-data/selecao';
import { beforeEach, describe, expect, it } from 'vitest';

import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { RecusasDoServidorNasFases } from '../../cronograma/servicos/recusas-do-servidor-nas-fases.service';
import { usarFase, type ContextoDaFase } from '../fase-passo.testing';
import {
  abrirComReferencia,
  campoDaReferencia,
  idDaReferencia,
} from './referencia-temporal-da-fase.testing';

const RECUSA = {
  campo: 'fases[0].referenciaTemporalDosDados',
  codigo: 'recusa',
  mensagem: 'Recusado',
  pagina: null,
  ordem: 0,
  identificadores: [],
};

describe('motivo da referência temporal', () => {
  let tela: ContextoDaFase;
  const motivo = signal<string | null>(null);
  beforeEach(() => {
    motivo.set(null);
    TestBed.overrideProvider(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, { useValue: motivo });
  });
  usarFase((contexto) => {
    tela = contexto;
  });

  function parar(): void {
    const aviso = document.createElement('span');
    aviso.id = 'motivo-da-edicao';
    tela.nativo.append(aviso);
    motivo.set(aviso.id);
    tela.store.salvando.set(true);
    tela.detectar();
  }

  it.each([
    ['tipo', ReferenciaTipoCodigo.INICIO_FASE],
    ['fase', ReferenciaTipoCodigo.INICIO_FASE],
    ['data', ReferenciaTipoCodigo.DATA_ESPECIFICA],
  ])('descreve %s durante a gravação e retira o motivo depois', (sufixo, tipo) => {
    abrirComReferencia(tela, { tipo, data: null, tipoFaseId: null });
    parar();
    const campo = campoDaReferencia<HTMLInputElement>(tela, sufixo);
    expect(campo.disabled).toBe(true);
    expect(campo.getAttribute('aria-describedby')).toBe(
      `motivo-da-edicao ${idDaReferencia('ajuda')}`,
    );
    expect(tela.nativo.querySelectorAll('#motivo-da-edicao')).toHaveLength(1);
    motivo.set(null);
    tela.store.salvando.set(false);
    tela.detectar();
    expect(campo.getAttribute('aria-describedby')).toBe(idDaReferencia('ajuda'));
  });

  it.each([
    ['tipo', ReferenciaTipoCodigo.INICIO_FASE],
    ['fase', ReferenciaTipoCodigo.INICIO_FASE],
    ['data', ReferenciaTipoCodigo.DATA_ESPECIFICA],
  ])('mantém a recusa depois do motivo e da ajuda em %s', (sufixo, tipo) => {
    abrirComReferencia(tela, { tipo, data: null, tipoFaseId: null });
    TestBed.inject(RecusasDoServidorNasFases).registrar(
      1,
      tela.store.draft().cronograma.fases,
      [RECUSA],
      () => true,
    );
    parar();
    expect(campoDaReferencia(tela, sufixo).getAttribute('aria-describedby')).toBe(
      `motivo-da-edicao ${idDaReferencia('ajuda')} ${idDaReferencia('recusa')}`,
    );
    const recusa = tela.nativo.querySelector(`#${idDaReferencia('recusa')}`);
    expect(recusa).not.toBeNull();
    expect(recusa?.textContent).toContain('Recusado');
  });
});
