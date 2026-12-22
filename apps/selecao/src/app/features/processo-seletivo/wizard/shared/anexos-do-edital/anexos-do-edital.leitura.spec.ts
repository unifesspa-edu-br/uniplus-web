import { SELECAO_BASE_PATH as BASE_DA_LEITURA } from '@uniplus/shared-data/selecao';
import { LeituraDoAtoPublicado } from '../leitura-do-ato-publicado';
import { provideHttpClient } from '@angular/common/http';
import { signal } from '@angular/core';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { SELECAO_BASE_PATH, type AnexoDoEditalDto } from '@uniplus/shared-data/selecao';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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

describe('leitura dos anexos na tela', () => {
  it('não anuncia lista vazia durante leitura ou falha', () => {
    const fixture = TestBed.createComponent(AnexosDoEditalComponent);
    const host = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    expect(host.textContent).toContain('Lendo os anexos do edital');
    expect(host.textContent).not.toContain('Nenhum anexo no edital.');
    estado.set('falha');
    fixture.detectChanges();
    expect(host.textContent).toContain('O servidor não está respondendo no momento.');
    expect(host.textContent).not.toContain('Nenhum anexo no edital.');
    estado.set('lida');
    fixture.detectChanges();
    expect(host.textContent).toContain('Nenhum anexo no edital.');
  });
});

const motivos = [
  ['EM_VERIFICACAO', 'Em verificação', 'verificando'],
  ['RECUSADO', 'Recusado', 'erro'],
  ['REENVIO_NECESSARIO', 'Reenvio necessário', 'erro'],
  ['PENDENTE', 'Pendente', 'erro'],
] as const;

it.each(motivos)('mostra formato e situação %s', (codigo, rotulo, fase) => {
  const store = TestBed.inject(ProcessoSeletivoStore);
  store.processoSeletivoId.set('processo');
  store.patchObjectSection('publicacao', {
    anexos: [
      {
        id: 'a',
        documentoAPublicarId: 'a',
        nome: 'A',
        nomeArquivo: 'a.pdf',
        fase,
        progress: 100,
        mensagem: codigo === 'RECUSADO' ? 'Arquivo protegido.' : undefined,
        noServidor: {
          nome: 'A',
          formato: { codigo: 'PDF' as AnexoDoEditalDto['formato']['codigo'], rotulo: 'PDF' },
          situacao: { codigo: codigo as AnexoDoEditalDto['situacao']['codigo'], rotulo },
        },
      },
    ],
  });
  estado.set('lida');
  const fixture = TestBed.createComponent(AnexosDoEditalComponent);
  fixture.detectChanges();
  const item = fixture.componentInstance.itens()[0];
  expect(item.detalhe).toBe(codigo === 'EM_VERIFICACAO' ? `PDF · ${rotulo}` : 'PDF');
  expect(item.podeRetirar).toBe(true);
  if (codigo !== 'EM_VERIFICACAO') expect(item.fase).toBe('encerrado');
  if (codigo === 'RECUSADO') expect(item.mensagem).toBe('Recusado. Arquivo protegido.');
});

function anexoParaAnuncio(codigo: AnexoDoEditalDto['situacao']['codigo'], rotulo: string) {
  return {
    id: 'a',
    nome: 'A',
    nomeArquivo: 'a.pdf',
    fase: 'erro' as const,
    progress: 100,
    mensagem: 'Arquivo indisponível.',
    noServidor: {
      nome: 'A',
      formato: { codigo: 'PDF' as AnexoDoEditalDto['formato']['codigo'], rotulo: 'PDF' },
      situacao: { codigo, rotulo },
    },
  };
}

it('anuncia mudança de situação com a mesma mensagem', () => {
  const store = TestBed.inject(ProcessoSeletivoStore);
  store.processoSeletivoId.set('processo');
  store.patchObjectSection('publicacao', {
    anexos: [anexoParaAnuncio(StatusArquivoEnviadoCodigo.RECUSADO, 'Recusado')],
  });
  estado.set('lida');
  const fixture = TestBed.createComponent(AnexosDoEditalComponent);
  fixture.detectChanges();
  const anuncio = () =>
    fixture.nativeElement.querySelector('ui-file-upload [aria-live="polite"]')?.textContent;
  expect(anuncio()).toContain('Recusado');
  store.patchObjectSection('publicacao', {
    anexos: [anexoParaAnuncio(StatusArquivoEnviadoCodigo.REENVIO_NECESSARIO, 'Reenvio necessário')],
  });
  fixture.detectChanges();
  expect(anuncio()).toContain('Reenvio necessário');
});

