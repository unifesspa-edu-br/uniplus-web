import { HttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import {
  RecursosDaInscricaoApi,
  SELECAO_BASE_PATH,
  type ResultadoDaInscricaoDto,
} from '@uniplus/shared-data/selecao';
import { okResult } from '@uniplus/shared-testing';
import type { PublicacoesDoCertame } from '../../publicacoes/publicacoes.model';
import { PublicacoesRepository } from '../../publicacoes/publicacoes.repository';
import { ResultadoDaInscricaoComponent } from './resultado-da-inscricao.component';
import { recurso, resultado } from './resultado-da-inscricao.testing';

const publicacoes: PublicacoesDoCertame = {
  publicacoes: [
    {
      id: 'ato',
      data: '2027-01-26',
      titulo: 'Resultado',
      tipo: 'Resultado',
      documentos: {
        principal: {
          nome: 'Resultado.pdf',
          formato: 'PDF',
          tamanho: '1 MB',
          url: '/resultado.pdf',
        },
        anexos: [{ nome: 'Lista.csv', formato: 'CSV', tamanho: '2 KB', url: '/lista.csv' }],
      },
    },
  ],
};

function preparar(
  buscarPorCertames: PublicacoesRepository['buscarPorCertames'],
  resultados: readonly ResultadoDaInscricaoDto[] = [resultado],
  get = vi.fn(() => of(okResult({ identificadorLegivel: 'certame' }))),
) {
  TestBed.configureTestingModule({
    imports: [ResultadoDaInscricaoComponent],
    providers: [
      provideRouter([]),
      { provide: SELECAO_BASE_PATH, useValue: '' },
      { provide: HttpClient, useValue: { get } },
      { provide: PublicacoesRepository, useValue: { buscarPorCertames } },
      {
        provide: RecursosDaInscricaoApi,
        useValue: {
          listarResultados: () => of(okResult(resultados)),
          listar: () => of(okResult([recurso])),
        },
      },
    ],
  });
  const tela = TestBed.createComponent(ResultadoDaInscricaoComponent);
  tela.componentRef.setInput('processoId', 'processo');
  tela.componentRef.setInput('nomeDoProcesso', 'Processo');
  tela.detectChanges();
  return { tela, get };
}

async function atualizar(tela: ReturnType<typeof preparar>['tela']) {
  await tela.whenStable();
  tela.detectChanges();
  return tela.nativeElement as HTMLElement;
}

const certameInicial = [{ processoSeletivoId: 'processo', identificadorLegivel: 'certame' }];
const certameAntigo = [{ processoSeletivoId: 'processo', identificadorLegivel: 'antigo' }];
const certameNovo = [{ processoSeletivoId: 'outro', identificadorLegivel: 'novo' }];

function prepararTrocaImediata() {
  const anterior = new Subject<ReturnType<typeof okResult<{ identificadorLegivel: string }>>>();
  const get = vi
    .fn()
    .mockReturnValueOnce(anterior)
    .mockReturnValueOnce(of(okResult({ identificadorLegivel: 'novo' })));
  const antiga: PublicacoesDoCertame = {
    publicacoes: [
      {
        ...publicacoes.publicacoes[0],
        documentos: {
          principal: { nome: 'Antigo.pdf', formato: 'PDF', tamanho: '1 MB', url: '/antigo.pdf' },
          anexos: [],
        },
      },
    ],
  };
  const buscar = vi.fn((certames: Parameters<PublicacoesRepository['buscarPorCertames']>[0]) =>
    of(
      new Map([
        [
          certames[0].processoSeletivoId,
          certames[0].processoSeletivoId === 'outro' ? publicacoes : antiga,
        ],
      ]),
    ),
  );
  const { tela } = preparar(buscar, [resultado], get);
  return { anterior, get, buscar, tela };
}

function publicacoesApenasComAnexos(): PublicacoesDoCertame {
  const dados: PublicacoesDoCertame = {
    publicacoes: [
      {
        ...publicacoes.publicacoes[0],
        documentos: { anexos: publicacoes.publicacoes[0].documentos.anexos },
      },
    ],
  };
  return dados;
}

function prepararTrocaComRespostaTardia() {
  const anterior = new Subject<ReturnType<typeof okResult<{ identificadorLegivel: string }>>>();
  const get = vi
    .fn()
    .mockReturnValueOnce(anterior)
    .mockReturnValueOnce(of(okResult({ identificadorLegivel: 'novo' })));
  const buscar = vi.fn(() => of(new Map([['outro', { publicacoes: [] }]])));
  const { tela } = preparar(buscar, [resultado], get);
  return { anterior, get, buscar, tela };
}

function prepararPublicacoesPendentes() {
  const anterior = new Subject<ReadonlyMap<string, PublicacoesDoCertame | null>>();
  const buscar = vi
    .fn()
    .mockReturnValueOnce(anterior)
    .mockReturnValueOnce(of(new Map([['outro', { publicacoes: [] }]])));
  const { tela } = preparar(buscar);
  return { anterior, buscar, tela };
}

function prepararResultadosDistintos() {
  const corrigido = { ...resultado, publicacao: { ...resultado.publicacao, atoId: 'corrigido' } };
  const outro = {
    ...publicacoes.publicacoes[0],
    id: 'corrigido',
    documentos: {
      principal: { nome: 'Correção.pdf', formato: 'PDF', tamanho: '3 MB', url: '/correcao.pdf' },
      anexos: [],
    },
  };
  const buscar = vi.fn(() =>
    of(new Map([['processo', { publicacoes: [outro, ...publicacoes.publicacoes] }]])),
  );
  const { tela } = preparar(buscar, [corrigido, resultado]);
  return { tela, buscar };
}

describe('documentos no resultado da inscrição', () => {
  it('associa documentos distintos a cada resultado em uma consulta', async () => {
    const { tela, buscar } = prepararResultadosDistintos();
    const elemento = await atualizar(tela);
    const artigos = elemento.querySelectorAll('section > article');
    expect(artigos[0].querySelector('a[href="/correcao.pdf"]')).not.toBeNull();
    expect(artigos[0].querySelector('a[href="/resultado.pdf"]')).toBeNull();
    expect(artigos[1].querySelector('a[href="/resultado.pdf"]')).not.toBeNull();
    expect(buscar).toHaveBeenCalledTimes(1);
  });

  it('mostra principal e anexo do ato com identificação e contexto', async () => {
    const buscar = vi.fn(() => of(new Map([['processo', publicacoes]])));
    const { tela, get } = preparar(buscar);
    const elemento = await atualizar(tela);
    expect(buscar).toHaveBeenCalledWith(certameInicial);
    expect(get).toHaveBeenCalledTimes(1);
    expect(elemento.querySelector('a[href="/resultado.pdf"]')?.textContent).toContain(
      'Resultado — Preliminar',
    );
    expect(elemento.querySelector('a[href="/lista.csv"]')?.textContent).toContain('Lista.csv');
    expect(elemento.textContent).toContain('PDF, 1 MB');
    expect(elemento.textContent).toContain('CSV, 2 KB');
    expect(elemento.textContent).toContain('Se o documento não abrir');
  });

  it('mostra aviso uma vez para dois resultados sem ocultar documentos', async () => {
    const outro = { ...resultado, publicacao: { ...resultado.publicacao, atoId: 'outro-ato' } };
    const dados: PublicacoesDoCertame = {
      aviso: 'Publicações incompletas',
      publicacoes: [publicacoes.publicacoes[0], { ...publicacoes.publicacoes[0], id: 'outro-ato' }],
    };
    const { tela } = preparar(() => of(new Map([['processo', dados]])), [resultado, outro]);
    const elemento = await atualizar(tela);
    expect(elemento.textContent?.match(/Publicações incompletas/g)).toHaveLength(1);
    expect(elemento.querySelectorAll('a[href="/resultado.pdf"]')).toHaveLength(2);
  });

  it('mostra anexos e explica a ausência do principal', async () => {
    const dados = publicacoesApenasComAnexos();
    const { tela } = preparar(() => of(new Map([['processo', dados]])));
    const elemento = await atualizar(tela);
    expect(elemento.textContent).toContain('O documento principal ainda não está disponível');
    expect(elemento.querySelector('a[href="/lista.csv"]')).not.toBeNull();
    expect(elemento.textContent).toContain('Se o documento não abrir');
    expect(elemento.textContent).not.toContain(
      'Os documentos deste resultado ainda não estão disponíveis',
    );
    expect(elemento.textContent).not.toContain('Publicações incompletas');
  });

  it('não usa o ato antigo quando o vigente está ausente', async () => {
    const antiga = { ...publicacoes.publicacoes[0], id: 'antigo' };
    const { tela } = preparar(() => of(new Map([['processo', { publicacoes: [antiga] }]])));
    const elemento = await atualizar(tela);
    expect(elemento.querySelector('a[href="/resultado.pdf"]')).toBeNull();
    expect(elemento.textContent).toContain('ainda não estão disponíveis');
    expect(elemento.textContent).not.toContain('Se o documento não abrir');
    expect(elemento.textContent).not.toContain('O documento principal ainda não está disponível');
    expect(elemento.textContent).toContain('Classificada');
  });

  it('descarta resposta do processo anterior', async () => {
    const { anterior, buscar, tela } = prepararPublicacoesPendentes();
    await vi.waitFor(() => expect(buscar).toHaveBeenCalledTimes(1));
    tela.componentRef.setInput('processoId', 'outro');
    tela.detectChanges();
    anterior.next(new Map([['processo', publicacoes]]));
    anterior.complete();
    const elemento = await atualizar(tela);
    expect(elemento.querySelector('a[href="/resultado.pdf"]')).toBeNull();
    expect(buscar).toHaveBeenCalledTimes(2);
  });

  it('não consulta publicações quando não há resultados', async () => {
    const buscar = vi.fn(() => of(new Map()));
    const { tela, get } = preparar(buscar, []);
    await atualizar(tela);
    expect(get).not.toHaveBeenCalled();
    expect(buscar).not.toHaveBeenCalled();
  });

  it('recupera quando o mapa não contém o processo', async () => {
    const buscar = vi
      .fn()
      .mockReturnValueOnce(of(new Map()))
      .mockReturnValueOnce(of(new Map([['processo', publicacoes]])));
    const { tela } = preparar(buscar);
    const elemento = await atualizar(tela);
    expect(elemento.textContent).toContain('Classificada');
    expect(elemento.textContent).toContain('Prazo do recurso');
    elemento.querySelector('button')?.click();
    await atualizar(tela);
    expect(elemento.querySelector('a[href="/resultado.pdf"]')).not.toBeNull();
  });

  it('descarta identificador anterior durante troca de processo', async () => {
    const { anterior, get, buscar, tela } = prepararTrocaComRespostaTardia();
    await vi.waitFor(() => expect(get).toHaveBeenCalledTimes(1));
    tela.componentRef.setInput('processoId', 'outro');
    tela.detectChanges();
    await vi.waitFor(() => expect(get).toHaveBeenCalledTimes(2));
    anterior.next(okResult({ identificadorLegivel: 'antigo' }));
    anterior.complete();
    await atualizar(tela);
    expect(buscar).toHaveBeenCalledWith(certameNovo);
    expect(buscar).toHaveBeenCalledTimes(1);
  });

  it('descarta imediatamente o identificador do processo anterior', async () => {
    const { anterior, get, buscar, tela } = prepararTrocaImediata();
    await vi.waitFor(() => expect(get).toHaveBeenCalledTimes(1));
    tela.componentRef.setInput('processoId', 'outro');
    tela.detectChanges();
    anterior.next(okResult({ identificadorLegivel: 'antigo' }));
    expect(buscar).not.toHaveBeenCalledWith(certameAntigo);
    anterior.complete();
    const elemento = await atualizar(tela);
    expect(buscar).toHaveBeenCalledTimes(1);
    expect(buscar).toHaveBeenCalledWith(certameNovo);
    expect(elemento.querySelector('a[href="/resultado.pdf"]')).not.toBeNull();
    expect(elemento.querySelector('a[href="/antigo.pdf"]')).toBeNull();
  });

  it('recupera documentos sem ocultar resultado e recurso', async () => {
    const buscar = vi
      .fn()
      .mockReturnValueOnce(throwError(() => new Error()))
      .mockReturnValueOnce(of(new Map([['processo', publicacoes]])));
    const { tela } = preparar(buscar);
    const elemento = await atualizar(tela);
    expect(elemento.textContent).toContain('Classificada');
    expect(elemento.textContent).toContain('Prazo do recurso');
    expect(elemento.textContent).toContain('Não foi possível carregar os documentos publicados');
    elemento.querySelector('button')?.click();
    await atualizar(tela);
    expect(elemento.querySelector('a[href="/resultado.pdf"]')).not.toBeNull();
    expect(buscar).toHaveBeenCalledTimes(2);
  });
});
