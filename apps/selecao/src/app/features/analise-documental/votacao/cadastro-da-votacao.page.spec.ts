import type { TestRequest } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import axe from 'axe-core';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { TelaDoCadastro, URL_DO_CADASTRO, cadastroAberto } from '../cadastro/cadastro.testing';
import { CadastroDaVotacaoPage } from './cadastro-da-votacao.page';
import { APURADA, APURADA_PARA_QUEM_CONDUZ, VOTACAO_ABERTA } from './votacao.testing';

const URL_DA_VOTACAO = `${URL_DO_CADASTRO}/votacao`;
const ROTA = convertToParamMap({
  id: 'p',
  faseId: 'f',
  etapaId: 'e',
  bancaId: 'b',
  avaliacaoId: 'a1',
});
const CADASTRO = cadastroAberto({
  atribuidaAMim: false,
  itensDeConferencia: [{ chave: 'c1', texto: 'Documento legível' }],
});

describe('CadastroDaVotacaoPage', () => {
  let tela: TelaDoCadastro<CadastroDaVotacaoPage>;

  beforeEach(() => {
    tela = new TelaDoCadastro(CadastroDaVotacaoPage, () => CADASTRO, [
      { provide: ActivatedRoute, useValue: { paramMap: of(ROTA) } },
    ]);
  });

  afterEach(() => tela.desmontar());

  function pedidoDaVotacao(): TestRequest {
    return tela.http.expectOne(URL_DA_VOTACAO);
  }

  /** Cada campo em consulta como «rótulo | valor». */
  function campos(): string[] {
    return tela.todos('ui-valor-em-consulta').map((campo) => {
      const rotulo = campo.querySelector('dt')?.textContent?.trim();
      return `${rotulo} | ${campo.querySelector('dd')?.textContent?.trim()}`;
    });
  }

  function integrantes(): string[] {
    return tela.todos('sel-situacao-da-votacao li').map((item) => item.textContent?.trim() ?? '');
  }

  async function abrirCom(votacao: object): Promise<void> {
    await tela.assentar();
    pedidoDaVotacao().flush(votacao);
    await tela.responder(CADASTRO);
  }

  it('diz quantos votos faltam e quem compõe a banca, sem dizer quem votou', async () => {
    await abrirCom(VOTACAO_ABERTA);

    expect(tela.texto()).toContain('Falta 1 voto para encerrar.');
    expect(campos()).toContain('Votos registrados | 1');
    expect(campos()).toContain('Mínimo de votos para encerrar | 2');
    expect(integrantes()).toEqual(['Presidência: Ana Souza', 'Integrante (você)']);
    expect(tela.texto()).not.toContain('Já votou');
    expect(tela.texto()).toContain('Comprovante de renda');
    expect(tela.titulos('h2')).not.toContain('Observações dos votos');
    expect(tela.titulos('h2')).not.toContain('Resultado da votação');
  });

  it('com mais votos que o mínimo, separa o que foi registrado do que se exige', async () => {
    const lugares = [1, 2, 3, 4, 5].map((ordem) => ({
      ...VOTACAO_ABERTA.lugares[1],
      lugarId: `l${ordem}`,
      souEu: false,
    }));
    const contagem = { votosNecessarios: 3, votosRegistrados: 4, faltam: 0 };

    await abrirCom({ ...VOTACAO_ABERTA, ...contagem, lugares });

    expect(campos()).toContain('Votos registrados | 4');
    expect(campos()).toContain('Mínimo de votos para encerrar | 3');
    expect(tela.texto()).toContain('Mínimo de votos alcançado para encerrar.');
    expect(tela.texto()).not.toContain('4 de 3');
    expect(integrantes()).toHaveLength(5);
  });

  it('da votação anterior sem decisão diz só isso, sem falar em empate', async () => {
    await abrirCom({ ...VOTACAO_ABERTA, numeroDaVotacao: 2, votacaoAnteriorSemDecisao: 1 });

    expect(tela.texto()).toContain('A votação 1 terminou sem decisão.');
    expect(tela.texto()).not.toMatch(/empate|maioria/i);
    expect(tela.titulos('h2')).not.toContain('Resultado da votação');
  });

  it('decidida a avaliação, mostra a todos o sentido apurado e o placar', async () => {
    await abrirCom(APURADA);

    expect(campos()).toContain('Sentido apurado | Desfavorável');
    expect(campos()).toContain('Forma do resultado | Maioria');
    expect(campos()).toContain('Votos favoráveis | 0');
    expect(campos()).toContain('Votos desfavoráveis | 2');
    expect(tela.titulos('h2')).not.toContain('Observações dos votos');
    expect(tela.texto()).not.toContain('para encerrar');
  });

  it('a quem conduz mostra as observações separadas por sentido', async () => {
    await abrirCom(APURADA_PARA_QUEM_CONDUZ);

    expect(tela.titulos('h3')).toContain('Em votos favoráveis');
    expect(tela.titulos('h3')).toContain('Em votos desfavoráveis');
    const secao = tela.um('sel-resultado-da-votacao').textContent ?? '';
    expect(secao).toContain('Nenhuma observação.');
    expect(secao).toContain('Não confere com o documento.');
    expect(secao).not.toContain('Ana Souza');
  });

  it('com o resultado em tela, não há violação de estrutura nem de nomes', async () => {
    await abrirCom(APURADA_PARA_QUEM_CONDUZ);

    // O jsdom não desenha: o contraste se confere nas folhas de estilo do shared-ui.
    const resultado = await axe.run(tela.elemento, {
      rules: { region: { enabled: false }, 'color-contrast': { enabled: false } },
    });

    expect(resultado.violations.map((violacao) => violacao.id)).toEqual([]);
  });

  it('atualizar relê a votação sem reler o cadastro', async () => {
    await abrirCom(VOTACAO_ABERTA);

    await tela.clicar('Atualizar votação');
    pedidoDaVotacao().flush({ ...VOTACAO_ABERTA, votosRegistrados: 2, faltam: 0 });
    await tela.assentar();

    expect(campos()).toContain('Votos registrados | 2');
  });

  it('sem acesso à votação, tira os dados do cadastro da tela', async () => {
    await tela.assentar();
    await tela.responder(CADASTRO);
    await tela.recusar(pedidoDaVotacao(), 404, {});

    expect(tela.texto()).toContain('Não foi possível abrir este cadastro');
    expect(tela.texto()).not.toContain('Pessoa Candidata 1');
  });

  it('com falha na leitura da votação, oferece tentar de novo e conserva o cadastro', async () => {
    await tela.assentar();
    await tela.responder(CADASTRO);
    await tela.recusar(pedidoDaVotacao(), 500, {});

    expect(tela.texto()).toContain('Não foi possível carregar a votação');
    expect(tela.texto()).toContain('Pessoa Candidata 1');
    expect(tela.todos('ui-falha-de-leitura button')).toHaveLength(1);
  });
});
