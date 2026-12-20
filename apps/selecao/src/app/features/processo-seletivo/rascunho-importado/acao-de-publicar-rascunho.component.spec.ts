import { FalhaDaApiComponent } from '../recusas-do-documento/falha-da-api.component';
import { Component, computed, input, output, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { HttpHeaders } from '@angular/common/http';
import { MENSAGEM_SEM_RESPOSTA, apiOk, type ApiResult } from '@uniplus/shared-core/http';
import { RascunhosDeProcessosSeletivosApi } from '@uniplus/shared-data/selecao';
import { of, type Observable } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { CadastroInicial } from '../wizard/shared/cadastro-inicial.service';
import { CatalogoDeFases } from '../wizard/passos/cronograma/catalogos/catalogo-de-fases.service';
import { ProntidaoDaPublicacao } from '../wizard/passos/revisao/prontidao-da-publicacao.service';
import { ConferenciaDaPublicacao } from '../wizard/passos/revisao/servicos/conferencia-da-publicacao.service';
import { PublicacaoDoProcesso } from '../wizard/passos/revisao/servicos/publicacao-do-processo.service';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';
import { RascunhoAbertoService } from './rascunho-aberto.service';
import { AcaoDePublicarRascunhoComponent } from './acao-de-publicar-rascunho.component';
import { LinkDoProcessoJaCriadoComponent } from './link-do-processo-ja-criado.component';
import {
  RecusasDaPublicacao,
  recusasDaResposta,
} from '../wizard/shared/recusas/recusas-da-publicacao.service';
import { RecusasDaPublicacaoComponent } from '../wizard/passos/revisao/secoes/recusas-da-publicacao.component';

@Component({ selector: 'sel-dialogo-de-confirmacao-da-publicacao', template: '' })
class DialogoSimulado {
  readonly confirmacao = input<unknown>();
  readonly salvando = input(false);
  readonly cancelar = output<void>();
  readonly confirmar = output<void>();
}

@Component({
  imports: [RecusasDaPublicacaoComponent, AcaoDePublicarRascunhoComponent],
  template:
    '<sel-recusas-da-publicacao [comAtalhoParaOPasso]="false" /><sel-acao-de-publicar-rascunho />',
})
class PublicacaoSimulada {}

function montar() {
  const validar = vi.fn(() => ({ valid: true, messages: [] as string[] }));
  const persistir = vi.fn().mockResolvedValue({ valid: true });
  const jaPublicado = signal(false);
  const falha = signal<null | {
    type: string;
    title: string;
    code: string;
    traceId: string;
    status: number;
    errors: { field: string; code: string; message: string }[];
  }>(null);
  const naoConfirmada = signal(false);
  const recusas = signal<ReturnType<typeof recusasDaResposta>>([]);
  const obter = vi.fn<() => Observable<ApiResult<unknown>>>(() =>
    of(apiOk({}, 200, new HttpHeaders({ ETag: '1' }))),
  );
  const conferirRevisao = vi.fn();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: RecusasDaPublicacao, useValue: { recusas, rascunhoAlterado: signal(false) } },
      {
        provide: ProcessoSeletivoStore,
        useValue: {
          salvando: signal(false),
          geracao: signal(0),
          processoSeletivoId: signal('exemplo'),
          draft: () => ({
            cronograma: { fases: [] },
            publicacao: {
              numero: '1',
              ato: { tipoAtoCodigo: 'edital' },
              periodoInscricaoInicio: '',
              periodoInscricaoFim: '',
            },
          }),
        },
      },
      {
        provide: OperacoesDePublicacaoDoRascunho,
        useValue: {
          problemaDaPublicacao: falha,
          aguardaConfirmacao: naoConfirmada,
          envio: computed(() =>
            naoConfirmada()
              ? { tipo: 'sem-resposta', pedido: {} }
              : falha()
                ? { tipo: 'recusada' }
                : { tipo: 'nao-enviada' },
          ),
        },
      },
      { provide: ConferenciaDaPublicacao, useValue: { validar } },
      { provide: PublicacaoDoProcesso, useValue: { persistir, jaPublicado } },
      { provide: ProntidaoDaPublicacao, useValue: { tiposAto: () => [] } },
      { provide: CatalogoDeFases, useValue: { fasePorId: () => new Map() } },
      { provide: RascunhosDeProcessosSeletivosApi, useValue: { obter } },
      {
        provide: RascunhoAbertoService,
        useValue: {
          conferirRevisao,
          revisaoDivergente: signal(false),
          atualizando: signal(false),
          registrarRecusa: vi.fn(),
        },
      },
      { provide: CadastroInicial, useValue: { obterDetalhe: vi.fn() } },
    ],
  });
  TestBed.overrideComponent(AcaoDePublicarRascunhoComponent, {
    set: { imports: [DialogoSimulado, LinkDoProcessoJaCriadoComponent, FalhaDaApiComponent] },
  });
  const tela = TestBed.createComponent(AcaoDePublicarRascunhoComponent);
  tela.detectChanges();
  return {
    tela,
    validar,
    persistir,
    jaPublicado,
    falha,
    naoConfirmada,
    obter,
    conferirRevisao,
    recusas,
  };
}

