import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { idsRepetidos } from '../../../../processo-seletivo.page.testing';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { RecusasDoServidorNasFases } from '../../cronograma/servicos/recusas-do-servidor-nas-fases.service';
import { usarFase, type ContextoDaFase } from '../fase-passo.testing';
import { proximoPasso } from '../fase.testing';
import {
  aAlternativaDaEdicao,
  abrirAFase,
  idDe,
  umaFaseQueHomologa,
  umaRegra,
} from '../secoes/homologacao-da-fase.testing';

describe('motivo da indisponibilidade das condições', () => {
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

  function prepararCondicao(ano: number | null) {
    return {
      ...aAlternativaDaEdicao(2024).condicoes[0],
      edicaoDoExame: ano,
      enquadramento: [],
    };
  }

  function criarMotivo(): void {
    document.body.append(tela.nativo);
    const aviso = document.createElement('span');
    aviso.id = 'motivo-da-edicao';
    tela.nativo.append(aviso);
  }

  async function abrir(ano: number | null = null): Promise<void> {
    const condicao = prepararCondicao(ano);
    await abrirAFase(
      tela,
      umaFaseQueHomologa({
        regraDeHomologacao: umaRegra({ alternativas: [{ condicoes: [condicao, condicao] }] }),
      }),
      { edicoes: [] },
    );
    criarMotivo();
  }

  function parar(): void {
    motivo.set('motivo-da-edicao');
    tela.store.salvando.set(true);
    tela.detectar();
  }

  function liberar(): void {
    motivo.set(null);
    tela.store.salvando.set(false);
    tela.detectar();
  }

  function recusar(controle: string): void {
    const campo = `fases[0].regraDeHomologacao.alternativas[0].condicoes[0].${controle}`;
    const recusa = {
      campo,
      codigo: 'recusado',
      mensagem: 'Recusado.',
      pagina: null,
      ordem: 0,
      identificadores: [],
    };
    TestBed.inject(RecusasDoServidorNasFases).registrar(
      1,
      tela.store.draft().cronograma.fases,
      [recusa],
      () => true,
    );
    tela.detectar();
  }

  function campo(nome: string): HTMLSelectElement {
    const sufixo = `homologacao-alternativas-0-condicoes-0-${nome}`;
    const encontrado = tela.nativo.querySelector<HTMLSelectElement>(`#${idDe(sufixo)}`);
    if (!encontrado) throw new Error(`Campo não encontrado: ${nome}`);
    return encontrado;
  }

  function remover(): HTMLButtonElement {
    const botao = tela.nativo.querySelector<HTMLButtonElement>(
      'button[aria-label="Remover a condição 1 da alternativa 1"]',
    );
    if (!botao) throw new Error('Botão de remoção não encontrado');
    return botao;
  }

  function apoioComFoco(): HTMLButtonElement {
    const apoio = document.createElement('button');
    tela.nativo.append(apoio);
    apoio.focus();
    expect(document.activeElement).toBe(apoio);
    return apoio;
  }

  it('liga o editor de condições ao motivo da edição parada', async () => {
    await abrir();
    parar();
    const editor = tela.nativo.querySelector('insc-editor-de-condicoes fieldset');
    expect(editor).not.toBeNull();
    expect(editor?.getAttribute('aria-describedby')).toBe('motivo-da-edicao');
    expect(tela.nativo.querySelectorAll('#motivo-da-edicao')).toHaveLength(1);
  });

  it('explica o tipo durante a gravação e retira o motivo ao liberar', async () => {
    await abrir();
    parar();
    expect(campo('tipo').disabled).toBe(true);
    expect(campo('tipo').getAttribute('aria-describedby')).toBe('motivo-da-edicao');
    liberar();
    expect(campo('tipo').disabled).toBe(false);
    expect(campo('tipo').getAttribute('aria-describedby')).toBeNull();
  });

  it('mantém o aviso da edição depois do motivo', async () => {
    await abrir();
    parar();
    expect(campo('edicaoDoExame').disabled).toBe(true);
    expect(campo('edicaoDoExame').getAttribute('aria-describedby')).toBe(
      `motivo-da-edicao ${idDe('homologacao-sem-edicoes')}`,
    );
  });

  it('mantém a ajuda do motivo desfavorável depois do motivo da edição', async () => {
    await abrir();
    parar();
    expect(campo('motivoDesfavoravelCodigo').disabled).toBe(true);
    expect(campo('motivoDesfavoravelCodigo').getAttribute('aria-describedby')).toBe(
      `motivo-da-edicao ${idDe('homologacao-alternativas-0-condicoes-0-motivoDesfavoravelCodigo-ajuda')}`,
    );
  });

  it('mantém o problema local depois do motivo', async () => {
    await abrir(2023);
    parar();
    expect(campo('edicaoDoExame').getAttribute('aria-describedby')).toBe(
      `motivo-da-edicao ${idDe('homologacao-alternativas-0-condicoes-0-edicaoDoExame-erro')}`,
    );
  });

  it('ordena o motivo, o problema local e a recusa da edição', async () => {
    await abrir(2023);
    recusar('edicaoDoExame');
    parar();
    const base = 'homologacao-alternativas-0-condicoes-0-edicaoDoExame';
    expect(campo('edicaoDoExame').getAttribute('aria-describedby')).toBe(
      `motivo-da-edicao ${idDe(base + '-erro')} ${idDe(base + '-recusa')}`,
    );
  });

  it('ordena o motivo, a recusa e a ajuda do motivo desfavorável', async () => {
    await abrir();
    recusar('motivoDesfavoravelCodigo');
    parar();
    const base = 'homologacao-alternativas-0-condicoes-0-motivoDesfavoravelCodigo';
    expect(campo('motivoDesfavoravelCodigo').getAttribute('aria-describedby')).toBe(
      `motivo-da-edicao ${idDe(base + '-recusa')} ${idDe(base + '-ajuda')}`,
    );
  });

  it('retira o motivo dos demais campos quando a edição é liberada', async () => {
    await abrir();
    parar();
    liberar();
    expect(campo('edicaoDoExame').disabled).toBe(true);
    expect(campo('edicaoDoExame').getAttribute('aria-describedby')).toBe(
      idDe('homologacao-sem-edicoes'),
    );
    expect(campo('motivoDesfavoravelCodigo').disabled).toBe(false);
    expect(campo('motivoDesfavoravelCodigo').getAttribute('aria-describedby')).toBe(
      idDe('homologacao-alternativas-0-condicoes-0-motivoDesfavoravelCodigo-ajuda'),
    );
  });

  it('recusa a remoção sem mudar o rascunho nem o foco', async () => {
    await abrir();
    parar();
    const anterior = JSON.stringify(tela.store.draft());
    const botao = remover();
    expect(botao.disabled).toBe(false);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.getAttribute('aria-describedby')).toBe('motivo-da-edicao');
    const apoio = apoioComFoco();
    botao.click();
    tela.detectar();
    await proximoPasso();
    expect(document.activeElement).toBe(apoio);
    expect(JSON.stringify(tela.store.draft())).toBe(anterior);
  });

  it('libera a remoção sem aria-disabled nem motivo e mantém o elemento do motivo único', async () => {
    await abrir();
    parar();
    liberar();
    expect(remover().hasAttribute('aria-disabled')).toBe(false);
    expect(remover().getAttribute('aria-describedby')).toBeNull();
    expect(tela.nativo.querySelectorAll('#motivo-da-edicao')).toHaveLength(1);
    expect(idsRepetidos(tela.nativo)).toEqual([]);
  });
});
