import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpHeaders } from '@angular/common/http';
import { apiOk } from '@uniplus/shared-core/http';
import { Subject, throwError } from 'rxjs';
import {
  RegrasCatalogoApi,
  TipoRegraCodigo,
  type RegraCatalogoDto,
} from '@uniplus/shared-data/selecao';
import { CatalogoDasRegrasDoPreenchimento } from '../../shared/preenchimento-das-vagas/catalogo-das-regras-do-preenchimento.service';
import {
  montarOCenario,
  PROCESSO_DTO_MINIMO,
  PROCESSO_ID,
  type CenarioDaRevisao,
} from './revisao.testing';

const aviso = 'Escolha a regra do momento do remanejamento.';
const regra = {
  codigo: 'momento',
  versao: '1',
  tipo: { codigo: TipoRegraCodigo.REGRA_MOMENTO_REMANEJAMENTO },
} as RegraCatalogoDto;
const processoEmRascunho = {
  ...PROCESSO_DTO_MINIMO,
  situacao: { codigo: 'RASCUNHO', rotulo: 'Rascunho' },
};

/** O processo em rascunho com o preenchimento das vagas gravado sem a regra do momento. */
function gravarSemARegra(cenario: CenarioDaRevisao): void {
  cenario.store.remoteSnapshot.set(processoEmRascunho as never);
  cenario.store.oferta.registrarPreenchimentoGravado({});
}

describe('aviso do momento na Revisão', () => {
  let cenario: CenarioDaRevisao;
  let catalogo: CatalogoDasRegrasDoPreenchimento;

  beforeEach(async () => {
    cenario = await montarOCenario();
    catalogo = cenario.fixture.debugElement.injector.get(CatalogoDasRegrasDoPreenchimento);
    gravarSemARegra(cenario);
    catalogo.regras.set([regra]);
    catalogo.situacao.set('pronta');
  });

  function texto(): string {
    cenario.fixture.detectChanges();
    return (cenario.fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('mostra a orientação com preenchimento gravado sem a regra', () => {
    expect(texto()).toContain(aviso);
  });
  it('não mostra quando a regra está gravada', () => {
    cenario.store.oferta.registrarPreenchimentoGravado({
      regraDoMomentoDoRemanejamento: { codigo: 'momento', versao: '1' },
    });
    expect(texto()).not.toContain(aviso);
  });
  it('não mostra sem opção no catálogo', () => {
    catalogo.regras.set([]);
    expect(texto()).not.toContain(aviso);
  });
  it('não mostra em consulta', () => {
    cenario.store.remoteSnapshot.set(PROCESSO_DTO_MINIMO as never);
    expect(texto()).not.toContain(aviso);
  });
  it.each(['carregando', 'falhou'] as const)('não mostra com catálogo %s', (situacao) => {
    catalogo.situacao.set(situacao);
    expect(texto()).not.toContain(aviso);
  });
});

describe('leitura do catálogo na Revisão', () => {
  it('mantém a região vazia e insere nela o aviso ao receber o catálogo', async () => {
    const resposta = new Subject<ReturnType<typeof apiOk<readonly RegraCatalogoDto[]>>>();
    const listar = vi.fn(() => resposta.asObservable());
    const cenario = await montarOCenario([{ provide: RegrasCatalogoApi, useValue: { listar } }]);
    gravarSemARegra(cenario);
    entrarNaRevisao(cenario);
    const regiao = (cenario.fixture.nativeElement as HTMLElement).querySelector(
      'p[role="status"]:not([class])',
    );
    expect(regiao).not.toBeNull();
    expect(regiao?.textContent?.trim()).toBe('');
    expect(listar).toHaveBeenCalledTimes(3);
    resposta.next(apiOk([regra], 200, new HttpHeaders()));
    resposta.complete();
    cenario.fixture.detectChanges();
    expect(regiao?.textContent).toContain(aviso);
  });

  it('relê ao voltar à Revisão', async () => {
    const listar = vi.fn(() => throwError(() => new Error('falha')));
    const cenario = await montarOCenario([{ provide: RegrasCatalogoApi, useValue: { listar } }]);
    gravarSemARegra(cenario);
    entrarNaRevisao(cenario);
    expect(listar).toHaveBeenCalledTimes(3);
    cenario.store.passoAtual.set(0);
    cenario.fixture.detectChanges();
    cenario.store.passoAtual.set(cenario.store.totalDePassos - 1);
    cenario.fixture.detectChanges();
    expect(listar).toHaveBeenCalledTimes(6);
    expect((cenario.fixture.nativeElement as HTMLElement).textContent).not.toContain(aviso);
  });

  it('não lê o catálogo em consulta', async () => {
    const listar = vi.fn(() => throwError(() => new Error('falha')));
    const cenario = await montarOCenario([{ provide: RegrasCatalogoApi, useValue: { listar } }]);
    cenario.store.remoteSnapshot.set(PROCESSO_DTO_MINIMO as never);
    entrarNaRevisao(cenario);
    expect(listar).not.toHaveBeenCalled();
  });
});

function entrarNaRevisao(cenario: CenarioDaRevisao): void {
  cenario.store.processoSeletivoId.set(PROCESSO_ID);
  cenario.store.passoAtual.set(cenario.store.totalDePassos - 1);
  cenario.fixture.detectChanges();
}

describe('aviso do momento depois de gravar o passo Vagas', () => {
  const comDistribuicao = { ...processoEmRascunho, distribuicaoVagas: [{ modalidades: [] }] };
  let cenario: CenarioDaRevisao;

  beforeEach(async () => {
    cenario = await montarOCenario();
    const catalogo = cenario.fixture.debugElement.injector.get(CatalogoDasRegrasDoPreenchimento);
    gravarSemARegra(cenario);
    catalogo.regras.set([regra]);
    catalogo.situacao.set('pronta');
  });

  function texto(): string {
    cenario.fixture.detectChanges();
    return (cenario.fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('tira o aviso quando a gravação traz a regra, sem trocar a cópia do processo', () => {
    expect(texto()).toContain(aviso);
    cenario.store.registrarVagasGravadas({
      ...comDistribuicao,
      preenchimentoDasVagas: { regraDoMomentoDoRemanejamento: { codigo: 'momento', versao: '1' } },
    } as never);
    expect(texto()).not.toContain(aviso);
    expect(cenario.store.remoteSnapshot()).toBe(processoEmRascunho);
  });

  it('põe o aviso quando o preenchimento é gravado sem a regra', () => {
    cenario.store.registrarVagasGravadas({
      ...comDistribuicao,
      preenchimentoDasVagas: null,
    } as never);
    expect(texto()).not.toContain(aviso);
    cenario.store.registrarVagasGravadas({
      ...comDistribuicao,
      preenchimentoDasVagas: {},
    } as never);
    expect(texto()).toContain(aviso);
  });
});