function simularRecusa(montagem: ReturnType<typeof montar>, status: number): void {
  montagem.persistir.mockImplementation(async () => {
    montagem.falha.set({
      type: 'about:blank',
      title: 'Título da recusa',
      code: 'uniplus.selecao.erro',
      traceId: '',
      status,
      errors: [],
    });
    return { valid: false, messages: ['Título da recusa', 'Outra pendência'] };
  });
}

async function confirmarPublicacao(tela: ReturnType<typeof montar>['tela']): Promise<void> {
  (tela.nativeElement.querySelector('button') as HTMLButtonElement).click();
  tela.detectChanges();
  const dialogo = tela.debugElement.query(By.directive(DialogoSimulado))
    .componentInstance as DialogoSimulado;
  dialogo.confirmar.emit();
  await tela.whenStable();
  tela.detectChanges();
}

const conflitoJaPublicado = {
  type: 'https://exemplo.test/erro',
  title: 'Já publicado',
  code: 'uniplus.selecao.rascunho_de_processo_seletivo.ja_publicado',
  traceId: '',
  status: 409,
  errors: [],
};

const problemaComCausas = {
  type: 'https://exemplo.test/uniplus.selecao.erro',
  title: 'Recusado',
  code: 'uniplus.selecao.erro',
  traceId: '',
  status: 422,
  errors: [
    { field: '/primeiro', code: 'UM', message: 'Primeira causa' },
    { field: '', code: 'DOIS', message: 'Segunda causa' },
  ],
};

function verificarCausas(elemento: HTMLElement) {
  const itens = Array.from(elemento.querySelectorAll('sel-recusas-da-publicacao li'));
  expect(itens).toHaveLength(2);
  problemaComCausas.errors.forEach((erro, indice) => {
    expect(elemento.textContent?.split(erro.message)).toHaveLength(2);
    expect(itens[indice].textContent).toContain(erro.message);
    expect(itens[indice].textContent).toContain(erro.code);
    expect(
      itens[indice].querySelector(`a[href="https://exemplo.test/${erro.code}"]`),
    ).not.toBeNull();
  });
}

