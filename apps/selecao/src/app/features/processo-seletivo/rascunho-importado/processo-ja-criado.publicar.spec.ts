import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RascunhosDeProcessosSeletivosApi } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { FalhaDaApiComponent } from '../recusas-do-documento/falha-da-api.component';
import { CatalogoDeFases } from '../wizard/passos/cronograma/catalogos/catalogo-de-fases.service';
import { ProntidaoDaPublicacao } from '../wizard/passos/revisao/prontidao-da-publicacao.service';
import { ConferenciaDaPublicacao } from '../wizard/passos/revisao/servicos/conferencia-da-publicacao.service';
import { PublicacaoDoProcesso } from '../wizard/passos/revisao/servicos/publicacao-do-processo.service';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { CadastroInicial } from '../wizard/shared/cadastro-inicial.service';
import { AcaoDePublicarRascunhoComponent } from './acao-de-publicar-rascunho.component';
import { LinkDoProcessoJaCriadoComponent } from './link-do-processo-ja-criado.component';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';
import { RascunhoAbertoService } from './rascunho-aberto.service';

@Component({ selector: 'sel-dialogo-de-confirmacao-da-publicacao', template: '' })
class DialogoVazio {}

function montar(code: string) {
  const falha = signal({
    type: 'about:blank',
    title: 'Título da API',
    code,
    traceId: '',
    status: 409,
    errors: [],
  });
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      {
        provide: ProcessoSeletivoStore,
        useValue: { salvando: signal(false), processoSeletivoId: signal('exemplo') },
      },
      {
        provide: OperacoesDePublicacaoDoRascunho,
        useValue: {
          problemaDaPublicacao: falha,
          aguardaConfirmacao: signal(false),
          envio: signal({ tipo: 'recusada' }),
        },
      },
      { provide: ConferenciaDaPublicacao, useValue: {} },
      { provide: PublicacaoDoProcesso, useValue: {} },
      { provide: ProntidaoDaPublicacao, useValue: { tiposAto: () => [] } },
      { provide: CatalogoDeFases, useValue: {} },
      { provide: RascunhosDeProcessosSeletivosApi, useValue: {} },
      { provide: RascunhoAbertoService, useValue: {} },
      { provide: CadastroInicial, useValue: {} },
    ],
  });
  TestBed.overrideComponent(AcaoDePublicarRascunhoComponent, {
    set: { imports: [DialogoVazio, LinkDoProcessoJaCriadoComponent, FalhaDaApiComponent] },
  });
  const tela = TestBed.createComponent(AcaoDePublicarRascunhoComponent);
  tela.detectChanges();
  return tela.nativeElement as HTMLElement;
}

describe('Publicar um processo importado que já virou processo', () => {
  it.each(['ja_publicado', 'ja_cadastrado'])('mostra a mensagem e o link na recusa %s', (caso) => {
    const tela = montar(`uniplus.selecao.rascunho_de_processo_seletivo.${caso}`);
    expect(tela.textContent).toContain('Título da API');
    const link = tela.querySelector('a[href="/processo-seletivo/exemplo"]');
    expect(link?.textContent).toContain('Ver processo seletivo');
  });
});
