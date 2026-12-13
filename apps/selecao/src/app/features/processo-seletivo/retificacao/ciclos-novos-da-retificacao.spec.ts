import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import {
  DocumentosEAtosDoProcessoApi,
  PapelDaPublicacaoPrevistaCodigo,
  SituacaoDoProcessoSeletivoCodigo,
} from '@uniplus/shared-data/selecao';
import axe from 'axe-core';
import { NEVER } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CiclosNovosDaRetificacao, identificadorDoCiclo } from './ciclos-novos-da-retificacao';
import { pedidoDeRetificacao } from './preliminares.testing';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import {
  responderAnalise,
  PROCESSO_ID,
  comEtag,
  documentoDaVersao,
  iniciarPagina,
  montarPagina,
  processoNaSituacao,
  responderAndamento,
  rotaDaConfiguracao,
  rotaDoProcesso,
  tick,
} from './retificacao.testing';

const primeiro = {
  faseChave: 'fase',
  atoCodigo: 'RESULTADO',
  papel: PapelDaPublicacaoPrevistaCodigo.PRELIMINAR,
  rotulo: 'Resultado — fase',
};
const segundo = {
  etapaChave: 'etapa',
  atoCodigo: 'RESULTADO',
  papel: PapelDaPublicacaoPrevistaCodigo.PRELIMINAR,
  rotulo: 'Resultado — etapa',
};
const recusaDeCicloEspecifico = {
  title: 'Confira',
  code: 'uniplus.selecao.recusa',
  status: 422,
  errors: [
    {
      field: 'ciclosNovos[0]',
      code: 'uniplus.selecao.retificacao.ciclo_novo_nao_declarado',
      message: 'Declare o ciclo',
    },
  ],
};

