import { afterEach, describe, expect, it } from 'vitest';
import { problema } from '../ofertas-curso.testing';
import { camposDosDetalhes } from '../valores-da-oferta.testing';
import {
  MEDICINA,
  PaginaDasTurmas,
  URL_DA_OFERTA,
  URL_DAS_TURMAS,
  abrirTurmas,
} from './turmas-de-ingresso.testing';

const NAO_ENCONTRADA = 'uniplus.configuracao.oferta_curso.nao_encontrada';

const voltar = (pagina: PaginaDasTurmas): HTMLAnchorElement | null =>
  pagina.raiz.querySelector('a.cfg-voltar');

const tentarNovamente = (pagina: PaginaDasTurmas): HTMLButtonElement | undefined =>
  Array.from(pagina.raiz.querySelectorAll('button')).find((botao) =>
    botao.textContent?.includes('Tentar novamente'),
  );

describe('TurmasDeIngressoPage', () => {
  let pagina: PaginaDasTurmas;

  afterEach(() => pagina.http.verify());

  it('leva o foco ao título da página', async () => {
    pagina = await abrirTurmas();
    await pagina.responder();

    expect(document.activeElement).toBe(pagina.raiz.querySelector('h1'));
    expect(document.activeElement?.textContent?.trim()).toBe('Turmas de ingresso');
  });

  it('mostra a oferta e as turmas de Medicina, 15 vagas em cada', async () => {
    pagina = await abrirTurmas();
    await pagina.responder();

    expect(camposDosDetalhes(pagina.raiz)).toEqual([
      ['Código', 'MEDICINA_MARABA'],
      ['Unidade ofertante', 'IGE · Instituto de Geociências e Engenharias · Instituto'],
      ['Programa', MEDICINA.programaDeOferta.rotulo],
      ['Turnos', MEDICINA.turnos[0].rotulo],
      ['Vagas anuais autorizadas', '30'],
    ]);
    expect(pagina.linhas().map((celulas) => [celulas[0], celulas[3], celulas[4]])).toEqual([
      ['1', '2 — semestre regular', '15'],
      ['2', '4 — semestre regular', '15'],
    ]);
  });

  it('põe os dados da oferta no corpo do quadro, com o espaço interno', async () => {
    pagina = await abrirTurmas();
    await pagina.responder();

    const quadro = pagina.raiz.querySelector('[aria-labelledby="cfg-turmas-oferta"]');
    expect(quadro?.querySelector(':scope > .panel-body > ui-lista-de-dados dl')).toBeTruthy();
  });

  it('quem mantém ofertas pode voltar à lista delas', async () => {
    pagina = await abrirTurmas();
    await pagina.responder();

    expect(voltar(pagina)?.textContent?.trim()).toBe('Voltar às ofertas');
    expect(voltar(pagina)?.getAttribute('href')).toBe('/ofertas-curso');
  });

  it('quem mantém ofertas cadastra e edita turmas', async () => {
    pagina = await abrirTurmas();
    await pagina.responder();

    expect(pagina.nova().textContent?.trim()).toBe('Nova turma');
    expect(pagina.editar(1)).toBeTruthy();
    expect(pagina.editar(2)).toBeTruthy();
  });

  it('sem a oferta lida, não oferece cadastrar nem editar', async () => {
    pagina = await abrirTurmas();
    pagina.http.expectOne(URL_DA_OFERTA).flush(...problema(500));
    pagina.http.expectOne(URL_DAS_TURMAS).flush([]);
    await pagina.propagar();

    expect(pagina.raiz.querySelector('#cfg-turmas-nova')).toBeNull();
    expect(pagina.raiz.querySelector('cfg-turma-de-ingresso-formulario')).toBeNull();
  });

  it('quem não mantém ofertas vê as turmas, sem a volta à lista e sem ações', async () => {
    pagina = await abrirTurmas([]);
    await pagina.responder();

    expect(pagina.linhas()).toHaveLength(2);
    expect(voltar(pagina)).toBeNull();
    expect(pagina.raiz.querySelectorAll('button, a')).toHaveLength(0);
  });

  it('enquanto lê, anuncia a carga sem afirmar que não há turmas', async () => {
    pagina = await abrirTurmas();

    expect(pagina.texto()).toContain('Carregando turmas de ingresso');
    expect(pagina.texto()).not.toContain('Nenhuma turma de ingresso cadastrada');

    await pagina.responder([]);
    expect(pagina.texto()).not.toContain('Carregando turmas de ingresso');
    expect(pagina.texto()).toContain('Nenhuma turma de ingresso cadastrada');
  });

  it('a oferta inexistente tem aviso próprio, sem tabela nem nova tentativa', async () => {
    pagina = await abrirTurmas();
    pagina.http.expectOne(URL_DA_OFERTA).flush(...problema(404, { code: NAO_ENCONTRADA }));
    pagina.http.expectOne(URL_DAS_TURMAS).flush(...problema(404, { code: NAO_ENCONTRADA }));
    await pagina.propagar();

    expect(pagina.texto()).toContain('Oferta de curso não encontrada');
    expect(pagina.raiz.querySelector('table')).toBeNull();
    expect(pagina.texto()).not.toContain('Nenhuma turma de ingresso cadastrada');
    expect(tentarNovamente(pagina)).toBeUndefined();
  });

  it('a falha nas turmas mantém a oferta e permite tentar de novo', async () => {
    pagina = await abrirTurmas();
    pagina.http.expectOne(URL_DA_OFERTA).flush(MEDICINA);
    pagina.http.expectOne(URL_DAS_TURMAS).flush(...problema(500));
    await pagina.propagar();

    expect(pagina.texto()).toContain('Não foi possível carregar as turmas de ingresso');
    expect(pagina.texto()).toContain('MEDICINA_MARABA');
    expect(pagina.texto()).not.toContain('Nenhuma turma de ingresso cadastrada');

    tentarNovamente(pagina)?.click();
    await pagina.propagar();
    await pagina.responder();
    expect(pagina.linhas()).toHaveLength(2);
    expect(pagina.texto()).not.toContain('Não foi possível carregar');
  });
});
