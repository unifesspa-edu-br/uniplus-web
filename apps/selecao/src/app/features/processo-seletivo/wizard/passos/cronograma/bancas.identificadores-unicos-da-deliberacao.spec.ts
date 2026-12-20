import { TestBed } from '@angular/core/testing';
import { signal, type WritableSignal } from '@angular/core';
import { beforeEach, describe, expect, it } from 'vitest';
import { idsRepetidos } from '../../../processo-seletivo.page.testing';
import { acrescentarBancaNaEtapa } from './bancas-da-etapa.testing';
import { usarCronograma, type ContextoDoCronograma } from './cronograma-passo.testing';
import { ID_AVALIACAO, ID_BANCA_HETERO } from './cronograma.testing';
import { VocabulariosDaRegra } from '../../shared/deliberacao/vocabularios-da-regra.service';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { usarFase, type ContextoDaFase } from '../fase/fase-passo.testing';
import { fase } from '../fase/fase.testing';

function verificarIds(raiz: HTMLElement): void {
  const regras = raiz.querySelectorAll('sel-regra-de-deliberacao');
  expect(regras).toHaveLength(2);
  expect(idsRepetidos(raiz)).toEqual([]);
  const ids = [...raiz.querySelectorAll('[id]')].map((elemento) => elemento.id);
  for (const regra of regras) verificarGrupo(regra, ids);
}

function verificarGrupo(regra: Element, ids: string[]): void {
  const grupo = regra.querySelector('[role="group"]');
  expect(grupo).not.toBeNull();
  for (const atributo of ['aria-describedby', 'aria-labelledby']) {
    const citados = (grupo?.getAttribute(atributo) ?? '').split(/\s+/).filter(Boolean);
    for (const id of citados) expect(ids.filter((existente) => existente === id)).toHaveLength(1);
  }
}

describe('Identificadores da deliberação na etapa', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((contexto) => {
    tela = contexto;
  });

  it.each(['parado', 'carregando-opcoes'])(
    'mantém identificadores únicos no estado %s',
    (estado) => {
      tela.comFases(ID_AVALIACAO);
      tela.comEtapasEmFases(['AVALIACAO']);
      tela.expansao.alternarFase(0);
      tela.expansao.alternarEtapa(0);
      const etapa = tela.cronograma.etapas.at(0);
      acrescentarBancaNaEtapa(tela.edicao, etapa, ID_BANCA_HETERO);
      acrescentarBancaNaEtapa(tela.edicao, etapa, ID_BANCA_HETERO);
      const aviso = document.createElement('p');
      aviso.id = 'motivo-etapa';
      tela.nativo.append(aviso);
      tela.motivoAtual.set(estado === 'parado' ? aviso.id : null);
      tela.store.salvando.set(estado === 'parado');
      if (estado === 'carregando-opcoes')
        (TestBed.inject(VocabulariosDaRegra).pronta as WritableSignal<boolean>).set(false);
      tela.detectar();
      verificarIds(tela.nativo);
    },
  );
});

describe('Identificadores da deliberação na fase', () => {
  let tela: ContextoDaFase;
  const motivo = signal<string | null>(null);
  beforeEach(() => {
    motivo.set(null);
    TestBed.overrideProvider(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, { useValue: motivo });
  });
  usarFase((contexto) => {
    tela = contexto;
  });
  it.each(['parado', 'carregando-opcoes'])(
    'mantém identificadores únicos no estado %s',
    (estado) => {
      const banca = {
        id: null,
        identificadorLocal: 'primeira',
        copiaDoTipo: null,
        tipoBancaId: ID_BANCA_HETERO,
        categoriasDocumentoIds: [],
        consequenciaDaAusencia: null,
        regraDeDeliberacao: null,
      };
      tela.comCronograma(
        fase({ bancasRequeridas: [banca, { ...banca, identificadorLocal: 'segunda' }] }),
      );
      const aviso = document.createElement('p');
      aviso.id = 'motivo-fase';
      tela.nativo.append(aviso);
      motivo.set(estado === 'parado' ? aviso.id : null);
      tela.store.salvando.set(estado === 'parado');
      if (estado === 'carregando-opcoes')
        (TestBed.inject(VocabulariosDaRegra).pronta as WritableSignal<boolean>).set(false);
      tela.detectar();
      verificarIds(tela.nativo);
    },
  );
});