function recusarCicloEspecifico(http: HttpTestingController, publicacao: PublicacaoDaRetificacao) {
  vi.spyOn(TestBed.inject(DocumentosEAtosDoProcessoApi), 'obterProdutosPrevistos').mockReturnValue(
    NEVER,
  );
  void publicacao.envio.enviar(PROCESSO_ID, pedidoDeRetificacao(), '"v3"');
  http.expectOne(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`).flush(recusaDeCicloEspecifico, {
    status: 422,
    statusText: 'Erro',
    headers: { 'Content-Type': 'application/problem+json' },
  });
}

describe('Ciclos novos da retificação', () => {
  it('mantém marcas pela identidade e informa quando uma deixa de existir', () => {
    const ciclos = new CiclosNovosDaRetificacao();
    ciclos.receber([primeiro, segundo]);
    expect(ciclos.marcados()).toEqual([]);
    ciclos.marcar(primeiro, true);
    expect(ciclos.receber([segundo, { ...primeiro, rotulo: 'Novo rótulo' }])).toBe(false);
    expect(ciclos.marcados().map((item) => item.rotulo)).toEqual(['Novo rótulo']);
    expect(ciclos.receber([segundo])).toBe(true);
    expect(ciclos.marcados()).toEqual([]);
  });
});

describe('Ciclos na página', () => {
  beforeEach(() => montarPagina());
  async function abrir() {
    const pagina = iniciarPagina();
    document.body.appendChild(pagina.nativeElement);
    const http = TestBed.inject(HttpTestingController);
    http
      .expectOne(rotaDoProcesso(PROCESSO_ID))
      .flush(processoNaSituacao(PROCESSO_ID, SituacaoDoProcessoSeletivoCodigo.PUBLICADO));
    responderAndamento(http, PROCESSO_ID, 3);
    http
      .expectOne(rotaDaConfiguracao(PROCESSO_ID))
      .flush(documentoDaVersao('Processo'), comEtag('"v3"'));
    await tick();
    pagina.detectChanges();
    return {
      pagina,
      http,
      publicacao: pagina.debugElement.injector.get(PublicacaoDaRetificacao),
      tela: pagina.nativeElement as HTMLElement,
    };
  }
  it('omite a lista ausente e só inclui no pedido os ciclos escolhidos', async () => {
    const { pagina, http, publicacao, tela } = await abrir();
    publicacao.arquivos.edital.arquivos.set([
      {
        id: 'edital',
        nome: 'Edital',
        nomeArquivo: 'edital.pdf',
        progress: 100,
        fase: 'confirmado',
        documentoAPublicarId: 'documento',
      },
    ]);
    publicacao.ato.formulario.controls.ato.controls.ano.setValue('2027');
    publicacao.ato.formulario.controls.ato.controls.dataDoAto.setValue({
      texto: '2027-01-15',
      incompleta: false,
    });
    expect(tela.querySelector('#retificacao-ciclos-novos')).toBeNull();
    expect(publicacao.pedido()).not.toHaveProperty('ciclosNovos');
    publicacao.ciclos.receber([primeiro, segundo]);
    pagina.detectChanges();
    expect(
      [...tela.querySelectorAll<HTMLInputElement>('#retificacao-ciclos-novos input')].every(
        (caixa) => !caixa.checked,
      ),
    ).toBe(true);
    document.getElementById(identificadorDoCiclo(segundo))?.click();
    expect(publicacao.pedido()?.ciclosNovos).toEqual([
      { etapaChave: 'etapa', atoCodigo: 'RESULTADO', papel: 'PRELIMINAR' },
    ]);
    expect(publicacao.ciclos.marcados()).toEqual([segundo]);
    publicacao.limpar();
    expect(publicacao.ciclos.marcados()).toEqual([]);
    http.verify();
    pagina.destroy();
    tela.remove();
  });
  it('apresenta recusa visível acessível para o item enviado após mudar as marcas', async () => {
    const { pagina, http, publicacao, tela } = await abrir();
    publicacao.ciclos.receber([primeiro, segundo]);
    publicacao.ciclos.marcar(primeiro, true);
    const pedido = { ...pedidoDeRetificacao(), ciclosNovos: [primeiro] };
    void publicacao.envio.enviar(PROCESSO_ID, pedido, '"v3"');
    publicacao.ciclos.marcar(primeiro, false);
    publicacao.ciclos.marcar(segundo, true);
    http.expectOne(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`).flush(
      {
        title: 'Confira',
        code: 'uniplus.selecao.recusa',
        status: 422,
        errors: [
          {
            field: 'ciclosNovos[0]',
            code: 'uniplus.selecao.retificacao.ciclo_novo_de_item_sem_preliminar_aberto',
            message: 'Ciclo recusado',
          },
        ],
      },
      {
        status: 422,
        statusText: 'Unprocessable Entity',
        headers: { 'Content-Type': 'application/problem+json' },
      },
    );
    await tick();
    pagina.detectChanges();
    const caixa = document.getElementById(identificadorDoCiclo(primeiro));
    expect(
      document.getElementById(caixa?.getAttribute('aria-describedby') ?? '')?.textContent,
    ).toContain('Ciclo recusado');
    expect(tela.querySelector('#resumo-da-falha')?.textContent).toContain('Ciclo recusado');
    (tela.querySelector('#resumo-da-falha button') as HTMLButtonElement).click();
    expect(document.activeElement).toBe(caixa);
    expect(
      (
        await axe.run(tela.querySelector('#retificacao-ciclos-novos') as HTMLElement, {
          rules: { region: { enabled: false }, 'color-contrast': { enabled: false } },
        })
      ).violations,
    ).toEqual([]);
    http.verify();
    pagina.destroy();
    tela.remove();
  });
  it.each([true, false])('foca a recusa sem campo com lista disponível: %s', async (disponivel) => {
    const { pagina, http, publicacao, tela } = await abrir();
    if (disponivel) publicacao.ciclos.receber([primeiro]);
    vi.spyOn(
      TestBed.inject(DocumentosEAtosDoProcessoApi),
      'obterProdutosPrevistos',
    ).mockReturnValue(NEVER);
    const pedido = pedidoDeRetificacao();
    void publicacao.envio.enviar(PROCESSO_ID, pedido, '"v3"');
    const primeira = http.expectOne(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`);
    const chave = primeira.request.headers.get('Idempotency-Key');
    primeira.flush(
      {
        title: 'Confira',
        code: 'uniplus.selecao.recusa',
        status: 422,
        errors: [
          {
            code: 'uniplus.selecao.retificacao.ciclo_novo_nao_declarado',
            message: 'Declare o ciclo',
          },
        ],
      },
      {
        status: 422,
        statusText: 'Unprocessable Entity',
        headers: { 'Content-Type': 'application/problem+json' },
      },
    );
    await tick();
    pagina.detectChanges();
    await tick();
    expect(document.activeElement?.id).toBe(
      disponivel ? 'retificacao-ciclos-novos' : 'resumo-da-falha',
    );
    if (disponivel) {
      expect(tela.querySelector('#retificacao-ciclos-novos-recusas')?.textContent).toContain(
        'Declare o ciclo',
      );
      publicacao.ciclos.marcar(primeiro, true);
      void publicacao.envio.enviar(
        PROCESSO_ID,
        {
          ...pedido,
          ciclosNovos: [
            { faseChave: primeiro.faseChave, atoCodigo: primeiro.atoCodigo, papel: primeiro.papel },
          ],
        },
        '"v3"',
      );
      const segunda = http.expectOne(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`);
      expect(segunda.request.headers.get('Idempotency-Key')).not.toBe(chave);
      segunda.flush(null, { status: 204, statusText: 'No Content' });
    }
    http.verify();
    pagina.destroy();
    tela.remove();
  });

  it('foca o resumo para recusa de ciclo específico com lista disponível', async () => {
    const { pagina, http, publicacao, tela } = await abrir();
    publicacao.ciclos.receber([primeiro]);
    recusarCicloEspecifico(http, publicacao);
    await tick();
    pagina.detectChanges();
    await tick();
    expect(document.activeElement?.id).toBe('resumo-da-falha');
    http.verify();
    pagina.destroy();
    tela.remove();
  });

  it('foca o resumo e relê os preliminares quando há outra recusa junto ao ciclo', async () => {
    const { pagina, http, publicacao, tela } = await abrir();
    publicacao.ciclos.receber([primeiro]);
    const reler = vi
      .spyOn(TestBed.inject(DocumentosEAtosDoProcessoApi), 'obterProdutosPrevistos')
      .mockReturnValue(NEVER);
    void publicacao.envio.enviar(PROCESSO_ID, pedidoDeRetificacao(), '"v3"');
    http.expectOne(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`).flush(
      {
        title: 'Confira',
        code: 'uniplus.selecao.recusa',
        status: 422,
        errors: [
          {
            code: 'uniplus.selecao.retificacao.ciclo_novo_nao_declarado',
            message: 'Declare o ciclo',
          },
          { field: 'motivo', code: 'motivo', message: 'Confira o motivo' },
        ],
      },
      { status: 422, statusText: 'Erro', headers: { 'Content-Type': 'application/problem+json' } },
    );
    await tick();
    pagina.detectChanges();
    await tick();
    expect(document.activeElement?.id).toBe('resumo-da-falha');
    expect(reler).toHaveBeenCalled();
    expect(
      (
        await axe.run(tela.querySelector('#resumo-da-falha') as HTMLElement, {
          rules: { region: { enabled: false }, 'color-contrast': { enabled: false } },
        })
      ).violations,
    ).toEqual([]);
    http.verify();
    pagina.destroy();
    tela.remove();
  });

  it('mostra a escolha na confirmação e habilita o descarte', async () => {
    const { pagina, http, publicacao, tela } = await abrir();
    const ato = publicacao.ato.formulario.controls;
    ato.motivo.setValue('Correção');
    ato.ato.patchValue({
      tipoAtoCodigo: 'PORTARIA',
      orgao: 'Reitoria',
      serie: '1',
      ano: '2027',
      dataDoAto: { texto: '2027-01-15', incompleta: false },
      assinante: 'Reitoria',
    });
    publicacao.arquivos.edital.arquivos.set([
      {
        id: 'edital',
        nome: 'Edital',
        nomeArquivo: 'edital.pdf',
        progress: 100,
        fase: 'confirmado',
        documentoAPublicarId: 'documento',
      },
    ]);
    publicacao.ciclos.receber([primeiro]);
    pagina.detectChanges();
    [...tela.querySelectorAll('button')]
      .find((botao) => botao.textContent?.includes('Enviar retificação'))
      ?.click();
    await responderAnalise(http);
    pagina.detectChanges();
    expect(tela.querySelector('dialog')?.textContent).toContain('Nenhum ciclo novo');
    publicacao.ciclos.marcar(primeiro, true);
    pagina.detectChanges();
    expect(tela.querySelector('dialog')?.textContent).toContain(primeiro.rotulo);
    expect(tela.querySelector('dialog')?.textContent).not.toContain('Nenhum ciclo novo');
    http.verify();
    pagina.destroy();
    tela.remove();
  });
});
