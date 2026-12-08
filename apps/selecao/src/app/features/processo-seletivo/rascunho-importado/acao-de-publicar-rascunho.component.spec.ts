import { FalhaDaApiComponent } from '../recusas-do-documento/falha-da-api.component';
import { Component, input, output, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router, RouterLink, provideRouter } from '@angular/router';
import { HttpHeaders } from '@angular/common/http';
import { apiOk } from '@uniplus/shared-core/http';
import { RascunhosDeProcessosSeletivosApi } from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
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
  const envioAceito = signal(false);
  const recusas = signal<ReturnType<typeof recusasDaResposta>>([]);
  const obter = vi.fn(() => of(apiOk({}, 200, new HttpHeaders({ ETag: '1' }))));
  const conferirRevisao = vi.fn();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: RecusasDaPublicacao, useValue: { recusas, rascunhoAlterado: signal(false) } },
      {
        provide: ProcessoSeletivoStore,
        useValue: {
          salvando: signal(false),
          publicacaoNaoConfirmada: naoConfirmada,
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
        useValue: { falhaDaPublicacao: falha, envioAceito, pedidoPendente: () => undefined },
      },
      { provide: ConferenciaDaPublicacao, useValue: { validar } },
      { provide: PublicacaoDoProcesso, useValue: { persistir, jaPublicado } },
      { provide: ProntidaoDaPublicacao, useValue: { tiposAto: () => [] } },
      { provide: CatalogoDeFases, useValue: { fasePorId: () => new Map() } },
      { provide: RascunhosDeProcessosSeletivosApi, useValue: { obter } },
      {
        provide: RascunhoAbertoService,
        useValue: { conferirRevisao, revisaoDivergente: signal(false) },
      },
      { provide: CadastroInicial, useValue: { obterDetalhe: vi.fn() } },
    ],
  });
  TestBed.overrideComponent(AcaoDePublicarRascunhoComponent, {
    set: { imports: [DialogoSimulado, RouterLink, FalhaDaApiComponent] },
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
    envioAceito,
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
      code: 'ERRO',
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

describe('ação de publicação do rascunho', () => {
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
    const { tela, persistir } = montar();
    tela.componentRef.setInput('impedido', true);
    tela.detectChanges();
    expect((tela.nativeElement.querySelector('button') as HTMLButtonElement).disabled).toBe(true);
    expect(persistir).not.toHaveBeenCalled();
  });
  it('mostra as causas no quadro da ação somente quando a publicação não foi confirmada', () => {
    const { tela, falha, naoConfirmada } = montar();
    falha.set({
      type: 'https://exemplo.test/ERRO',
      title: 'Recusado',
      code: 'ERRO',
      traceId: '',
      status: 422,
      errors: [{ field: '/primeiro', code: 'UM', message: 'Primeira causa' }],
    });
    tela.detectChanges();
    expect(tela.nativeElement.textContent).not.toContain('Primeira causa');
    naoConfirmada.set(true);
    tela.detectChanges();
    expect(tela.nativeElement.textContent).toContain('Primeira causa');
  });
  it('mostra cada causa de 422 uma vez em Onde corrigir, na ordem recebida', () => {
    const { falha, recusas } = montar();
    const problema = {
      type: 'https://exemplo.test/ERRO',
      title: 'Recusado',
      code: 'ERRO',
      traceId: '',
      status: 422,
      errors: [
        { field: '/primeiro', code: 'UM', message: 'Primeira causa' },
        { field: '', code: 'DOIS', message: 'Segunda causa' },
      ],
    };
    falha.set(problema);
    recusas.set(recusasDaResposta(problema, 1));
    const tela = TestBed.createComponent(PublicacaoSimulada);
    tela.detectChanges();
    const elemento = tela.nativeElement as HTMLElement;
    const itens = Array.from(elemento.querySelectorAll('sel-recusas-da-publicacao li'));
    expect(itens).toHaveLength(2);
    problema.errors.forEach((erro, indice) => {
      expect(elemento.textContent?.split(erro.message)).toHaveLength(2);
      expect(itens[indice].textContent).toContain(erro.message);
      expect(itens[indice].textContent).toContain(erro.code);
      expect(
        itens[indice].querySelector(`a[href="https://exemplo.test/${erro.code}"]`),
      ).not.toBeNull();
    });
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
  it('oferece apenas conferência quando o envio foi aceito', () => {
    const montagem = montar();
    montagem.naoConfirmada.set(true);
    montagem.envioAceito.set(true);
    montagem.tela.detectChanges();
    const elemento = montagem.tela.nativeElement as HTMLElement;
    expect(elemento.textContent).toContain('publicação foi aceita');
    expect(elemento.textContent).toContain('Conferir publicação');
    expect(elemento.textContent).not.toContain('Repetir a publicação');
    const publicar = [...elemento.querySelectorAll('button')].find(
      (botao) => botao.textContent?.trim() === 'Publicar',
    );
    expect(publicar?.disabled).toBe(true);
    expect(montagem.persistir).not.toHaveBeenCalled();
  });
  it('mostra a orientação própria quando o envio aceito ainda não foi confirmado', async () => {
    const montagem = montar();
    montagem.persistir.mockImplementation(async () => {
      montagem.envioAceito.set(true);
      montagem.naoConfirmada.set(true);
      return {
        valid: false,
        messages: [
          'A publicação foi aceita, mas não foi possível confirmar o estado do processo. Recarregue a página para conferir.',
        ],
      };
    });
    await confirmarPublicacao(montagem.tela);
    const elemento = montagem.tela.nativeElement as HTMLElement;
    expect(elemento.textContent).toContain('Confira a publicação para acompanhar a confirmação.');
    expect(elemento.textContent).not.toContain('Recarregue a página');
    expect(elemento.querySelector('#pendencias-da-publicacao')).toBeNull();
  });
  it('repete a publicação e libera a edição após recusa conclusiva', async () => {
    const montagem = montar();
    montagem.naoConfirmada.set(true);
    simularRecusa(montagem, 422);
    montagem.tela.detectChanges();
    const botoes = Array.from(
      montagem.tela.nativeElement.querySelectorAll('button'),
    ) as HTMLButtonElement[];
    const repetir = botoes.find((botao) => botao.textContent?.includes('Repetir a publicação'));
    expect(repetir).toBeDefined();
    repetir?.click();
    await montagem.tela.whenStable();
    expect(montagem.persistir).toHaveBeenCalledOnce();
    expect(montagem.naoConfirmada()).toBe(false);
  });
  it('mantém o bloqueio quando a repetição também tem resposta incerta', async () => {
    const montagem = montar();
    montagem.naoConfirmada.set(true);
    simularRecusa(montagem, 503);
    montagem.tela.detectChanges();
    const botoes = Array.from(
      montagem.tela.nativeElement.querySelectorAll('button'),
    ) as HTMLButtonElement[];
    botoes.find((botao) => botao.textContent?.includes('Repetir a publicação'))?.click();
    await montagem.tela.whenStable();
    expect(montagem.persistir).toHaveBeenCalledOnce();
    expect(montagem.naoConfirmada()).toBe(true);
  });
  it.each([
    [409, 'uniplus.idempotency.processing_conflict', true],
    [503, 'uniplus.concorrencia.espera_esgotada', false],
  ])('aplica a regra de idempotência à resposta %i', async (status, code, bloqueada) => {
    const montagem = montar();
    montagem.naoConfirmada.set(true);
    simularRecusa(montagem, status);
    const persistir = montagem.persistir.getMockImplementation();
    montagem.persistir.mockImplementation(async () => {
      const resultado = await persistir?.();
      montagem.falha.update((problema) => problema && { ...problema, code });
      return resultado;
    });
    montagem.tela.detectChanges();
    const botoes = Array.from(
      montagem.tela.nativeElement.querySelectorAll('button'),
    ) as HTMLButtonElement[];
    botoes.find((botao) => botao.textContent?.includes('Repetir a publicação'))?.click();
    await montagem.tela.whenStable();
    montagem.tela.detectChanges();
    expect(montagem.naoConfirmada()).toBe(bloqueada);
    expect(montagem.tela.nativeElement.textContent.includes('Repetir a publicação')).toBe(
      bloqueada,
    );
  });
  it('só grava após a confirmação e navega depois do sucesso', async () => {
    const { tela, persistir } = montar();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    (tela.nativeElement.querySelector('button') as HTMLButtonElement).click();
    tela.detectChanges();
    expect(persistir).not.toHaveBeenCalled();
    expect(navegar).not.toHaveBeenCalled();
    const dialogo = tela.debugElement.query(By.directive(DialogoSimulado))
      .componentInstance as DialogoSimulado;
    dialogo.confirmar.emit();
    await tela.whenStable();
    expect(persistir).toHaveBeenCalledOnce();
    expect(navegar).toHaveBeenCalledWith(['/processo-seletivo', 'exemplo']);
  });
  it('navega quando a publicação foi confirmada apesar da falha na releitura', async () => {
    const { tela, persistir, jaPublicado } = montar();
    persistir.mockImplementation(async () => {
      jaPublicado.set(true);
      return { valid: false, messages: ['Falha na releitura'] };
    });
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await confirmarPublicacao(tela);
    expect(persistir).toHaveBeenCalledOnce();
    expect(navegar).toHaveBeenCalledWith(['/processo-seletivo', 'exemplo']);
  });
  it('oferece o processo e preserva a mensagem no conflito', () => {
    const { tela, falha } = montar();
    falha.set({
      type: 'https://exemplo.test/erro',
      title: 'Já publicado',
      code: 'uniplus.selecao.rascunho_de_processo_seletivo.ja_publicado',
      traceId: '',
      status: 409,
      errors: [],
    });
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