it('associa recusas à ordem da publicação recusada mesmo após a lista mudar', () => {
  const store = TestBed.inject(ProcessoSeletivoStore);
  store.processoSeletivoId.set('processo');
  store.patchObjectSection('publicacao', {
    anexos: [
      {
        id: 'b',
        documentoAPublicarId: 'b',
        nome: 'B',
        nomeArquivo: 'b.pdf',
        fase: 'confirmado',
        progress: 100,
      },
      {
        id: 'a',
        documentoAPublicarId: 'a',
        nome: 'A',
        nomeArquivo: 'a.pdf',
        fase: 'confirmado',
        progress: 100,
      },
    ],
  });
  estado.set('lida');
  const fixture = TestBed.createComponent(AnexosDoEditalComponent);
  fixture.componentRef.setInput('idsDosAnexosNaRecusa', ['a', 'b']);
  fixture.componentRef.setInput('recusas', [
    {
      campo: 'anexos[0].documentoId',
      mensagem: 'Anexo repetido',
      codigo: 'repetido',
      ordem: 0,
      resposta: 1,
      origem: 'publicacao',
      aConferir: false,
    },
    {
      campo: 'anexos[1].nome',
      mensagem: 'Nome recusado',
      codigo: 'nome',
      ordem: 1,
      resposta: 1,
      origem: 'publicacao',
      aConferir: false,
    },
    {
      campo: 'anexos',
      mensagem: 'Lista recusada',
      codigo: 'lista',
      ordem: 2,
      resposta: 1,
      origem: 'publicacao',
      aConferir: false,
    },
  ]);
  fixture.detectChanges();
  const campos = fixture.componentInstance;
  expect(campos.estadoDoNome(campos.anexos()[0]).recusas[0].mensagem).toBe('Nome recusado');
  expect(campos.estadoDoNome(campos.anexos()[1]).recusas[0].mensagem).toBe('Anexo repetido');
  expect(campos.recusasDaLista()[0].mensagem).toBe('Lista recusada');
});

import {
  DocumentosEAtosDoProcessoApi,
  FinalidadeDoDocumentoCodigo,
  StatusArquivoEnviadoCodigo,
} from '@uniplus/shared-data/selecao';
import { NumeracaoDasRespostasRecusadas } from '../recusas/numeracao-das-respostas-recusadas';
import { of, Subject, throwError } from 'rxjs';

function recebido(id: string): AnexoDoEditalDto {
  return {
    documentoId: id,
    nome: `Nome ${id}`,
    nomeArquivo: `${id}.pdf`,
    ordem: 1,
    formato: { codigo: 'PDF' as AnexoDoEditalDto['formato']['codigo'], rotulo: 'PDF' },
    situacao: { codigo: StatusArquivoEnviadoCodigo.CONFIRMADO, rotulo: 'Confirmado' },
  };
}
const api = {
  listarAnexosDoEdital: vi.fn(),
  listarDocumentosAPublicar: vi.fn(),
  iniciarEnvioDocumentoAPublicar: vi.fn(),
};
const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
let permissao = true;

async function montarComLeitura(consulta = false) {
  const store = TestBed.inject(ProcessoSeletivoStore);
  store.processoSeletivoId.set('processo');
  store.passoAtual.set(store.totalDePassos - 1);
  store.publicacaoNaoConfirmada.set(consulta);
  const fixture = TestBed.createComponent(AnexosDoEditalComponent);
  fixture.detectChanges();
  await tick();
  fixture.detectChanges();
  return { fixture, store, host: fixture.nativeElement as HTMLElement };
}