describe('ação de publicação do rascunho', () => {
  it.each([
    ['uniplus.client.unexpected_response', MENSAGEM_SEM_RESPOSTA],
    ['uniplus.selecao.erro', 'Título da recusa'],
  ])('escolhe o texto do envio: %s', async (code, esperado) => {
    const montagem = montar();
    montagem.persistir.mockImplementation(async () => {
      montagem.falha.set({ ...problemaComCausas, code, status: 503, title: 'Título da recusa' });
      return { valid: false, messages: [esperado] };
    });
    await confirmarPublicacao(montagem.tela);
    expect(montagem.tela.nativeElement.textContent.split(esperado)).toHaveLength(2);
  });

  it.each([
    ['uniplus.client.unexpected_response', MENSAGEM_SEM_RESPOSTA],
    ['uniplus.selecao.erro', 'Título da recusa'],
  ])('escolhe o texto da verificação: %s', async (code, esperado) => {
    const { tela, naoConfirmada, obter } = montar();
    naoConfirmada.set(true);
    obter.mockReturnValueOnce(
      of({
        ok: false,
        status: 503,
        problem: { ...problemaComCausas, code, status: 503, title: 'Título da recusa' },
        headers: new HttpHeaders(),
      }),
    );
    tela.detectChanges();
    (tela.nativeElement.querySelector('button') as HTMLButtonElement).click();
    await tela.whenStable();
    tela.detectChanges();
    expect(tela.nativeElement.textContent).toContain(esperado);
  });

  it('mostra a mensagem padrão ao conferir resposta 200 sem ETag', async () => {
    const { tela, naoConfirmada, obter, conferirRevisao } = montar();
    naoConfirmada.set(true);
    obter.mockReturnValueOnce(of(apiOk({}, 200, new HttpHeaders())));
    tela.detectChanges();
    (tela.nativeElement.querySelector('button') as HTMLButtonElement).click();
    await tela.whenStable();
    tela.detectChanges();
    expect(tela.nativeElement.textContent).toContain(MENSAGEM_SEM_RESPOSTA);
    expect(tela.nativeElement.textContent).not.toContain('Não foi possível conferir a publicação.');
    expect(conferirRevisao).not.toHaveBeenCalled();
  });

  it('mostra todas as pendências e não envia', () => {
    const { tela, validar, persistir } = montar();
    validar.mockReturnValue({
      valid: false,
      messages: ['Primeira pendência', 'Segunda pendência'],
    });
    (tela.nativeElement.querySelector('button') as HTMLButtonElement).click();
    tela.detectChanges();
    expect(tela.nativeElement.textContent).toContain('Primeira pendência');
    expect(tela.nativeElement.textContent).toContain('Segunda pendência');
    expect(persistir).not.toHaveBeenCalled();
  });
  it('impede a ação quando há revisão divergente ou fase desconhecida', () => {
    const { tela, validar, persistir } = montar();
    tela.componentRef.setInput('motivoDoImpedimento', 'motivo');
    tela.detectChanges();
    expect(
      (tela.nativeElement.querySelector('button') as HTMLButtonElement).getAttribute(
        'aria-disabled',
      ),
    ).toBe('true');
    (tela.nativeElement.querySelector('button') as HTMLButtonElement).click();
    tela.detectChanges();
    expect(validar).not.toHaveBeenCalled();
    const dialogo = tela.debugElement.query(By.directive(DialogoSimulado))
      .componentInstance as DialogoSimulado;
    expect(dialogo.confirmacao()).toBeNull();
    expect(persistir).not.toHaveBeenCalled();
  });
  it('mostra as causas no quadro da ação somente quando a publicação não foi confirmada', () => {
    const { tela, falha, naoConfirmada } = montar();
    falha.set({ ...problemaComCausas, errors: [problemaComCausas.errors[0]] });
    tela.detectChanges();
    expect(tela.nativeElement.textContent).not.toContain('Primeira causa');
    naoConfirmada.set(true);
    tela.detectChanges();
    expect(tela.nativeElement.textContent).toContain('Primeira causa');
  });
  it('mostra cada causa de 422 uma vez em Onde corrigir, na ordem recebida', () => {
    const { falha, recusas } = montar();
    falha.set(problemaComCausas);
    recusas.set(recusasDaResposta(problemaComCausas, 1));
    const tela = TestBed.createComponent(PublicacaoSimulada);
    tela.detectChanges();
    verificarCausas(tela.nativeElement as HTMLElement);
  });
  it.each([409, 422, 412])('não repete o título da recusa %i nas pendências', async (status) => {
    const montagem = montar();
    simularRecusa(montagem, status);
    await confirmarPublicacao(montagem.tela);
    const elemento = montagem.tela.nativeElement as HTMLElement;
    expect(elemento.querySelector('#pendencias-da-publicacao')?.textContent).not.toContain(
      'Título da recusa',
    );
    expect(elemento.querySelector('#pendencias-da-publicacao')?.textContent).toContain(
      'Outra pendência',
    );
    expect(elemento.textContent?.match(/Título da recusa/g)?.length ?? 0).toBe(
      status === 412 ? 0 : 1,
    );
  });
  it.each([400, 500])('oculta o título externo da publicação %i', async (status) => {
    const montagem = montar();
    montagem.persistir.mockImplementation(async () => {
      montagem.falha.set({ ...problemaComCausas, code: 'externo.erro', status });
      return { valid: false, messages: [MENSAGEM_SEM_RESPOSTA] };
    });
    await confirmarPublicacao(montagem.tela);
    const elemento = montagem.tela.nativeElement as HTMLElement;
    expect(elemento.textContent).not.toContain(problemaComCausas.title);
    expect(elemento.querySelector('#pendencias-da-publicacao')?.textContent ?? '').not.toContain(
      MENSAGEM_SEM_RESPOSTA,
    );
    expect(elemento.textContent?.split(MENSAGEM_SEM_RESPOSTA)).toHaveLength(2);
  });

  it('mantém o bloqueio após reler a mesma revisão', async () => {
    const { tela, naoConfirmada, obter, conferirRevisao } = montar();
    naoConfirmada.set(true);
    tela.detectChanges();
    (tela.nativeElement.querySelector('button') as HTMLButtonElement).click();
    await tela.whenStable();
    expect(obter).toHaveBeenCalledWith('exemplo');
    expect(conferirRevisao).toHaveBeenCalledWith('1');
    expect(naoConfirmada()).toBe(true);
    tela.detectChanges();
    expect(tela.nativeElement.textContent).toContain('a publicação pode estar em andamento');
  });
  it('oferece o processo e preserva a mensagem no conflito', () => {
    const { tela, falha } = montar();
    falha.set(conflitoJaPublicado);
    tela.detectChanges();
    expect(tela.nativeElement.textContent).toContain('Já publicado');
    expect(tela.nativeElement.textContent).toContain(
      'uniplus.selecao.rascunho_de_processo_seletivo.ja_publicado',
    );
    expect(tela.nativeElement.querySelector('a[href="/processo-seletivo/exemplo"]')).not.toBeNull();
  });
  it('não oferece o processo em outro conflito de publicação', () => {
    const { tela, falha } = montar();
    falha.set({
      type: 'https://exemplo.test/erro',
      title: 'Identificador em uso',
      code: 'uniplus.selecao.processo_seletivo.identificador_legivel_em_uso',
      traceId: '',
      status: 409,
      errors: [],
    });
    tela.detectChanges();
    expect(tela.nativeElement.textContent).toContain('Identificador em uso');
    expect(tela.nativeElement.querySelector('a[href="/processo-seletivo/exemplo"]')).toBeNull();
  });
});
