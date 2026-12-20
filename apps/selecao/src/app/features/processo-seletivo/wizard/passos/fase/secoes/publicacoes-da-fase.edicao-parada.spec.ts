import { describe, expect, it } from 'vitest';
import { usarFase, type ContextoDaFase } from '../fase-passo.testing';
import { fase } from '../fase.testing';
import type { PublicacoesDaFaseComponent } from './publicacoes-da-fase.component';

const operacoes: [string, (publicacoes: PublicacoesDaFaseComponent) => void][] = [
  ['acrescentar produto', (publicacoes) => publicacoes.acrescentarProduto()],
  ['remover produto', (publicacoes) => publicacoes.removerProduto(0)],
  ['escolher ato', (publicacoes) => publicacoes.escolherAto(0, 'OUTRO')],
  ['escolher papel', (publicacoes) => publicacoes.escolherPapel(0, 'DEFINITIVO')],
];

describe('edição das publicações da fase', () => {
  let tela: ContextoDaFase;
  usarFase((montada) => {
    tela = montada;
  });

  it.each(operacoes)('não escreve ao %s com a edição parada', (_, operar) => {
    tela.comCronograma(fase({ produtos: [{ atoCodigo: 'COMUNICADO', papel: null }] }));
    const publicacoes = tela.publicacoes();
    tela.detectar();
    const anterior = JSON.stringify(tela.store.draft().cronograma.fases[0]);
    tela.store.salvando.set(true);
    operar(publicacoes);
    tela.detectar();
    expect(JSON.stringify(tela.store.draft().cronograma.fases[0])).toBe(anterior);
  });

  it('escreve as publicações com a edição liberada', () => {
    tela.comCronograma(fase({ produtos: [{ atoCodigo: 'COMUNICADO', papel: null }] }));
    tela.publicacoes().acrescentarProduto();
    tela.detectar();
    expect(tela.store.draft().cronograma.fases[0].produtos).toHaveLength(2);
  });
});
