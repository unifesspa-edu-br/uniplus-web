import { HttpContext, HttpHeaders } from '@angular/common/http';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { apiFailure, apiOk } from '@uniplus/shared-core/http';
import {
  DecisoesDaHomologacaoApi,
  IdentificadoresDaApuracaoApi,
} from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ParecerEmConjuntoDialogComponent } from '../../parecer-da-banca/parecer-em-conjunto-dialog.component';
import { ParecerEmConjunto } from '../../parecer-da-banca/parecer-em-conjunto';
import { MotivosDoParecer } from '../../parecer-da-banca/motivos-do-parecer';
import { ATO_DA_HOMOLOGACAO } from './ato-da-homologacao';

const headers = new HttpHeaders();
const falha = (status: number) =>
  apiFailure({ type: '', title: '', status, code: 'erro', traceId: '' }, status, headers);
const chave = (contexto: HttpContext) =>
  [...contexto.keys()]
    .map((token) => contexto.get(token))
    .find((valor) => typeof valor === 'string');
const filtro = { sugestao: 'todas', situacaoDoParecer: 'todas', numeroDaInscricao: '' } as const;
let fixture: ComponentFixture<ParecerEmConjuntoDialogComponent>;
let decidir: ReturnType<typeof vi.fn>;
let listar: ReturnType<typeof vi.fn>;

function iniciar(escopo: object = { tipo: 'pagina', ids: ['antigo'] }, quantidade = 1): void {
  fixture = TestBed.createComponent(ParecerEmConjuntoDialogComponent);
  fixture.componentRef.setInput('local', { processoId: 'p', faseId: 'f', bancaId: 'b' });
  fixture.componentRef.setInput('escopo', escopo);
  fixture.componentRef.setInput('quantidade', quantidade);
  fixture.componentRef.setInput('descricaoDoEscopo', 'do grupo anterior');
  fixture.componentInstance.aberto.set(true);
  fixture.detectChanges();
  const select = fixture.nativeElement.querySelector('select') as HTMLSelectElement;
  select.value = 'motivo';
  select.dispatchEvent(new Event('change'));
  fixture.detectChanges();
}

async function confirmar(): Promise<void> {
  (fixture.nativeElement.querySelector('button.btn--primary') as HTMLButtonElement).click();
  await fixture.whenStable();
  fixture.detectChanges();
}

function reabrir(): void {
  (
    fixture.nativeElement.querySelector(
      'button.btn--tertiary:not([aria-label])',
    ) as HTMLButtonElement
  ).click();
  fixture.detectChanges();
  fixture.componentRef.setInput('escopo', { tipo: 'pagina', ids: ['novo', 'outro'] });
  fixture.componentRef.setInput('quantidade', 2);
  fixture.componentRef.setInput('descricaoDoEscopo', 'do grupo novo');
  fixture.componentInstance.aberto.set(true);
  fixture.detectChanges();
}

describe('envio pendente no diálogo de deferimento', () => {
  beforeEach(() => {
    decidir = vi.fn(() =>
      of(apiOk({ quantidadeDeDecisoes: 1, decididoEm: '2026-12-18' }, 200, headers)),
    );
    listar = vi.fn(() => of(apiOk([{ inscricaoId: 'antigo' }], 200, headers)));
    TestBed.configureTestingModule({
      providers: [
        ATO_DA_HOMOLOGACAO,
        ParecerEmConjunto,
        { provide: DecisoesDaHomologacaoApi, useValue: { decidir } },
        { provide: IdentificadoresDaApuracaoApi, useValue: { listar } },
      ],
    });
    TestBed.overrideComponent(ParecerEmConjuntoDialogComponent, {
      remove: { providers: [MotivosDoParecer] },
      add: {
        providers: [
          {
            provide: MotivosDoParecer,
            useValue: {
              favoraveis: signal([{ id: 'motivo', descricao: 'Favorável' }]),
              carregando: signal(false),
              erro: signal(''),
              carregar: vi.fn(),
            },
          },
        ],
      },
    });
  });

  it('mantém o grupo anterior e repete o mesmo pedido', async () => {
    decidir.mockReturnValueOnce(of(falha(503)));
    iniciar();
    await confirmar();
    reabrir();
    expect(fixture.nativeElement.textContent).toContain('1 inscrição do grupo anterior');
    expect(fixture.nativeElement.textContent).toContain('Este é o envio anterior, sem confirmação');
    await confirmar();
    expect(decidir.mock.calls[1][1]).toEqual(decidir.mock.calls[0][1]);
    expect(chave(decidir.mock.calls[0][2])).toBeTruthy();
    expect(chave(decidir.mock.calls[1][2])).toBe(chave(decidir.mock.calls[0][2]));
  });

  it('preserva o envio incerto ao recriar o diálogo', async () => {
    decidir.mockReturnValueOnce(of(falha(503)));
    iniciar();
    await confirmar();
    fixture.destroy();
    iniciar();
    expect(fixture.nativeElement.textContent).toContain('Este é o envio anterior, sem confirmação');
    await confirmar();
    expect(decidir.mock.calls[1][1]).toEqual(decidir.mock.calls[0][1]);
    expect(chave(decidir.mock.calls[1][2])).toBe(chave(decidir.mock.calls[0][2]));
  });

  it('congela a contagem confirmada depois de uma alteração', async () => {
    decidir.mockReturnValueOnce(of(falha(503)));
    iniciar({ tipo: 'filtro', filtro, quantidade: 2 }, 2);
    await confirmar();
    expect(fixture.nativeElement.textContent).toContain('A 1 inscrição');
    await confirmar();
    reabrir();
    expect(fixture.nativeElement.textContent).toContain('1 inscrição do grupo anterior');
  });

  it('mantém o grupo anterior quando a repetição é recusada', async () => {
    decidir.mockReturnValueOnce(of(falha(503))).mockReturnValueOnce(of(falha(422)));
    iniciar();
    await confirmar();
    reabrir();
    await confirmar();
    expect(fixture.nativeElement.textContent).toContain('1 inscrição do grupo anterior');
  });

  it('mostra o grupo novo depois de uma recusa clara', async () => {
    decidir.mockReturnValueOnce(of(falha(422)));
    iniciar();
    await confirmar();
    reabrir();
    expect(fixture.nativeElement.textContent).toContain('2 inscrições do grupo novo');
  });
});
