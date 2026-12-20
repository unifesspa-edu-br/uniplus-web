import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { RascunhosDeProcessosSeletivosApi } from '@uniplus/shared-data/selecao';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { CadastroInicial } from '../wizard/shared/cadastro-inicial.service';
import { CatalogoDeFases } from '../wizard/passos/cronograma/catalogos/catalogo-de-fases.service';
import { ProntidaoDaPublicacao } from '../wizard/passos/revisao/prontidao-da-publicacao.service';
import { ConferenciaDaPublicacao } from '../wizard/passos/revisao/servicos/conferencia-da-publicacao.service';
import { PublicacaoDoProcesso } from '../wizard/passos/revisao/servicos/publicacao-do-processo.service';
import { TEXTO_DA_ACAO_EM_ANDAMENTO } from '../wizard/shared/motivo-da-indisponibilidade/texto-da-acao-em-andamento';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';
import { RascunhoAbertoService } from './rascunho-aberto.service';
import { AcaoDePublicarRascunhoComponent } from './acao-de-publicar-rascunho.component';

const identificador = 'motivo-da-publicacao-em-andamento';

function montar() {
  const salvando = signal(false);
  const resposta = new Subject<never>();
  const obter = vi.fn(() => resposta);
  const persistir = vi.fn(() => new Promise(() => undefined));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      {
        provide: ProcessoSeletivoStore,
        useValue: { salvando, processoSeletivoId: signal('exemplo'), geracao: signal(0) },
      },
      {
        provide: OperacoesDePublicacaoDoRascunho,
        useValue: {
          aguardaConfirmacao: signal(true),
          envio: signal({ tipo: 'sem-resposta', pedido: {} }),
          problemaDaPublicacao: signal(null),
        },
      },
      { provide: RascunhosDeProcessosSeletivosApi, useValue: { obter } },
      { provide: PublicacaoDoProcesso, useValue: { persistir } },
      { provide: CadastroInicial, useValue: {} },
      { provide: CatalogoDeFases, useValue: {} },
      { provide: ProntidaoDaPublicacao, useValue: {} },
      { provide: ConferenciaDaPublicacao, useValue: {} },
      { provide: RascunhoAbertoService, useValue: {} },
    ],
  });
  const tela = TestBed.createComponent(AcaoDePublicarRascunhoComponent);
  tela.detectChanges();
  return { tela, salvando, resposta, obter, persistir };
}

function botao(tela: ReturnType<typeof montar>['tela'], nome: string): HTMLButtonElement {
  const encontrado = Array.from(
    (tela.nativeElement as HTMLElement).querySelectorAll('button'),
  ).find((elemento) => elemento.textContent?.trim() === nome);
  if (!encontrado) throw new Error(`Botão ${nome} não encontrado.`);
  return encontrado;
}

function clicar(elemento: HTMLButtonElement): void {
  elemento.dispatchEvent(new MouseEvent('click', { bubbles: true }));
}

function conferirMotivo(tela: ReturnType<typeof montar>['tela'], nome: string): void {
  const elemento = botao(tela, nome);
  expect(elemento.hasAttribute('disabled')).toBe(false);
  expect(elemento.getAttribute('aria-disabled')).toBe('true');
  expect(elemento.getAttribute('aria-describedby')).toBe(identificador);
  expect(
    (tela.nativeElement as HTMLElement).querySelector(`#${identificador}`)?.textContent,
  ).toContain(TEXTO_DA_ACAO_EM_ANDAMENTO);
}

describe('Motivo da indisponibilidade da publicação', () => {
  it.each(['Conferir publicação', 'Repetir a publicação'])(
    '%s explica a gravação em curso',
    (nome) => {
      const { tela, salvando } = montar();
      salvando.set(true);
      tela.detectChanges();
      conferirMotivo(tela, nome);
    },
  );

  it.each(['Conferir publicação', 'Repetir a publicação'])(
    '%s explica a conferência em curso',
    (nome) => {
      const { tela } = montar();
      clicar(botao(tela, 'Conferir publicação'));
      tela.detectChanges();
      conferirMotivo(tela, nome);
    },
  );

  it('não mostra atributos nem motivo sem operação em curso', () => {
    const { tela } = montar();
    for (const nome of ['Conferir publicação', 'Repetir a publicação']) {
      expect(botao(tela, nome).hasAttribute('aria-disabled')).toBe(false);
      expect(botao(tela, nome).hasAttribute('aria-describedby')).toBe(false);
    }
    expect((tela.nativeElement as HTMLElement).querySelector(`#${identificador}`)).toBeNull();
  });

  it('recusa conferir durante a gravação', () => {
    const { tela, salvando, obter } = montar();
    salvando.set(true);
    tela.detectChanges();
    clicar(botao(tela, 'Conferir publicação'));
    expect(obter).not.toHaveBeenCalled();
  });

  it('recusa repetir durante a conferência', () => {
    const { tela, persistir } = montar();
    clicar(botao(tela, 'Conferir publicação'));
    tela.detectChanges();
    clicar(botao(tela, 'Repetir a publicação'));
    expect(persistir).not.toHaveBeenCalled();
  });

  it('remove a ligação e a frase ao terminar a gravação', () => {
    const { tela, salvando } = montar();
    salvando.set(true);
    tela.detectChanges();
    conferirMotivo(tela, 'Conferir publicação');
    salvando.set(false);
    tela.detectChanges();
    expect(botao(tela, 'Conferir publicação').hasAttribute('aria-describedby')).toBe(false);
    expect((tela.nativeElement as HTMLElement).querySelector(`#${identificador}`)).toBeNull();
  });
});
