import { SELECAO_BASE_PATH as BASE_DA_LEITURA } from '@uniplus/shared-data/selecao';
import { LeituraDoAtoPublicado } from '../leitura-do-ato-publicado';
import { provideHttpClient } from '@angular/common/http';
import { signal } from '@angular/core';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { TestBed } from '@angular/core/testing';
import { beforeEach, expect, it, vi } from 'vitest';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { AnexosDoEditalComponent } from './anexos-do-edital.component';
import { ListaDeAnexosDoRascunho } from './lista-de-anexos-do-rascunho.service';
import { AlteracoesDaListaDeAnexos } from './alteracoes-da-lista-de-anexos.service';
import { TrocaDeOrdemDosAnexos } from './troca-de-ordem-dos-anexos.service';

const estado = signal<'nao_lida' | 'lendo' | 'falha' | 'lida'>('nao_lida');
const retirar = vi.fn();
const lista = {
  podePublicar: () => true,
  estado,
  erro: signal('O servidor não está respondendo no momento.'),
  ler: vi.fn(),
  reler: vi.fn(),
  enfileirar: vi.fn(),
};
const alteracoes = {
  retiradaConcluida: signal(null),
  anuncio: signal(''),
  avisoDaLista: signal([]),
  recusasPorDocumento: signal(new Map()),
  impedimentos: () => [],
  nomePendente: signal(false),
  trocandoOrdem: signal(false),
  guardarNomes: vi.fn(),
  retirar,
};

beforeEach(() => {
  estado.set('nao_lida');
  retirar.mockReset();
  TestBed.configureTestingModule({
    imports: [AnexosDoEditalComponent],
    providers: [
      LeituraDoAtoPublicado,
      { provide: BASE_DA_LEITURA, useValue: 'http://localhost:5000' },
      ProcessoSeletivoStore,
      provideHttpClient(),
      { provide: PermissoesService, useValue: { tem: () => true } },
      { provide: SELECAO_BASE_PATH, useValue: 'http://localhost:5000' },
      { provide: ListaDeAnexosDoRascunho, useValue: lista },
      { provide: AlteracoesDaListaDeAnexos, useValue: alteracoes },
      {
        provide: TrocaDeOrdemDosAnexos,
        useValue: { trocando: signal(false), posicaoDoAnexo: () => null, podeMover: () => false },
      },
    ],
  });
});

it.each([false, true])('explica a publicação não confirmada com anexos=%s', (temAnexos) => {
  const store = TestBed.inject(ProcessoSeletivoStore);
  store.processoSeletivoId.set('processo');
  store.publicacaoNaoConfirmada.set(true);
  estado.set('lida');
  const fixture = TestBed.createComponent(AnexosDoEditalComponent);
  fixture.detectChanges();
  store.projetarSecao('publicacao', {
    anexos: temAnexos
      ? [{ id: 'a', nome: 'Nome a', nomeArquivo: 'a.pdf', fase: 'confirmado', progress: 100 }]
      : [],
  });
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  const texto = host.textContent ?? '';
  expect(texto).toContain(
    'A publicação ainda não pôde ser confirmada. Recarregue a página para conferir os anexos do edital.',
  );
  expect(texto).not.toContain('Nenhum anexo no edital.');
  expect(texto).not.toContain('A versão vigente do edital não tem anexos.');
  expect(texto.includes('A lista abaixo é a dos anexos enviados nesta tela.')).toBe(temAnexos);
  expect(host.querySelectorAll('.anexos-edital__lista li')).toHaveLength(temAnexos ? 1 : 0);
  if (temAnexos) expect(texto).toContain('Nome a');
});
