import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { of, Subject } from 'rxjs';
import { HttpHeaders } from '@angular/common/http';
import { apiFailure } from '@uniplus/shared-core/http';
import type { ApiResult } from '@uniplus/shared-core/http';
import type { InscricaoDto } from '@uniplus/shared-data/selecao';
import { digitarNoCampo, escolherCurso } from './campo-de-curso.page.testing';
import { DOIS_FORMULARIOS } from './formularios-da-inscricao.testing';
import { LeituraDaInscricao } from './leitura-da-inscricao';
import { AnuncioDaInscricao } from './anuncio-da-inscricao';
import {
  CenarioDaInscricao,
  botao,
  campoDe,
  DIREITO,
  ENGENHARIA,
  inscricao,
  MEDICINA,
  RESPONDIDA,
} from './inscricao-do-candidato.page.testing';
import { observarAvisos } from './avisos-da-pagina.testing';

describe('ocorrências de anúncio na inscrição', () => {
  let cenario: CenarioDaInscricao;
  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
  });
  afterEach(() => cenario.encerrar());

  it('anuncia duas recusas de salvamento iguais', async () => {
    prepararRecusaRepetida(cenario);
    const tela = await cenario.abrir();
    const textos = observarAvisos(tela);
    await cenario.clicar(botao(tela, 'Salvar rascunho'));
    await cenario.clicar(botao(tela, 'Salvar rascunho'));
    expect(textos).toHaveLength(2);
    expect(textos[0]).toBe(textos[1]);
  });

  it('anuncia novamente a limpeza da lista de espera', async () => {
    prepararListaDeEspera(cenario);
    const tela = await cenario.abrir();
    const textos = observarAvisos(tela);
    await limparListaDeEsperaDuasVezes(cenario, tela);
    expect(textos).toEqual(
      Array(2).fill('A indicação da lista de espera foi limpa. Escolha novamente.'),
    );
  });

  it('anuncia cada clique no mesmo formulário', async () => {
    cenario.servico.formularios = DOIS_FORMULARIOS;
    const tela = await cenario.abrir();
    const textos = observarAvisos(tela);
    const passo = tela.querySelectorAll<HTMLElement>(
      'nav[aria-label="Formulários da inscrição"] button',
    )[1];
    await cenario.clicar(passo);
    await cenario.clicar(passo);
    expect(textos).toEqual(Array(2).fill('Formulário 2 de 2: Dados acadêmicos.'));
  });

  it('não anuncia ao digitar, atualizar ou reler sem ação de anúncio', async () => {
    const tela = await cenario.abrir();
    const textos = observarAvisos(tela);
    campoDe(tela, 'NOME').value = 'Resposta';
    campoDe(tela, 'NOME').dispatchEvent(new Event('input'));
    cenario.fixture.detectChanges();
    cenario.fixture.detectChanges();
    cenario.fixture.debugElement.injector.get(LeituraDaInscricao).recarregar();
    await cenario.atenderOFormulario();
    expect(textos).toEqual([]);
  });

  it('esvazia a região ao iniciar gravação sem acrescentar parágrafo', async () => {
    const tela = await cenario.abrir();
    const anuncio = cenario.fixture.debugElement.injector.get(AnuncioDaInscricao);
    anuncio.dizer('Aviso anterior');
    cenario.fixture.detectChanges();
    await Promise.resolve();
    const textos = observarAvisos(tela);
    cenario.servico.salvar = () => new Subject<ApiResult<InscricaoDto>>();
    await cenario.clicar(botao(tela, 'Salvar rascunho'));
    expect(tela.querySelector('insc-regiao-de-aviso')?.textContent).toBe('');
    expect(textos).toEqual([]);
  });
});

const RECUSA_DE_SALVAMENTO = {
  type: 'about:blank',
  title: 'Recusada',
  status: 422,
  code: 'x.recusada',
  traceId: '',
  errors: [{ field: 'NOME', code: 'x.invalido', message: 'Nome não aceito.' }],
};

function prepararRecusaRepetida(cenario: CenarioDaInscricao): void {
  cenario.servico.salvar = () => of(apiFailure(RECUSA_DE_SALVAMENTO, 422, new HttpHeaders()));
}

function prepararListaDeEspera(cenario: CenarioDaInscricao): void {
  cenario.servico.ofertas = [MEDICINA, DIREITO, ENGENHARIA];
  cenario.servico.opcoes = 2;
  cenario.servico.inscricao = inscricao({
    ...RESPONDIDA,
    ofertaCursoId: MEDICINA.id,
    indicaCursoDaListaDeEspera: true,
  });
}

async function limparListaDeEsperaDuasVezes(
  cenario: CenarioDaInscricao,
  tela: HTMLElement,
): Promise<void> {
  marcarListaDeEspera(cenario, tela, MEDICINA.id);
  await escolherCurso(cenario.fixture, tela, ENGENHARIA.id);
  marcarListaDeEspera(cenario, tela, ENGENHARIA.id);
  digitarNoCampo(
    cenario.fixture,
    tela.querySelector('#inscricao-oferta input') as HTMLInputElement,
    '',
  );
  await escolherCurso(cenario.fixture, tela, MEDICINA.id);
}

function marcarListaDeEspera(cenario: CenarioDaInscricao, tela: HTMLElement, curso: string): void {
  (tela.querySelector(`[name="lista-de-espera"][value="${curso}"]`) as HTMLInputElement).click();
  cenario.fixture.detectChanges();
}
