import { SELECAO_BASE_PATH as BASE_DA_LEITURA } from '@uniplus/shared-data/selecao';
import { LeituraDoAtoPublicado } from '../leitura-do-ato-publicado';
import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import {
  DocumentosEAtosDoProcessoApi,
  StatusArquivoEnviadoCodigo,
  type AnexoDoEditalDto,
} from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { NumeracaoDasRespostasRecusadas } from '../recusas/numeracao-das-respostas-recusadas';
import { AlteracoesDaListaDeAnexos } from './alteracoes-da-lista-de-anexos.service';
import { AnexosDoEditalComponent } from './anexos-do-edital.component';
import { ListaDeAnexosDoRascunho } from './lista-de-anexos-do-rascunho.service';
import { TrocaDeOrdemDosAnexos } from './troca-de-ordem-dos-anexos.service';

function anexo(id: string): AnexoDoEditalDto {
  return {
    documentoId: id,
    nome: id,
    ordem: 1,
    nomeArquivo: `${id}.pdf`,
    formato: { codigo: 'PDF' as AnexoDoEditalDto['formato']['codigo'], rotulo: 'PDF' },
    situacao: {
      codigo: StatusArquivoEnviadoCodigo.CONFIRMADO,
      rotulo: StatusArquivoEnviadoCodigo.CONFIRMADO,
    },
  };
}

const api = {
  listarAnexosDoEdital: vi.fn(),
  listarDocumentosAPublicar: vi.fn(),
  definirAnexosDoEdital: vi.fn(),
  removerDocumentoAPublicar: vi.fn(),
};
const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

function recusaDoNome() {
  return {
    ok: false as const,
    status: 422,
    problem: {
      status: 422,
      title: 'Falha 422',
      code: 'falha',
      type: '',
      traceId: '',
      errors: [{ field: 'anexos[0].nome', code: 'nome', message: 'Nome recusado.' }],
    },
  };
}

async function montar() {
  const store = TestBed.inject(ProcessoSeletivoStore);
  store.processoSeletivoId.set('processo');
  store.passoAtual.set(store.totalDePassos - 1);
  const fixture = TestBed.createComponent(AnexosDoEditalComponent);
  fixture.detectChanges();
  await tick();
  fixture.detectChanges();
  return { fixture, host: fixture.nativeElement as HTMLElement };
}

async function mudarNome(c: Awaited<ReturnType<typeof montar>>, valor: string): Promise<void> {
  const campo = c.host.querySelector<HTMLInputElement>('#anexo-nome-a') as HTMLInputElement;
  campo.value = valor;
  campo.dispatchEvent(new Event('input'));
  campo.dispatchEvent(new Event('change'));
  await tick();
  c.fixture.detectChanges();
}

const descricaoDoNome = (c: Awaited<ReturnType<typeof montar>>): string | null => {
  const campo = c.host.querySelector('#anexo-nome-a');
  expect(campo).not.toBeNull();
  return campo?.getAttribute('aria-describedby') ?? null;
};

describe('AnexosDoEditalComponent: ids que descrevem o nome do anexo', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    api.listarAnexosDoEdital.mockReturnValue(of({ ok: true, data: [anexo('a')] }));
    api.listarDocumentosAPublicar.mockReturnValue(of({ ok: true, data: [] }));
    TestBed.configureTestingModule({
      imports: [AnexosDoEditalComponent],
      providers: [
        LeituraDoAtoPublicado,
        { provide: BASE_DA_LEITURA, useValue: 'http://localhost:5000' },
        ProcessoSeletivoStore,
        ListaDeAnexosDoRascunho,
        AlteracoesDaListaDeAnexos,
        TrocaDeOrdemDosAnexos,
        NumeracaoDasRespostasRecusadas,
        provideHttpClient(),
        { provide: DocumentosEAtosDoProcessoApi, useValue: api },
        { provide: PermissoesService, useValue: { tem: () => true } },
      ],
    });
  });

  it('cita só a dica quando o nome serve e o servidor não o recusa', async () => {
    const c = await montar();
    expect(descricaoDoNome(c)).toBe('anexo-nome-dica-a');
  });

  it('cita a dica e depois o erro enquanto se digita um nome que não serve', async () => {
    const c = await montar();
    const campo = c.host.querySelector<HTMLInputElement>('#anexo-nome-a') as HTMLInputElement;
    campo.value = 'pasta/cronograma';
    campo.dispatchEvent(new Event('input'));
    c.fixture.detectChanges();
    expect(descricaoDoNome(c)).toBe('anexo-nome-dica-a anexo-nome-erro-a');
  });

  it('cita a dica e depois a recusa do servidor quando o nome serve', async () => {
    api.definirAnexosDoEdital.mockReturnValue(of(recusaDoNome()));
    const c = await montar();
    await mudarNome(c, 'Novo nome');
    expect(descricaoDoNome(c)).toBe('anexo-nome-dica-a anexo-nome-recusa-a');
  });
});
