import type { DocumentoDoResultadoDto } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ArquivosNaTela,
  DO_DOCUMENTO,
  arquivo,
  documentoCom,
  endereco,
} from './arquivos-para-assinar.testing';
import { PAUSA_ENTRE_DOWNLOADS_EM_MS } from '../documento-gerado/download-dos-arquivos.service';

describe('ArquivosParaAssinarComponent: o download', () => {
  let tela: ArquivosNaTela;

  beforeEach(() => {
    vi.useFakeTimers();
    tela = new ArquivosNaTela();
  });

  afterEach(() => {
    // Restaurados antes da conferência: se ela falhar, o teste seguinte começa limpo.
    vi.restoreAllMocks();
    vi.useRealTimers();
    tela.controller.verify();
  });

  const host = () => tela.host();
  const texto = () => tela.texto();
  const andamento = () => tela.andamento();
  const botao = (nome: string) => tela.botao(nome);
  const estabilizar = (esperaEmMs?: number) => tela.estabilizar(esperaEmMs);
  const abrir = (documento?: DocumentoDoResultadoDto, podeBaixar?: boolean) =>
    tela.abrir(documento, podeBaixar);
  const clicar = (nome: string) => tela.clicar(nome);
  const acesso = (parte: number) => tela.acesso(parte);
  const entregar = (parte: number) => tela.entregar(parte);
  const recusar = (parte: number) => tela.recusar(parte);

  it('baixa um arquivo sem abrir aba e sem guardar o endereço', async () => {
    const abrirJanela = vi.spyOn(window, 'open');
    await abrir();

    await clicar('Baixar anexo-i-parte-2.pdf');
    expect(andamento()).toBe('Baixando o arquivo…');
    await entregar(2);

    expect(tela.baixados).toEqual([endereco(2)]);
    expect(abrirJanela).not.toHaveBeenCalled();
    expect(document.body.innerHTML).not.toContain(endereco(2));
    expect(andamento()).toBe('');
  });

  it('baixa todos em sequência, um acesso por arquivo, dizendo em qual está', async () => {
    await abrir();

    await clicar('Baixar todos');
    for (const parte of [1, 2, 3]) {
      expect(andamento()).toBe(`Baixando ${parte} de 3…`);
      await entregar(parte);
      if (parte < 3) {
        tela.controller.expectNone(`${DO_DOCUMENTO}/arquivos/arquivo-${parte + 1}/acesso`);
        await estabilizar(PAUSA_ENTRE_DOWNLOADS_EM_MS);
      }
    }

    expect(tela.baixados).toEqual([endereco(1), endereco(2), endereco(3)]);
  });

  it('não começa outro download enquanto um está em curso', async () => {
    await abrir();
    await clicar('Baixar todos');

    await clicar('Baixar anexo-i-parte-3.pdf');
    await clicar('Baixar todos');

    const todos = botao('Baixar todos') as HTMLButtonElement;
    expect(todos.getAttribute('aria-disabled')).toBe('true');
    expect(todos.getAttribute('aria-describedby')).toContain('resultado-andamento-do-download');
    await entregar(1);
    await estabilizar(PAUSA_ENTRE_DOWNLOADS_EM_MS);
    await entregar(2);
    await estabilizar(PAUSA_ENTRE_DOWNLOADS_EM_MS);
    await entregar(3);
    expect(tela.baixados).toHaveLength(3);
  });

  it('informa o andamento no botão de abrir assinado enquanto outro arquivo é baixado', async () => {
    const assinado = { ...arquivo(1), assinadoConfirmado: { id: 'assinado-1', confirmadoEm: '' } };
    await abrir(documentoCom({ arquivos: [assinado, arquivo(2)] }));
    await clicar('Baixar anexo-i-parte-2.pdf');

    const abrirAssinado = botao('Abrir assinado de anexo-i-parte-1.pdf') as HTMLButtonElement;
    const motivo = host().querySelector(`#${abrirAssinado.getAttribute('aria-describedby')}`);
    expect(abrirAssinado.disabled).toBe(false);
    expect(abrirAssinado.getAttribute('aria-disabled')).toBe('true');
    expect(motivo?.textContent).toContain('Baixando o arquivo');
    await clicar('Abrir assinado de anexo-i-parte-1.pdf');
    tela.controller.expectNone(`${DO_DOCUMENTO}/arquivos/arquivo-1/assinado/assinado-1/acesso`);
    await entregar(2);
    expect(abrirAssinado.hasAttribute('aria-disabled')).toBe(false);
    expect(abrirAssinado.hasAttribute('aria-describedby')).toBe(false);
  });

  it('para na primeira recusa, leva o foco ao motivo e continua dali quando pedem', async () => {
    await abrir();
    await clicar('Baixar todos');
    await entregar(1);
    await estabilizar(PAUSA_ENTRE_DOWNLOADS_EM_MS);

    await recusar(2);
    await estabilizar(PAUSA_ENTRE_DOWNLOADS_EM_MS);

    const aviso = host().querySelector('[role="alert"]') as HTMLElement;
    expect(aviso.textContent).toContain('anexo-i-parte-2.pdf: O arquivo não está mais disponível');
    expect(document.activeElement?.contains(aviso)).toBe(true);
    expect(document.activeElement?.getAttribute('tabindex')).toBe('-1');
    expect(tela.baixados).toEqual([endereco(1)]);

    await clicar('Continuar o download');
    expect(document.activeElement?.id).toBe('resultado-arquivos-titulo');
    expect(andamento()).toBe('Baixando 2 de 3…');
    await entregar(2);
    await estabilizar(PAUSA_ENTRE_DOWNLOADS_EM_MS);
    await entregar(3);
    expect(tela.baixados).toEqual([endereco(1), endereco(2), endereco(3)]);
    expect(host().querySelector('[role="alert"]')).toBeNull();
  });

  it('ao terminar de baixar todos, diz quantos pediu e manda conferir a pasta', async () => {
    await abrir();
    await clicar('Baixar todos');
    await entregar(1);
    await estabilizar(PAUSA_ENTRE_DOWNLOADS_EM_MS);
    await entregar(2);
    await estabilizar(PAUSA_ENTRE_DOWNLOADS_EM_MS);
    await entregar(3);

    expect(andamento()).toBe(
      'Foram pedidos 3 arquivos. Confira se os 3 estão na sua pasta de downloads.',
    );

    await clicar('Baixar anexo-i-parte-2.pdf');
    expect(andamento()).toBe('Baixando o arquivo…');
    await entregar(2);
    expect(andamento()).toBe('');
  });

  it('um arquivo avulso depois da recusa não tira o «Continuar o download»', async () => {
    await abrir();
    await clicar('Baixar todos');
    await recusar(1);

    await clicar('Baixar anexo-i-parte-3.pdf');
    expect(botao('Continuar o download')?.getAttribute('aria-disabled')).toBe('true');
    await entregar(3);

    expect(andamento()).toBe('');
    await clicar('Continuar o download');
    expect(andamento()).toBe('Baixando 1 de 3…');
    await entregar(1);
    await estabilizar(PAUSA_ENTRE_DOWNLOADS_EM_MS);
    await entregar(2);
    await estabilizar(PAUSA_ENTRE_DOWNLOADS_EM_MS);
    await entregar(3);
    expect(andamento()).toContain('Foram pedidos 3 arquivos.');
  });

  it('não tira o foco de quem já saiu da seção quando a recusa chega', async () => {
    const fora = document.body.appendChild(document.createElement('button'));
    await abrir();
    await clicar('Baixar todos');
    fora.focus();

    await recusar(1);

    expect(host().querySelector('[role="alert"]')).not.toBeNull();
    expect(document.activeElement).toBe(fora);
    fora.remove();
  });

  it('a recusa do arquivo avulso aparece ao lado da sequência parada e recebe o foco', async () => {
    await abrir();
    await clicar('Baixar todos');
    await recusar(1);

    await clicar('Baixar anexo-i-parte-3.pdf');
    await recusar(3);

    const [daSequencia, doArquivo] = Array.from(host().querySelectorAll('[role="alert"]'));
    expect(daSequencia.textContent).toContain('anexo-i-parte-1.pdf');
    expect(doArquivo.textContent).toContain('anexo-i-parte-3.pdf');
    expect(document.activeElement?.contains(doArquivo)).toBe(true);
    expect(botao('Continuar o download')).toBeDefined();
  });

  it('não oferece continuar quando o pedido era de um arquivo só', async () => {
    await abrir();
    await clicar('Baixar anexo-i-parte-1.pdf');

    await recusar(1);

    expect(texto()).toContain('Não foi possível baixar o arquivo');
    expect(botao('Continuar o download')).toBeUndefined();
    expect(botao('Baixar anexo-i-parte-1.pdf')?.hasAttribute('aria-disabled')).toBe(false);
  });

  it('sair da tela cancela o pedido em curso e nada mais é baixado', async () => {
    await abrir();
    await clicar('Baixar todos');
    const emCurso = acesso(1);

    tela.fixture.destroy();
    await vi.advanceTimersByTimeAsync(PAUSA_ENTRE_DOWNLOADS_EM_MS * 3);

    expect(emCurso.cancelled).toBe(true);
    expect(tela.baixados).toEqual([]);
  });

  it('sair da tela entre dois arquivos interrompe a sequência', async () => {
    await abrir();
    await clicar('Baixar todos');
    await entregar(1);

    tela.fixture.destroy();
    await vi.advanceTimersByTimeAsync(PAUSA_ENTRE_DOWNLOADS_EM_MS * 3);

    expect(tela.baixados).toEqual([endereco(1)]);
    tela.controller.expectNone(`${DO_DOCUMENTO}/arquivos/arquivo-2/acesso`);
  });

  it('abandona a sequência quando os arquivos passam a ser de outro documento', async () => {
    await abrir();
    await clicar('Baixar todos');
    const emCurso = acesso(1);

    tela.fixture.componentRef.setInput('documento', documentoCom({ id: 'documento-2' }));
    await estabilizar(PAUSA_ENTRE_DOWNLOADS_EM_MS * 3);

    expect(emCurso.cancelled).toBe(true);
    expect(andamento()).toBe('');
    expect(botao('Baixar todos')?.hasAttribute('aria-disabled')).toBe(false);
  });

  it('cancela o download em curso quando a permissão é retirada', async () => {
    await abrir();
    await clicar('Baixar todos');
    const emCurso = acesso(1);

    tela.fixture.componentRef.setInput('podeBaixar', false);
    await estabilizar(PAUSA_ENTRE_DOWNLOADS_EM_MS * 3);
    tela.controller.expectOne(DO_DOCUMENTO).flush(documentoCom({ contaPodeAbrirArquivos: false }));
    await estabilizar();

    expect(emCurso.cancelled).toBe(true);
    expect(andamento()).toBe('');
    expect(tela.baixados).toEqual([]);
    tela.controller.expectNone(`${DO_DOCUMENTO}/arquivos/arquivo-2/acesso`);
  });

  it('não permite continuar a sequência após retirar a permissão', async () => {
    await abrir();
    await clicar('Baixar todos');
    await recusar(1);
    expect(botao('Continuar o download')).toBeDefined();

    tela.fixture.componentRef.setInput('podeBaixar', false);
    await estabilizar();
    tela.controller.expectOne(DO_DOCUMENTO).flush(documentoCom({ contaPodeAbrirArquivos: false }));
    await estabilizar();

    expect(botao('Continuar o download')).toBeUndefined();
    tela.fixture.componentRef.setInput('podeBaixar', true);
    await estabilizar();
    tela.controller.expectOne(DO_DOCUMENTO).flush(documentoCom());
    await estabilizar();
    expect(botao('Continuar o download')).toBeUndefined();
  });
});
