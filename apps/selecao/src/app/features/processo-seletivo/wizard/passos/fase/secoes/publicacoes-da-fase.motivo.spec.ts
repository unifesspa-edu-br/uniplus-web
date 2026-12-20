import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { usarFase, type ContextoDaFase } from '../fase-passo.testing';
import { fase, proximoPasso } from '../fase.testing';
import { ReleituraDosIdentificadores } from '../../cronograma/servicos/releitura-dos-identificadores.service';
import { idsRepetidos } from '../../../../processo-seletivo.page.testing';

function exigir<T>(valor: T | null | undefined): T {
  if (valor == null) throw new Error('Elemento não encontrado');
  return valor;
}

describe('motivo da indisponibilidade das publicações', () => {
  let tela: ContextoDaFase;
  const motivo = signal<string | null>(null);
  beforeEach(() => {
    motivo.set(null);
    TestBed.overrideProvider(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, { useValue: motivo });
  });
  usarFase((montada) => {
    tela = montada;
  });

  function pararEdicao(): void {
    tela.comCronograma(fase({ produtos: [{ atoCodigo: 'RESULTADO_FINAL', papel: null }] }));
    const aviso = document.createElement('span');
    aviso.id = 'motivo-da-edicao';
    tela.nativo.append(aviso);
    motivo.set(aviso.id);
    tela.store.salvando.set(true);
    tela.detectar();
    expect(tela.nativo.querySelector('#motivo-da-edicao')).toBe(aviso);
    expect(idsRepetidos(tela.nativo)).toEqual([]);
  }

  function liberarEdicao(): void {
    motivo.set(null);
    tela.store.salvando.set(false);
    tela.detectar();
  }

  function conferirBotaoParado(botao: HTMLButtonElement): void {
    const anterior = JSON.stringify(tela.store.draft().cronograma.fases[0]);
    expect(botao.hasAttribute('disabled')).toBe(false);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.getAttribute('aria-describedby')).toBe('motivo-da-edicao');
    botao.click();
    tela.detectar();
    expect(JSON.stringify(tela.store.draft().cronograma.fases[0])).toBe(anterior);
    liberarEdicao();
    expect(botao.hasAttribute('aria-disabled')).toBe(false);
    expect(botao.hasAttribute('aria-describedby')).toBe(false);
  }

  function seletor(nome: string): HTMLSelectElement {
    return exigir(
      tela.nativo.querySelector<HTMLSelectElement>(`#fase-AVALIACAO-produto-${nome}-0`),
    );
  }

  async function conferirSeletor(nome: string): Promise<void> {
    pararEdicao();
    await proximoPasso();
    tela.detectar();
    const campo = seletor(nome);
    expect(campo.disabled).toBe(true);
    expect(campo.getAttribute('aria-describedby')?.split(' ')[0]).toBe('motivo-da-edicao');
    liberarEdicao();
    expect(campo.getAttribute('aria-describedby')).not.toContain('motivo-da-edicao');
  }

  it('liga Remover ao motivo e recusa o clique durante a gravação', () => {
    pararEdicao();
    const botao = exigir(
      tela.nativo.querySelector<HTMLButtonElement>(
        '[aria-label="Remover a publicação 1 desta fase"]',
      ),
    );
    conferirBotaoParado(botao);
  });

  it('liga Acrescentar publicação ao motivo e recusa o clique durante a gravação', () => {
    pararEdicao();
    const botao = exigir(
      tela.nativo.querySelector<HTMLButtonElement>('#fase-AVALIACAO-produto-acrescentar'),
    );
    conferirBotaoParado(botao);
  });

  it('apresenta o motivo primeiro no seletor Publicação durante a gravação', async () => {
    await conferirSeletor('ato');
  });

  it('apresenta o motivo primeiro no seletor Papel durante a gravação', async () => {
    await conferirSeletor('papel');
  });

  it('explica que o ato precisa ser escolhido antes do papel', () => {
    tela.comCronograma(fase({ produtos: [{ atoCodigo: '', papel: null }] }));
    const campo = exigir(tela.nativo.querySelector('#fase-AVALIACAO-produto-papel-0'));
    const id = 'fase-AVALIACAO-produto-0-papel-sem-ato';
    expect(campo.getAttribute('aria-describedby')).toContain(id);
    expect(tela.nativo.querySelector(`#${id}`)?.textContent?.trim()).toBe(
      'Escolha o ato antes de escolher o papel.',
    );
  });
  it('mantém a ajuda para ato que não é resultado', () => {
    tela.comCronograma(fase({ produtos: [{ atoCodigo: 'COMUNICADO', papel: null }] }));
    expect(
      tela.nativo
        .querySelector('#fase-AVALIACAO-produto-papel-0')
        ?.getAttribute('aria-describedby'),
    ).toContain('fase-AVALIACAO-produtos-ajuda');
  });

  it('desabilita o papel durante a leitura de identificadores', async () => {
    tela.comCronograma(fase({ produtos: [{ atoCodigo: 'RESULTADO_FINAL', papel: null }] }));
    TestBed.inject(ReleituraDosIdentificadores).pendente.set('fases');
    tela.detectar();
    await proximoPasso();
    tela.detectar();
    expect(
      tela.nativo.querySelector<HTMLSelectElement>('#fase-AVALIACAO-produto-papel-0')?.disabled,
    ).toBe(true);
  });

  it('mantém identificadores únicos com várias publicações', () => {
    tela.comCronograma(
      fase({
        produtos: [
          { atoCodigo: '', papel: null },
          { atoCodigo: '', papel: null },
        ],
      }),
    );
    expect(idsRepetidos(tela.nativo)).toEqual([]);
  });

  it('leva o foco ao botão de acrescentar depois de remover', () => {
    tela.comCronograma(fase({ produtos: [{ atoCodigo: 'RESULTADO_FINAL', papel: null }] }));
    document.body.append(tela.nativo);
    const remover = exigir(
      tela.nativo.querySelector<HTMLButtonElement>(
        '[aria-label="Remover a publicação 1 desta fase"]',
      ),
    );
    remover.focus();
    remover.click();
    tela.detectar();
    expect(document.activeElement).toBe(
      tela.nativo.querySelector('#fase-AVALIACAO-produto-acrescentar'),
    );
    tela.nativo.remove();
  });

  it('mantém o foco ao tentar remover com a edição parada', () => {
    tela.comCronograma(fase({ produtos: [{ atoCodigo: 'RESULTADO_FINAL', papel: null }] }));
    document.body.append(tela.nativo);
    tela.store.salvando.set(true);
    tela.detectar();
    const remover = exigir(
      tela.nativo.querySelector<HTMLButtonElement>(
        '[aria-label="Remover a publicação 1 desta fase"]',
      ),
    );
    remover.focus();
    remover.click();
    tela.detectar();
    expect(document.activeElement).toBe(remover);
    tela.nativo.remove();
  });
});
