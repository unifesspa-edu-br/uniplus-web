import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { RecusaDoProblema } from '@uniplus/shared-core/http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { idsRepetidos } from '../../../../processo-seletivo.page.testing';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { ReleituraDosIdentificadores } from '../../cronograma/servicos/releitura-dos-identificadores.service';
import { RecusasDoServidorNasFases } from '../../cronograma/servicos/recusas-do-servidor-nas-fases.service';
import { usarFase, type ContextoDaFase } from '../fase-passo.testing';
import { proximoPasso } from '../fase.testing';
import { abrirAFase, idDe, umaFaseQueHomologa, umaRegra } from './homologacao-da-fase.testing';

const RECUSA_DO_RESULTADO: RecusaDoProblema = {
  campo: 'fases[0].regraDeHomologacao.resultadoAtoCodigo',
  codigo: 'uniplus.selecao.homologacao_das_inscricoes.edicao_do_exame_invalida',
  mensagem: 'Campo recusado.',
  pagina: null,
  ordem: 0,
  identificadores: [],
};

describe('motivo da indisponibilidade da homologação', () => {
  let tela: ContextoDaFase;
  const motivo = signal<string | null>(null);
  beforeEach(() => {
    motivo.set(null);
    TestBed.overrideProvider(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, { useValue: motivo });
  });
  usarFase((montada) => {
    tela = montada;
  });
  afterEach(() => tela.nativo.remove());

  async function abrir(comRegra = true): Promise<void> {
    await abrirAFase(
      tela,
      umaFaseQueHomologa({
        regraDeHomologacao: comRegra
          ? umaRegra({ alternativas: [{ condicoes: [] }, { condicoes: [] }] })
          : null,
      }),
    );
    document.body.append(tela.nativo);
    const aviso = document.createElement('span');
    aviso.id = 'motivo-da-edicao';
    tela.nativo.append(aviso);
  }

  function botao(texto: string): HTMLButtonElement {
    const encontrado = [...tela.nativo.querySelectorAll('button')].find(
      (item) => item.textContent?.trim() === texto,
    );
    if (!encontrado) throw new Error(`Botão não encontrado: ${texto}`);
    return encontrado;
  }

  function apoioComFoco(): HTMLButtonElement {
    const apoio = document.createElement('button');
    tela.nativo.append(apoio);
    apoio.focus();
    expect(document.activeElement).toBe(apoio);
    return apoio;
  }

  function resultado(): HTMLSelectElement | null {
    return tela.nativo.querySelector<HTMLSelectElement>(`#${idDe('homologacao-resultado')}`);
  }

  function recusarResultado(): void {
    TestBed.inject(RecusasDoServidorNasFases).registrar(
      1,
      tela.store.draft().cronograma.fases,
      [RECUSA_DO_RESULTADO],
      () => true,
    );
  }

  async function abrirSemResultado(): Promise<void> {
    await abrirAFase(
      tela,
      umaFaseQueHomologa({
        produtos: [],
        regraDeHomologacao: umaRegra({ resultadoAtoCodigo: null }),
      }),
    );
  }

  async function verificarParado(
    controle: HTMLButtonElement,
    descricao = 'motivo-da-edicao',
  ): Promise<void> {
    const anterior = JSON.stringify(tela.store.draft());
    expect(controle.hasAttribute('disabled')).toBe(false);
    expect(controle.getAttribute('aria-disabled')).toBe('true');
    expect(controle.getAttribute('aria-describedby')).toBe(descricao);
    const apoio = apoioComFoco();
    controle.click();
    tela.detectar();
    await proximoPasso();
    expect(document.activeElement).toBe(apoio);
    apoio.remove();
    expect(JSON.stringify(tela.store.draft())).toBe(anterior);
  }

  it.each([
    'Incluir alternativa',
    'Remover a regra de homologação das inscrições',
    'Incluir condição que também precisa valer',
    'Remover alternativa',
  ])('explica e recusa %s durante a gravação', async (texto) => {
    await abrir();
    motivo.set('motivo-da-edicao');
    tela.store.salvando.set(true);
    tela.detectar();
    const controle = botao(texto);
    await verificarParado(controle);
    motivo.set(null);
    tela.store.salvando.set(false);
    tela.detectar();
    expect(controle.hasAttribute('aria-disabled')).toBe(false);
    expect(controle.getAttribute('aria-describedby')).toBeNull();
  });

  it('mantém a ajuda ao explicar por que não pode declarar a regra', async () => {
    await abrir(false);
    motivo.set('motivo-da-edicao');
    tela.store.salvando.set(true);
    tela.detectar();
    const controle = botao('Declarar a regra de homologação das inscrições');
    await verificarParado(controle, `motivo-da-edicao ${idDe('homologacao-ajuda')}`);
    motivo.set(null);
    tela.store.salvando.set(false);
    tela.detectar();
    expect(controle.hasAttribute('aria-disabled')).toBe(false);
    expect(controle.getAttribute('aria-describedby')).toBe(idDe('homologacao-ajuda'));
  });

  it('apresenta o motivo primeiro no resultado durante a gravação', async () => {
    await abrir();
    motivo.set('motivo-da-edicao');
    tela.store.salvando.set(true);
    tela.detectar();
    const campo = resultado();
    expect(campo?.disabled).toBe(true);
    expect(campo?.getAttribute('aria-describedby')).toBe(
      `motivo-da-edicao ${idDe('homologacao-resultado-ajuda')}`,
    );
    motivo.set(null);
    tela.store.salvando.set(false);
    tela.detectar();
    expect(campo?.getAttribute('aria-describedby')).toBe(idDe('homologacao-resultado-ajuda'));
  });

  it.each([
    'Incluir alternativa',
    'Remover a regra de homologação das inscrições',
    'Incluir condição que também precisa valer',
    'Remover alternativa',
  ])('liga %s ao motivo durante a leitura de identificadores', async (texto) => {
    await abrir();
    motivo.set('motivo-da-edicao');
    TestBed.inject(ReleituraDosIdentificadores).pendente.set('fases');
    tela.detectar();
    await verificarParado(botao(texto));
    const campo = resultado();
    expect(campo?.disabled).toBe(true);
    expect(campo?.getAttribute('aria-describedby')).toBe(
      `motivo-da-edicao ${idDe('homologacao-resultado-ajuda')}`,
    );
  });

  it('liga a declaração ao motivo durante a leitura de identificadores', async () => {
    await abrir(false);
    motivo.set('motivo-da-edicao');
    TestBed.inject(ReleituraDosIdentificadores).pendente.set('fases');
    tela.detectar();
    await verificarParado(
      botao('Declarar a regra de homologação das inscrições'),
      `motivo-da-edicao ${idDe('homologacao-ajuda')}`,
    );
  });

  it('mantém identificadores únicos com duas alternativas', async () => {
    await abrir();
    expect(tela.nativo.querySelectorAll('#motivo-da-edicao')).toHaveLength(1);
    expect(idsRepetidos(tela.nativo)).toEqual([]);
  });

  it('mantém a ajuda quando a fase não publica resultado', async () => {
    await abrirSemResultado();
    motivo.set('motivo-da-edicao');
    tela.store.salvando.set(true);
    tela.detectar();
    const campo = resultado();
    expect(campo?.disabled).toBe(true);
    expect(campo?.getAttribute('aria-describedby')).toBe(
      `motivo-da-edicao ${idDe('homologacao-resultado-ajuda')}`,
    );
  });

  it('apresenta motivo, recusa e ajuda nessa ordem no resultado', async () => {
    await abrir();
    recusarResultado();
    motivo.set('motivo-da-edicao');
    tela.store.salvando.set(true);
    tela.detectar();
    const campo = resultado();
    expect(campo?.getAttribute('aria-describedby')).toBe(
      `motivo-da-edicao ${idDe('homologacao-resultado-recusa')} ${idDe('homologacao-resultado-ajuda')}`,
    );
  });
});
