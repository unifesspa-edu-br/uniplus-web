import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TipoRegraCodigo, type RegraCatalogoDto } from '@uniplus/shared-data/selecao';
import { AnuncioDaConclusao } from '@uniplus/shared-ui/components';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DistribuicaoDeVagas } from '../../../processo-seletivo.models';
import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { CatalogoDasRegrasDoPreenchimento } from '../../../shared/preenchimento-das-vagas/catalogo-das-regras-do-preenchimento.service';
import { CatalogosDeDistribuicao } from '../catalogos-de-distribuicao.service';
import { EstadoDoPassoDeVagas } from './estado-do-passo-de-vagas';
import { EscolhaDoPreenchimento } from './escolha-do-preenchimento.service';

function regra(
  tipo: TipoRegraCodigo,
  codigo: string,
  ordem: readonly string[] | null,
): RegraCatalogoDto {
  return {
    codigo,
    versao: '1',
    tipo: { codigo: tipo, rotulo: '' },
    declaracaoDaRegra: {},
    invariantes: {},
    baseLegal: '',
    hash: '',
    modalidadesAdmitidas: ordem,
    ramoDaDistribuicao: null,
    ordemDeOcupacao: ordem,
    quadroDeRemanejamento:
      ordem?.map((modalidadeCodigo) => ({ modalidadeCodigo, destinos: [] })) ?? null,
  };
}

describe('escolha do preenchimento', () => {
  const ofertas = signal<DistribuicaoDeVagas[]>([]);
  const alterado = signal(false);
  const distribuicao = signal<RegraCatalogoDto[]>([]);
  const regras = signal<RegraCatalogoDto[]>([]);
  const anunciar = vi.fn();
  let store: ProcessoSeletivoStore;
  let servico: EscolhaDoPreenchimento;

  beforeEach(() => {
    ofertas.set([]);
    alterado.set(false);
    anunciar.mockReset();
    distribuicao.set([regra(TipoRegraCodigo.REGRA_DISTRIBUICAO_VAGAS, 'dist', ['A'])]);
    regras.set([
      regra(TipoRegraCodigo.REGRA_OCUPACAO_VAGAS, 'ocup', ['A']),
      regra(TipoRegraCodigo.REGRA_QUADRO_REMANEJAMENTO, 'quadro', ['A']),
    ]);
    TestBed.configureTestingModule({
      providers: [
        ProcessoSeletivoStore,
        EscolhaDoPreenchimento,
        {
          provide: EstadoDoPassoDeVagas,
          useValue: { distribuicoes: ofertas, quadroAlterado: alterado },
        },
        {
          provide: CatalogosDeDistribuicao,
          useValue: { regrasDistribuicao: distribuicao, carregando: signal(false) },
        },
        {
          provide: CatalogoDasRegrasDoPreenchimento,
          useValue: { regras, situacao: signal('pronta') },
        },
        { provide: AnuncioDaConclusao, useValue: { anunciar } },
      ],
    });
    store = TestBed.inject(ProcessoSeletivoStore);
    servico = TestBed.inject(EscolhaDoPreenchimento);
  });

  function oferta(codigo = 'A'): DistribuicaoDeVagas {
    return {
      ofertaCursoId: '1',
      voBase: '',
      pr: '',
      regraDistribuicaoCodigo: 'dist',
      regraDistribuicaoVersao: '1',
      ramoDaDistribuicao: null,
      regraAjusteCodigo: null,
      regraAjusteVersao: null,
      referenciaReservaDemograficaId: null,
      ajusteDoQuadro: null,
      modalidades: [{ id: codigo, codigo, nome: codigo }],
      quadro: [],
    };
  }

  it('aplica as opções únicas sem anunciar na carga', () => {
    ofertas.set([oferta()]);
    TestBed.flushEffects();
    expect(servico.escolha().regraDeOcupacao?.codigo).toBe('ocup');
    expect(servico.bloco()).not.toBeNull();
    expect(anunciar).not.toHaveBeenCalled();
  });
  it('refaz e anuncia quando a distribuição muda na sessão', () => {
    ofertas.set([oferta()]);
    TestBed.flushEffects();
    alterado.set(true);
    ofertas.set([oferta('B')]);
    TestBed.flushEffects();
    expect(store.draft().vagas.preenchimento?.regraDeOcupacao).toBeNull();
    expect(anunciar).toHaveBeenCalledWith(servico.aviso());
  });
  it('não envia bloco sem ofertas', () => {
    TestBed.flushEffects();
    expect(servico.bloco()).toBeNull();
  });
  it('não envia bloco quando uma oferta é aberta', () => {
    distribuicao.set([regra(TipoRegraCodigo.REGRA_DISTRIBUICAO_VAGAS, 'dist', null)]);
    ofertas.set([oferta()]);
    TestBed.flushEffects();
    expect(servico.bloco()).toBeNull();
  });
  it('deixa o momento vazio quando não há opções', () => {
    ofertas.set([oferta()]);
    TestBed.flushEffects();
    expect(servico.escolha().regraDoMomento).toBeNull();
  });

  it('guarda a regra escolhida entre várias opções', () => {
    regras.set([...regras(), regra(TipoRegraCodigo.REGRA_OCUPACAO_VAGAS, 'outra', ['A'])]);
    ofertas.set([oferta()]);
    TestBed.flushEffects();
    servico.escolher('ocupacao', { codigo: 'outra', versao: '1' });
    expect(servico.escolha().regraDeOcupacao?.codigo).toBe('outra');
  });

  it('altera a ordem aberta por posição e por direção', () => {
    distribuicao.set([regra(TipoRegraCodigo.REGRA_DISTRIBUICAO_VAGAS, 'dist', null)]);
    regras.set([regra(TipoRegraCodigo.REGRA_OCUPACAO_VAGAS, 'aberta', null)]);
    ofertas.set([oferta('A'), oferta('B')]);
    TestBed.flushEffects();
    servico.mudarOrdem('B', 'subir');
    expect(servico.escolha().ordemDeOcupacao).toEqual(['B', 'A']);
    servico.mudarOrdem('B', 2);
    expect(servico.escolha().ordemDeOcupacao).toEqual(['A', 'B']);
  });
});
