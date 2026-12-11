import { escolherCurso, escolherSegunda } from './campo-de-curso.page.testing';
import { HttpHeaders } from '@angular/common/http';
import { apiFailure } from '@uniplus/shared-core/http';
import { passarOTempo } from '@uniplus/shared-testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  botao,
  CenarioDaInscricao,
  DIREITO,
  ENGENHARIA,
  inscricao,
  MEDICINA,
  RESPONDIDA,
} from './inscricao-do-candidato.page.testing';

describe('escolha da lista de espera na inscrição', () => {
  let cenario: CenarioDaInscricao;
  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
  });
  afterEach(() => cenario.encerrar());

  function preparar(indicacao: string | null, pede = true): void {
    const anterior = inscricao({
      ...RESPONDIDA,
      ofertaCursoId: MEDICINA.id,
      ofertaCursoSegundaOpcaoId: DIREITO.id,
    });
    cenario.servico.ofertas = [MEDICINA, DIREITO, ENGENHARIA];
    cenario.servico.opcoes = 2;
    cenario.servico.inscricao = {
      ...anterior,
      escolhasDeCurso: {
        ...anterior.escolhasDeCurso,
        indicaCursoDaListaDeEspera: pede,
        ofertaCursoListaDeEsperaId: indicacao,
      },
    };
  }

  function opcao(tela: HTMLElement, valor: string): HTMLInputElement {
    return tela.querySelector(`[name="lista-de-espera"][value="${valor}"]`) as HTMLInputElement;
  }

  async function escolher(tela: HTMLElement, valor: string): Promise<void> {
    opcao(tela, valor).click();
    cenario.fixture.detectChanges();
    await passarOTempo(0);
  }

  it('trocar a primeira opção limpa a indicação e anuncia o aviso', async () => {
    preparar(MEDICINA.id);
    const tela = await cenario.abrir();
    await escolherCurso(cenario.fixture, tela, ENGENHARIA.id);
    expect(tela.querySelector('[name="lista-de-espera"]:checked')).toBeNull();
    expect(tela.textContent).toContain(
      'A indicação da lista de espera foi limpa. Escolha novamente.',
    );
    expect(tela.querySelector('[aria-live="polite"]')?.textContent).toContain('foi limpa');
  });

  it('anuncia as duas limpezas ao trocar a primeira pelo curso da segunda', async () => {
    preparar(MEDICINA.id);
    const tela = await cenario.abrir();
    await escolherCurso(cenario.fixture, tela, DIREITO.id);
    const anuncio = tela.querySelector('[aria-live="polite"]')?.textContent;
    expect(anuncio).toContain('A indicação da lista de espera foi limpa.');
    expect(anuncio).toContain('A 2ª opção foi limpa');
    expect(tela.textContent).toContain('A indicação da lista de espera foi limpa.');
    expect(tela.textContent).toContain('A 2ª opção foi limpa');
  });

  it('retirar a segunda opção limpa a indicação e avisa', async () => {
    preparar(DIREITO.id);
    const tela = await cenario.abrir();
    await escolherSegunda(cenario.fixture, tela, '');
    expect(tela.querySelector('[name="lista-de-espera"]:checked')).toBeNull();
    expect(tela.textContent).toContain('A indicação da lista de espera foi limpa.');
  });

  it('reabre o rascunho com o curso marcado', async () => {
    preparar(DIREITO.id);
    const tela = await cenario.abrir();
    expect(opcao(tela, DIREITO.id).checked).toBe(true);
  });

  it('reabre o rascunho sem curso sem marcar uma resposta', async () => {
    preparar(null);
    const tela = await cenario.abrir();
    expect(tela.querySelector('[name="lista-de-espera"]:checked')).toBeNull();
  });

  it.each([['curso', MEDICINA.id, MEDICINA.id]])(
    'salva a resposta de %s',
    async (_nome, resposta, esperado) => {
      preparar(null);
      const tela = await cenario.abrir();
      await escolher(tela, resposta);
      await cenario.clicar(botao(tela, 'Salvar rascunho'));
      expect(cenario.servico.salvos[0].ofertaCursoListaDeEsperaId).toBe(esperado);
    },
  );

  it.each([['curso', DIREITO.id, DIREITO.id]])(
    'envia a resposta de %s',
    async (_nome, resposta, esperado) => {
      preparar(null);
      const tela = await cenario.abrir();
      await escolher(tela, resposta);
      await cenario.irAoUltimoPasso(tela);
      await cenario.clicar(botao(tela, 'Enviar inscrição'));
      expect(cenario.servico.enviados[0].ofertaCursoListaDeEsperaId).toBe(esperado);
    },
  );

  it('não mostra nem envia indicação quando o edital não pede', async () => {
    preparar(null, false);
    const tela = await cenario.abrir();
    expect(tela.querySelector('[name="lista-de-espera"]')).toBeNull();
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));
    expect(cenario.servico.enviados[0].ofertaCursoListaDeEsperaId).toBeNull();
  });

  it.each([
    ['lista_de_espera_nao_prevista', 'O edital não pede a indicação do curso da lista de espera'],
    [
      'lista_de_espera_fora_das_opcoes',
      'O curso da lista de espera não está entre as opções escolhidas',
    ],
  ])('mostra a recusa %s junto à pergunta e focaliza o campo', async (codigo, mensagem) => {
    preparar(MEDICINA.id);
    const completo = `uniplus.selecao.inscricao.${codigo}`;
    cenario.servico.recusaDoEnvio = apiFailure(
      {
        type: 'about:blank',
        title: mensagem,
        status: 422,
        code: completo,
        traceId: '',
        errors: [{ field: 'ofertaCursoListaDeEsperaId', code: completo, message: mensagem }],
      },
      422,
      new HttpHeaders(),
    );
    const tela = await cenario.abrir();
    await cenario.irAoPasso(tela, 'Dados pessoais');
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));
    await passarOTempo(0);
    expect(tela.querySelector('#lista-erro')?.textContent).toContain(mensagem);
    expect(document.activeElement).toBe(opcao(tela, MEDICINA.id));
  });
});
