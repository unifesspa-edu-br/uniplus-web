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

function conferirFocoEDescricaoDoRascunho(pagina: PaginaDePublicacoes): void {
  const botao = pagina.botaoDe('Publicar documento');
  if (!botao) throw new Error('Botão não encontrado');
  expect(document.querySelector('#pub-page-rascunho')?.textContent).toContain(
    'O processo ainda não foi publicado',
  );
  botao.focus();
  expect(document.activeElement).toBe(botao);
  expect(botao.tabIndex).not.toBe(-1);
}

function estados<T>(lido: T) {
  return [lido, { estado: 'lendo' as const }, { estado: 'falha' as const, mensagem: 'Falha' }];
}

function conferirTodasAsCombinacoes(pagina: PaginaDePublicacoes): void {
  const publicacoes = pagina.fixture.debugElement.injector.get(PublicacoesDoProcesso);
  const tiposDisponiveis = estados(publicacoes.tipos());
  const rascunho = signal(false);
  const bloqueio = bloqueioDePublicarDocumento(publicacoes, rascunho);
  for (const processo of estados(publicacoes.processo()))
    for (const tipos of tiposDisponiveis)
      for (const emRascunho of [false, true]) {
        publicacoes.processo.set(processo);
        publicacoes.tipos.set(tipos);
        rascunho.set(emRascunho);
        const permitido = processo.estado === 'lido' && !emRascunho && tipos.estado === 'lido';
        expect(bloqueio.bloqueado()).toBe(!permitido);
      }
}

async function concluirCarregamentoDosTipos(pagina: PaginaDePublicacoes): Promise<void> {
  pagina.responderTipos();
  pagina.responderPrevistos({
    nomeDoProcesso: 'Processo seletivo 2027',
    numeroDaVersao: 1,
    politicaDeDivulgacao: { camposPublicos: [], justificativa: null },
    fases: [],
    etapasSemFase: [],
  });
  await pagina.estabilizar();
}

function conferirNovaTentativa(pagina: PaginaDePublicacoes): void {
  const botao = pagina.botaoDe('Publicar documento');
  if (!botao) throw new Error('Botão não encontrado');
  expect(botao.getAttribute('aria-describedby')).toBe('pub-page-processo-falha');
  const tentar = pagina.botaoDe('Tentar novamente');
  if (!tentar) throw new Error('Botão de nova tentativa não encontrado');
  tentar.click();
  pagina.fixture.detectChanges();
  expect(botao.getAttribute('aria-describedby')).toBe('pub-page-processo-lendo');
  expect(pagina.host.querySelectorAll('#pub-page-processo-lendo')).toHaveLength(1);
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
    conferirFocoEDescricaoDoRascunho(pagina);
  });

  it('descreve a falha dos tipos', async () => {
    await pagina.abrirPublicadoComFalhaEm('tipos');
    conferirBloqueio(pagina, 'pub-page-tipos-falha', 'Sem eles não é possível publicar');
  });

  it('prioriza a falha do processo enquanto os tipos carregam', async () => {
    pagina.iniciar();
    pagina.falharProcesso();
    pagina.controller.expectOne(ROTA_ATOS).flush([]);
    await tick();
    pagina.fixture.detectChanges();
    const processo = pagina.fixture.debugElement.injector.get(PublicacoesDoProcesso).processo();
    if (processo.estado !== 'falha') throw new Error('Falha esperada');
    conferirBloqueio(pagina, 'pub-page-processo-falha', processo.mensagem);
    pagina.responderTipos();
    await pagina.estabilizar();
  });

  it('descreve o carregamento do processo', async () => {
    pagina.iniciar();
    conferirBloqueio(pagina, 'pub-page-processo-lendo', 'Carregando o processo seletivo');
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
    conferirBloqueio(
      pagina,
      'pub-page-tipos-lendo',
      'Aguarde a lista de tipos de documento carregar.',
    );
    await concluirCarregamentoDosTipos(pagina);
  });

  it('muda a descrição ao tentar novamente a leitura do processo', async () => {
    pagina.iniciar();
    pagina.falharProcesso();
    pagina.controller.expectOne(ROTA_ATOS).flush([]);
    pagina.responderTipos();
    await pagina.estabilizar();
    conferirNovaTentativa(pagina);
    pagina.responderProcesso(SituacaoDoProcessoSeletivoCodigo.RASCUNHO);
    await pagina.estabilizar();
  });

  it('equivale à negação do critério anterior em todas as combinações', async () => {
    await pagina.abrir(SituacaoDoProcessoSeletivoCodigo.PUBLICADO, []);
    conferirTodasAsCombinacoes(pagina);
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
