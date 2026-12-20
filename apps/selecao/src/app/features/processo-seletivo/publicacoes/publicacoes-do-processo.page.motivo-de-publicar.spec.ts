import { signal } from '@angular/core';
import { SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { bloqueioDePublicarDocumento } from './bloqueio-de-publicar-documento';
import { PublicacoesDoProcesso } from './publicacoes-do-processo.service';
import { PaginaDePublicacoes, ROTA_ATOS, tick } from './publicacoes-do-processo.page.testing';

function conferirBloqueio(pagina: PaginaDePublicacoes, identificador: string, texto: string): void {
  const botao = pagina.botaoDe('Publicar documento');
  if (!botao) throw new Error('Botão não encontrado');
  expect(botao.disabled).toBe(false);
  expect(botao.getAttribute('aria-disabled')).toBe('true');
  expect(botao.getAttribute('aria-describedby')).toBe(identificador);
  expect(document.querySelectorAll(`#${identificador}`)).toHaveLength(1);
  expect(document.querySelector(`#${identificador}`)?.textContent).toContain(texto);
  botao.click();
  const componente = pagina.fixture.componentInstance as unknown as {
    formularioAberto: () => boolean;
  };
  expect(componente.formularioAberto()).toBe(false);
}

describe('Motivo para publicar documento', () => {
  let pagina: PaginaDePublicacoes;
  beforeEach(() => {
    pagina = new PaginaDePublicacoes();
  });
  afterEach(() => pagina.controller.verify());

  it('descreve o processo em rascunho e recusa o clique', async () => {
    await pagina.abrir(SituacaoDoProcessoSeletivoCodigo.RASCUNHO, []);
    conferirBloqueio(pagina, 'pub-page-rascunho', 'Os documentos são publicados depois');
    const botao = pagina.botaoDe('Publicar documento');
    if (!botao) throw new Error('Botão não encontrado');
    const identificador = botao.getAttribute('aria-describedby');
    expect(botao.disabled).toBe(false);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(identificador).toBe('pub-page-rascunho');
    expect(document.querySelectorAll(`#${identificador}`)).toHaveLength(1);
    expect(document.querySelector(`#${identificador}`)?.textContent).toContain(
      'O processo ainda não foi publicado',
    );
    botao.focus();
    expect(document.activeElement).toBe(botao);
    expect(botao.tabIndex).not.toBe(-1);
    botao.click();
    pagina.fixture.detectChanges();
    expect(pagina.host.querySelector('sel-publicar-documento')).toBeNull();
  });

  it('descreve a falha dos tipos', async () => {
    await pagina.abrirPublicadoComFalhaEm('tipos');
    conferirBloqueio(pagina, 'pub-page-tipos-falha', 'Sem eles não é possível publicar');
    const botao = pagina.botaoDe('Publicar documento');
    if (!botao) throw new Error('Botão não encontrado');
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.getAttribute('aria-describedby')).toBe('pub-page-tipos-falha');
    expect(pagina.host.querySelectorAll('#pub-page-tipos-falha')).toHaveLength(1);
    expect(pagina.host.querySelector('#pub-page-tipos-falha')?.textContent).toContain(
      'Sem eles não é possível publicar',
    );
  });

  it('prioriza a falha do processo enquanto os tipos carregam', async () => {
    pagina.iniciar();
    pagina.falharProcesso();
    pagina.controller.expectOne(ROTA_ATOS).flush([]);
    await tick();
    pagina.fixture.detectChanges();
    const botao = pagina.botaoDe('Publicar documento');
    if (!botao) throw new Error('Botão não encontrado');
    const processo = pagina.fixture.debugElement.injector.get(PublicacoesDoProcesso).processo();
    if (processo.estado !== 'falha') throw new Error('Falha esperada');
    conferirBloqueio(pagina, 'pub-page-processo-falha', processo.mensagem);
    expect(botao.getAttribute('aria-describedby')).toBe('pub-page-processo-falha');
    expect(pagina.host.querySelectorAll('#pub-page-processo-falha')).toHaveLength(1);
    pagina.responderTipos();
    await pagina.estabilizar();
  });

  it('descreve o carregamento do processo', async () => {
    pagina.iniciar();
    const botao = pagina.botaoDe('Publicar documento');
    if (!botao) throw new Error('Botão não encontrado');
    expect(botao.disabled).toBe(false);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    conferirBloqueio(pagina, 'pub-page-processo-lendo', 'Carregando o processo seletivo');
    expect(botao.getAttribute('aria-describedby')).toBe('pub-page-processo-lendo');
    expect(pagina.host.querySelectorAll('#pub-page-processo-lendo')).toHaveLength(1);
    expect(pagina.host.querySelector('#pub-page-processo-lendo')?.textContent).toContain(
      'Carregando o processo seletivo',
    );
    botao.click();
    expect(pagina.host.querySelector('sel-publicar-documento')).toBeNull();
    pagina.responderProcesso(SituacaoDoProcessoSeletivoCodigo.RASCUNHO);
    pagina.controller.expectOne(ROTA_ATOS).flush([]);
    pagina.responderTipos();
    await pagina.estabilizar();
  });

  it('descreve o carregamento dos tipos', async () => {
    pagina.iniciar();
    pagina.responderProcesso(SituacaoDoProcessoSeletivoCodigo.PUBLICADO);
    pagina.controller.expectOne(ROTA_ATOS).flush([]);
    await tick();
    pagina.fixture.detectChanges();
    const botao = pagina.botaoDe('Publicar documento');
    if (!botao) throw new Error('Botão não encontrado');
    expect(botao.disabled).toBe(false);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    conferirBloqueio(
      pagina,
      'pub-page-tipos-lendo',
      'Aguarde a lista de tipos de documento carregar.',
    );
    expect(botao.getAttribute('aria-describedby')).toBe('pub-page-tipos-lendo');
    expect(pagina.host.querySelectorAll('#pub-page-tipos-lendo')).toHaveLength(1);
    expect(pagina.host.querySelector('#pub-page-tipos-lendo')?.textContent).toContain(
      'Aguarde a lista de tipos de documento carregar.',
    );
    pagina.responderTipos();
    pagina.responderPrevistos({
      numeroDaVersao: 1,
      politicaDeDivulgacao: { camposPublicos: [], justificativa: null },
      fases: [],
      etapasSemFase: [],
    });
    await pagina.estabilizar();
  });

  it('muda a descrição ao tentar novamente a leitura do processo', async () => {
    pagina.iniciar();
    pagina.falharProcesso();
    pagina.controller.expectOne(ROTA_ATOS).flush([]);
    pagina.responderTipos();
    await pagina.estabilizar();
    const botao = pagina.botaoDe('Publicar documento');
    if (!botao) throw new Error('Botão não encontrado');
    expect(botao.getAttribute('aria-describedby')).toBe('pub-page-processo-falha');
    const tentar = pagina.botaoDe('Tentar novamente');
    if (!tentar) throw new Error('Botão de nova tentativa não encontrado');
    tentar.click();
    pagina.fixture.detectChanges();
    expect(botao.getAttribute('aria-describedby')).toBe('pub-page-processo-lendo');
    expect(pagina.host.querySelectorAll('#pub-page-processo-lendo')).toHaveLength(1);
    pagina.responderProcesso(SituacaoDoProcessoSeletivoCodigo.RASCUNHO);
    await pagina.estabilizar();
  });

  it('equivale à negação do critério anterior em todas as combinações', async () => {
    await pagina.abrir(SituacaoDoProcessoSeletivoCodigo.PUBLICADO, []);
    const publicacoes = pagina.fixture.debugElement.injector.get(PublicacoesDoProcesso);
    const processoLido = publicacoes.processo();
    const tiposLidos = publicacoes.tipos();
    const processo = [
      processoLido,
      { estado: 'lendo' as const },
      { estado: 'falha' as const, mensagem: 'Falha' },
    ];
    const tipos = [
      tiposLidos,
      { estado: 'lendo' as const },
      { estado: 'falha' as const, mensagem: 'Falha' },
    ];
    const rascunho = signal(false);
    const bloqueio = bloqueioDePublicarDocumento(publicacoes, rascunho);
    for (const estadoDoProcesso of processo)
      for (const estadoDosTipos of tipos)
        for (const emRascunho of [false, true]) {
          publicacoes.processo.set(estadoDoProcesso);
          publicacoes.tipos.set(estadoDosTipos);
          rascunho.set(emRascunho);
          expect(bloqueio.bloqueado()).toBe(
            !(
              estadoDoProcesso.estado === 'lido' &&
              !emRascunho &&
              estadoDosTipos.estado === 'lido'
            ),
          );
        }
  });

  it('permite o clique quando não há bloqueio', async () => {
    await pagina.abrir(SituacaoDoProcessoSeletivoCodigo.PUBLICADO, []);
    const botao = pagina.botaoDe('Publicar documento');
    if (!botao) throw new Error('Botão não encontrado');
    expect(botao.getAttribute('aria-disabled')).toBeNull();
    expect(botao.getAttribute('aria-describedby')).toBeNull();
    botao.click();
    pagina.fixture.detectChanges();
    const componente = pagina.fixture.componentInstance as unknown as {
      formularioAberto: () => boolean;
    };
    expect(componente.formularioAberto()).toBe(true);
  });
});