describe('leitura da lista do servidor', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    vi.resetAllMocks();
    permissao = true;
    api.listarAnexosDoEdital.mockReturnValue(
      of({ ok: true, data: [recebido('b'), recebido('a')] }),
    );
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
        { provide: PermissoesService, useValue: { tem: () => permissao } },
      ],
    });
  });

  it('reabre na ordem e com os nomes guardados e oferece conferir', async () => {
    const c = await montarComLeitura();
    expect(api.listarAnexosDoEdital).toHaveBeenCalledWith('processo');
    expect(c.store.draft().publicacao.anexos.map((item) => item.nome)).toEqual([
      'Nome b',
      'Nome a',
    ]);
    expect(
      [...c.host.querySelectorAll<HTMLInputElement>('input[id^="anexo-nome-"]')].map(
        (campo) => campo.value,
      ),
    ).toEqual(['Nome b', 'Nome a']);
    expect(c.host.querySelectorAll('button[aria-label^="Conferir o anexo"]')).toHaveLength(2);
  });

  it('pede o motivo com a finalidade de anexo e mostra-o na tela', async () => {
    const recusado = {
      ...recebido('a'),
      situacao: { codigo: StatusArquivoEnviadoCodigo.RECUSADO, rotulo: 'Recusado' },
    };
    api.listarAnexosDoEdital.mockReturnValue(of({ ok: true, data: [recusado] }));
    api.listarDocumentosAPublicar.mockReturnValue(
      of({ ok: true, data: [{ id: 'a', mensagem: 'Arquivo protegido.' }] }),
    );
    const c = await montarComLeitura();
    expect(api.listarDocumentosAPublicar).toHaveBeenCalledWith(
      'processo',
      FinalidadeDoDocumentoCodigo.ANEXO_DO_EDITAL,
    );
    expect(c.host.textContent).toContain('Arquivo protegido.');
    expect(TestBed.inject(ListaDeAnexosDoRascunho).impedimentos().length).toBeGreaterThan(0);
  });

  it.each([false, true])('não mostra lista vazia em falha nem em consulta=%s', async (consulta) => {
    api.listarAnexosDoEdital.mockReturnValue(throwError(() => new Error('rede')));
    const c = await montarComLeitura(consulta);
    expect(c.host.textContent).toContain('O servidor não está respondendo no momento.');
    expect(c.host.textContent).not.toContain('Nenhum anexo no edital.');
    api.listarAnexosDoEdital.mockReturnValue(of({ ok: true, data: [] }));
    const botao = [...c.host.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Tentar novamente'),
    );
    expect(botao).toBeDefined();
    botao?.focus();
    botao?.click();
    await tick();
    c.fixture.detectChanges();
    await tick();
    c.fixture.detectChanges();
    if (consulta) expect(c.host.textContent).not.toContain('Nenhum anexo no edital.');
    else expect(c.host.textContent).toContain('Nenhum anexo no edital.');
    expect(c.host.textContent).not.toContain('O servidor não está respondendo no momento.');
    expect(document.activeElement?.id).toBe('anexos-edital-titulo');
  });

  it('mostra na tela o título da recusa da leitura', async () => {
    api.listarAnexosDoEdital.mockReturnValue(
      of({
        ok: false,
        status: 403,
        problem: {
          status: 403,
          title: 'Acesso à lista recusado.',
          code: 'teste',
          type: '',
          traceId: '',
        },
      }),
    );
    const c = await montarComLeitura();
    expect(c.host.textContent).toContain('Acesso à lista recusado.');
  });

  it('não lê, grava nem retira quando falta permissão', async () => {
    permissao = false;
    const c = await montarComLeitura();
    c.fixture.componentInstance.aoEscolherArquivos([new File(['a'], 'a.pdf')]);
    await c.fixture.componentInstance.guardarNomes();
    c.fixture.componentInstance.retirar('a');
    expect(api.listarAnexosDoEdital).not.toHaveBeenCalled();
    expect(api.listarDocumentosAPublicar).not.toHaveBeenCalled();
  });

  it('descarta a leitura antiga após trocar de processo', async () => {
    const antiga = new Subject<{ ok: true; data: AnexoDoEditalDto[] }>();
    api.listarAnexosDoEdital
      .mockReturnValueOnce(antiga)
      .mockReturnValue(of({ ok: true, data: [recebido('novo')] }));
    const c = await montarComLeitura();
    c.store.reset();
    c.store.processoSeletivoId.set('outro');
    c.store.passoAtual.set(c.store.totalDePassos - 1);
    c.fixture.detectChanges();
    await tick();
    antiga.next({ ok: true, data: [recebido('antigo')] });
    await tick();
    c.fixture.detectChanges();
    expect(c.store.draft().publicacao.anexos.map((item) => item.nome)).toEqual(['Nome novo']);
  });
  it('não inicia no processo novo o envio que aguardava na fila do anterior', async () => {
    const c = await montarComLeitura();
    const lista = TestBed.inject(ListaDeAnexosDoRascunho);
    let liberar: () => void = () => undefined;
    const ocupada = lista.enfileirar(
      () =>
        new Promise<void>((resolve) => {
          liberar = resolve;
        }),
    );
    await Promise.resolve();
    c.fixture.componentInstance.aoEscolherArquivos([new File(['a'], 'a.pdf')]);
    c.store.reset();
    c.store.processoSeletivoId.set('outro');
    c.store.passoAtual.set(c.store.totalDePassos - 1);
    c.fixture.detectChanges();
    liberar();
    await ocupada;
    await tick();
    expect(api.iniciarEnvioDocumentoAPublicar).not.toHaveBeenCalled();
  });
});
