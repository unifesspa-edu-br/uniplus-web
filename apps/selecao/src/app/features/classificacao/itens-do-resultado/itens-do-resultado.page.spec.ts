import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { TrilhaContextual } from '../../../trilha-contextual';
import { PREVISTOS, abrirClassificacao, previstos } from '../classificacao.testing';

const ITENS = '/processo-seletivo/p1/classificacao';

describe('ItensDoResultadoPage', () => {
  it('lista só os itens que publicam a classificação, com o link de cada um', async () => {
    const tela = await abrirClassificacao(ITENS);

    await tela.responder(PREVISTOS, previstos());

    const links = [...tela.raiz().querySelectorAll('li a')];
    expect(links.map((link) => [link.textContent?.trim(), link.getAttribute('href')])).toEqual([
      ['Resultado preliminar', `${ITENS}/r1`],
      ['Resultado final — Definitivo', `${ITENS}/r2`],
    ]);
  });

  it('diz quando o edital não declara item que publique a classificação', async () => {
    const tela = await abrirClassificacao(ITENS);

    await tela.responder(PREVISTOS, { fases: [], etapasSemFase: [] });

    expect(tela.texto()).toContain('O edital não declara item que publique a classificação');
  });

  it('diz que a pessoa não tem acesso quando a API recusa a lista', async () => {
    const tela = await abrirClassificacao(ITENS);

    await tela.responder(PREVISTOS, { title: 'Recusado', status: 403 }, 403);

    expect(tela.texto()).toContain('Você não tem acesso a esta consulta');
  });

  it('leva à trilha o nível da classificação', async () => {
    await abrirClassificacao(ITENS);

    expect(TestBed.inject(TrilhaContextual).itens()).toEqual([
      { label: 'Início', routerLink: '/' },
      { label: 'Processo seletivo' },
      { label: 'Classificação' },
    ]);
  });
});
