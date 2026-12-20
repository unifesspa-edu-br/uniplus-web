import { describe, expect, it } from 'vitest';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { andamento, documento, montar } from './controles-da-retificacao.testing';

const fase = {
  chave: 'fase',
  tipoFaseCodigo: 'INSCRICAO',
  tipoFaseNome: 'Inscrição',
  noMesmoMomentoDaAnterior: false,
  bancasRequeridas: [],
};
const base: DocumentoDaConfiguracao = {
  ...documento,
  cronograma: { fases: [fase] },
  etapas: [{ chave: 'etapa', nome: 'Prova', faseChave: 'fase', bancas: [] }],
};

function secao(conteudo: HTMLElement, parte: 'fase' | 'etapa'): HTMLElement {
  const encontrada = conteudo.querySelector<HTMLElement>(
    `#retificacao-${parte}-${parte}-titulo`,
  )?.parentElement;
  expect(encontrada).toBeTruthy();
  if (!encontrada) throw new Error('Seção não encontrada');
  return encontrada;
}

function controles(secaoDaParte: HTMLElement) {
  const seletor = secaoDaParte.querySelector<HTMLSelectElement>('select[id$="-bancas-tipo"]');
  const botao = [...secaoDaParte.querySelectorAll('button')].find((item) =>
    item.textContent?.includes('Acrescentar banca'),
  );
  expect(seletor).toBeTruthy();
  expect(botao).toBeTruthy();
  if (!seletor || !botao) throw new Error('Controles não encontrados');
  return { seletor, botao };
}

describe('Primeira banca de fase ou etapa publicada', () => {
  it.each(['EM_ANDAMENTO', 'POR_COMECAR'])('acrescenta banca à fase %s', (situacao) => {
    andamento.set(new Map([['fase', situacao]]));
    const { tela, edicao } = montar(base);
    const { seletor, botao } = controles(secao(tela.nativeElement, 'fase'));
    expect(seletor.disabled).toBe(false);
    expect(botao.disabled).toBe(false);
    seletor.value = 'TIPO';
    seletor.dispatchEvent(new Event('change'));
    botao.click();
    tela.detectChanges();
    expect(edicao.documento()?.cronograma?.fases?.[0].bancasRequeridas).toEqual([
      expect.objectContaining({ tipoBancaCodigo: 'TIPO' }),
    ]);
  });

  it('acrescenta banca à etapa de fase em andamento', () => {
    andamento.set(new Map([['fase', 'EM_ANDAMENTO']]));
    const { tela, edicao } = montar(base);
    const { seletor, botao } = controles(secao(tela.nativeElement, 'etapa'));
    expect(seletor.disabled).toBe(false);
    expect(botao.disabled).toBe(false);
    seletor.value = 'TIPO';
    seletor.dispatchEvent(new Event('change'));
    botao.click();
    tela.detectChanges();
    expect(edicao.documento()?.etapas?.[0].bancas).toEqual([
      expect.objectContaining({ tipoBancaCodigo: 'TIPO' }),
    ]);
  });

  it.each(['fase', 'etapa'] as const)(
    'mantém %s em consulta quando a fase está concluída',
    (parte) => {
      andamento.set(new Map([['fase', 'CONCLUIDA']]));
      const { tela, edicao } = montar(base);
      const secaoDaParte = secao(tela.nativeElement, parte);
      const { seletor, botao } = controles(secaoDaParte);
      const anterior = structuredClone(edicao.documento());
      expect(secaoDaParte.textContent).toContain('Fase concluída: só consulta.');
      expect(seletor.disabled).toBe(true);
      expect(botao.disabled).toBe(false);
      expect(botao.getAttribute('aria-disabled')).toBe('true');
      botao.click();
      expect(edicao.documento()).toEqual(anterior);
    },
  );

  it('mantém a fase em consulta quando o andamento está ausente', () => {
    andamento.set(new Map());
    const { tela, edicao } = montar(base);
    const secaoDaFase = secao(tela.nativeElement, 'fase');
    const { botao } = controles(secaoDaFase);
    const anterior = structuredClone(edicao.documento());
    expect(secaoDaFase.textContent).toContain('Andamento da fase indisponível: só consulta.');
    expect(botao.disabled).toBe(false);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    botao.click();
    expect(edicao.documento()).toEqual(anterior);
  });

  it('mantém a seção ao retirar a última banca de fase publicada', () => {
    andamento.set(new Map([['fase', 'EM_ANDAMENTO']]));
    const { tela } = montar(documento);
    const secaoDaFase = secao(tela.nativeElement, 'fase');
    const retirar = secaoDaFase.querySelector<HTMLButtonElement>(
      'button[aria-label^="Retirar a "]',
    );
    expect(retirar).toBeTruthy();
    retirar?.click();
    tela.detectChanges();
    expect(controles(secao(tela.nativeElement, 'fase')).botao.disabled).toBe(false);
  });
});
