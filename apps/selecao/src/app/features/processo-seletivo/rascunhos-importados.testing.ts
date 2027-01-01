import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AnuncioDaConclusao } from '@uniplus/shared-ui/components';
import { UnidadesApi } from '@uniplus/shared-data/organizacao';
import { RascunhosDeProcessosSeletivosApi } from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { RascunhosImportadosComponent } from './rascunhos-importados.component';

const item = {
  id: 'um',
  nome: null,
  unidadeAdministradoraOrigemId: 'unidade',
  revisao: 1,
  atualizadoEm: '2026-12-10T03:00:00Z',
  _links: { self: '/um', conformidade: '/conformidade', conformidade_legal: '/legal' },
};
export const itemDaLista = {
  ...item,
  id: 'rascunho-1',
  unidadeAdministradoraOrigemId: 'unidade-1',
  _links: { ...item._links, self: '/rascunho-1' },
};
export const sucessoDaLista = (data: readonly (typeof itemDaLista)[], link = '') => ({
  ok: true as const,
  data,
  status: 200,
  headers: new HttpHeaders({ Link: link }),
});
export const falhaDaLista = (status: number, code: string) => ({
  ok: false as const,
  status,
  headers: new HttpHeaders(),
  problem: {
    title: 'Falha na leitura',
    detail: 'Detalhe completo',
    status,
    code,
    type: `https://api.example/${code}`,
    traceId: '',
  },
});
export const sucesso = sucessoDaLista([item], '</colecao?cursor=proximo>; rel="next"');
const falhaPadrao = falhaDaLista(503, 'uniplus.erro');
export const falha = {
  ...falhaPadrao,
  problem: { ...falhaPadrao.problem, detail: 'Falha', type: 'https://api.example/erro' },
};
export const unidade = {
  ok: true as const,
  data: { id: 'unidade', sigla: 'UNI', nome: 'Unidade' },
  status: 200,
  headers: new HttpHeaders(),
};
export const listar = vi.fn();
export const obter = vi.fn();

export function configurarLista() {
  listar.mockReset();
  obter.mockReset().mockReturnValue(of(unidade));
  TestBed.configureTestingModule({
    imports: [RascunhosImportadosComponent],
    providers: [
      provideRouter([]),
      { provide: AnuncioDaConclusao, useValue: { anunciar: vi.fn() } },
      { provide: RascunhosDeProcessosSeletivosApi, useValue: { listar } },
      { provide: UnidadesApi, useValue: { obter } },
    ],
  });
}

export function montarLista() {
  const tela = TestBed.createComponent(RascunhosImportadosComponent);
  document.body.append(tela.nativeElement as HTMLElement);
  tela.detectChanges();
  return tela;
}
