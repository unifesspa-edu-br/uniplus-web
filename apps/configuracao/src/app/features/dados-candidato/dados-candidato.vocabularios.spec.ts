import {
  ClassificacaoDeProtecaoCodigo,
  EscopoDadoCodigo,
  HipoteseLegalTratamentoCodigo,
  OrigemDadoCodigo,
  TipoDoDadoCodigo,
} from '@uniplus/shared-data/configuracao';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { codigoComRotulo, comDefinicao, trabalha } from './dados-candidato.fixtures';
import {
  compilarPaginaUmaVez,
  montarPagina,
  problema,
  type Pagina,
} from './dados-candidato.testing';
import { VOCABULARIOS_DO_DADO } from './vocabularios-do-dado.testing';

describe('vocabulários publicados para dados', () => {
  beforeAll(compilarPaginaUmaVez);
  let pagina: Pagina;

  afterEach(() => {
    pagina.atenderApoios();
    pagina.atenderPendencias();
    pagina.http.verify();
  });

  function conferirOpcoes(seletor: string, itens: readonly { codigo: string; rotulo: string }[]) {
    const campo = pagina.elemento<HTMLSelectElement>(seletor);
    const opcoes = [...campo.options].filter((opcao) => opcao.value);
    expect(opcoes.map((opcao) => [opcao.value, opcao.textContent?.trim()])).toEqual(
      itens.map((item) => [item.codigo, item.rotulo]),
    );
  }

  it('apresenta os componentes, quantidades e escopos publicados', async () => {
    pagina = await montarPagina();
    await pagina.abrirCriacao();
    conferirOpcoes('#cfg-dado-componente', VOCABULARIOS_DO_DADO['componentes-de-exibicao']);
    conferirOpcoes('#cfg-dado-cardinalidades', VOCABULARIOS_DO_DADO['quantidades-de-valores']);
    conferirOpcoes('#cfg-dado-escopos', VOCABULARIOS_DO_DADO['escopos-dado']);
    expect(pagina.texto('#cfg-dado-componente')).toContain('Valor em reais');
    expect(pagina.texto('#cfg-dado-componente')).not.toContain('Moeda');
  });

  it('apresenta as fontes e os formatos publicados para seus tipos de dado', async () => {
    pagina = await montarPagina();
    await pagina.abrirCriacao();
    pagina.digitar('#cfg-dado-dominio', TipoDoDadoCodigo.OPCAO);
    await pagina.propagar();
    conferirOpcoes('#cfg-dado-fontes', VOCABULARIOS_DO_DADO['fontes-valores-dado']);
    pagina.digitar('#cfg-dado-dominio', TipoDoDadoCodigo.TEXTO);
    await pagina.propagar();
    conferirOpcoes('#cfg-dado-formatos', VOCABULARIOS_DO_DADO['formatos-texto']);
  });

  it('apresenta cada origem publicada no filtro', async () => {
    pagina = await montarPagina();
    const filtro = pagina.elemento('[aria-label="Filtrar por origem"]');
    const rotulos = [...filtro.querySelectorAll('button')].map((botao) =>
      botao.textContent?.trim(),
    );
    expect(rotulos).toEqual([
      'Todas',
      ...VOCABULARIOS_DO_DADO['origens-dado'].map((item) => item.rotulo),
    ]);
    expect(VOCABULARIOS_DO_DADO['origens-dado'].map((item) => item.codigo).sort()).toEqual(
      Object.values(OrigemDadoCodigo).sort(),
    );
  });

  it('oferece as hipóteses publicadas que cabem na classificação', async () => {
    pagina = await montarPagina();
    await pagina.abrirCriacao();
    pagina.digitar('[id$="-classificacaoProtecao"]', ClassificacaoDeProtecaoCodigo.PESSOAL);
    await pagina.propagar();
    const comuns = VOCABULARIOS_DO_DADO['hipoteses-legais-tratamento'].filter(
      (item) => item.codigo !== HipoteseLegalTratamentoCodigo.PREVENCAO_A_FRAUDE,
    );
    conferirOpcoes('#cfg-dado-hipoteses', comuns);
    pagina.digitar('[id$="-classificacaoProtecao"]', ClassificacaoDeProtecaoCodigo.SENSIVEL);
    await pagina.propagar();
    const comunsExcluidas = [
      HipoteseLegalTratamentoCodigo.EXECUCAO_CONTRATO,
      HipoteseLegalTratamentoCodigo.INTERESSE_LEGITIMO,
      HipoteseLegalTratamentoCodigo.PROTECAO_DO_CREDITO,
    ];
    conferirOpcoes(
      '#cfg-dado-hipoteses',
      VOCABULARIOS_DO_DADO['hipoteses-legais-tratamento'].filter(
        (item) => !comunsExcluidas.includes(item.codigo),
      ),
    );
  });

  it('exibe o rótulo recebido para um escopo desconhecido', async () => {
    const dado = comDefinicao(trabalha, {
      escopo: codigoComRotulo('FUTURO' as EscopoDadoCodigo, 'Escopo informado pela API'),
    });
    pagina = await montarPagina([dado]);
    await pagina.acionar(pagina.nomeDaLinha(dado));
    pagina.http.match((r) => r.url.includes('/atos')).forEach((r) => r.flush([]));
    await pagina.propagar();
    expect(pagina.texto('dialog[aria-label="Detalhe do dado do candidato"]')).toContain(
      'Escopo informado pela API',
    );
  });

  it('avisa sobre falha no carregamento e tenta novamente', async () => {
    pagina = await montarPagina();
    await pagina.acionar(pagina.novo());
    const url = '/api/configuracao/vocabularios/componentes-de-exibicao';
    pagina.http.expectOne((pedido) => pedido.url.endsWith(url)).flush(...problema(500));
    pagina.atenderApoios();
    await pagina.propagar();
    const campo = pagina.elemento('#cfg-dado-componente').closest('label');
    expect(campo?.textContent).toContain(
      'O servidor não está respondendo no momento. Tente de novo em alguns minutos.',
    );
    const botao = campo?.querySelector('button');
    expect(botao).not.toBeNull();
    if (botao) await pagina.acionar(botao);
    pagina.http
      .expectOne((pedido) => pedido.url.endsWith(url))
      .flush(VOCABULARIOS_DO_DADO['componentes-de-exibicao']);
    await pagina.propagar();
    conferirOpcoes('#cfg-dado-componente', VOCABULARIOS_DO_DADO['componentes-de-exibicao']);
  });
});
