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

  it('limpa as recusas da ordem ao trocar a regra de ocupação e preserva a do momento', () => {
    regras.set([...regras(), regra(TipoRegraCodigo.REGRA_OCUPACAO_VAGAS, 'outra', ['A'])]);
    ofertas.set([oferta()]);
    TestBed.flushEffects();
    servico.escolher('ocupacao', { codigo: 'ocup', versao: '1' });
    servico.receberRecusas([
      { field: 'ordemDeOcupacao', code: 'a', message: 'A' },
      { field: 'ordemDeOcupacao[1]', code: 'b', message: 'B' },
      { field: 'regraDoMomentoDoRemanejamento', code: 'c', message: 'C' },
    ]);
    servico.escolher('ocupacao', { codigo: 'outra', versao: '1' });
    expect(servico.recusasDe('ordem')).toEqual([]);
    expect(servico.recusasDaLinha('ordem', 1)).toEqual([]);
    expect(servico.recusasDe('momento')).toHaveLength(1);
  });

  it('mantém a escolha e o bloco quando a edição está bloqueada', () => {
    regras.set([...regras(), regra(TipoRegraCodigo.REGRA_OCUPACAO_VAGAS, 'outra', ['A'])]);
    ofertas.set([oferta()]);
    TestBed.flushEffects();
    servico.escolher('ocupacao', { codigo: 'ocup', versao: '1' });
    const escolha = servico.escolha();
    const bloco = servico.bloco();
    vi.spyOn(store, 'aceitaEdicao').mockReturnValue(false);
    servico.escolher('ocupacao', { codigo: 'outra', versao: '1' });
    expect(servico.escolha()).toEqual(escolha);
    expect(servico.bloco()).toEqual(bloco);
  });

  it('adia a reconciliação do catálogo e preserva recusas até permitir edição', () => {
    const aceita = signal(true);
    vi.spyOn(store, 'aceitaEdicao').mockImplementation(aceita);
    regras.set([regra(TipoRegraCodigo.REGRA_OCUPACAO_VAGAS, 'ocup', ['A'])]);
    ofertas.set([oferta()]);
    TestBed.flushEffects();
    const escolha = servico.escolha();
    expect(escolha.regraDoQuadro).toBeNull();
    const bloco = servico.bloco();
    servico.receberRecusas([{ field: 'regraDeOcupacao', code: 'a', message: 'A' }]);
    aceita.set(false);
    regras.set([...regras(), regra(TipoRegraCodigo.REGRA_QUADRO_REMANEJAMENTO, 'quadro', ['A'])]);
    TestBed.flushEffects();
    expect(servico.escolha()).toEqual(escolha);
    expect(servico.bloco()).toEqual(bloco);
    expect(servico.recusasDe('ocupacao')).toHaveLength(1);
    aceita.set(true);
    TestBed.flushEffects();
    expect(servico.escolha().regraDoQuadro?.codigo).toBe('quadro');
    expect(servico.recusas().size).toBe(0);
  });

  it('guarda todas as causas nos grupos e nas linhas indicadas', () => {
    const campos = [
      'regraDeOcupacao.codigo',
      'ordemDeOcupacao',
      'ordemDeOcupacao[1]',
      'regraDoQuadroDeRemanejamento.codigo',
      'quadroDeRemanejamento',
      'quadroDeRemanejamento[2].destinos',
      'regraDoMomentoDoRemanejamento',
      'preenchimentoDasVagas',
    ];
    servico.receberRecusas(
      campos.map((field, indice) => ({ field, code: String(indice), message: field })),
    );
    for (const grupo of [
      'ocupacao',
      'ordem',
      'quadro',
      'regra-do-quadro',
      'momento',
      'geral',
    ] as const) {
      expect(servico.recusasDe(grupo)).toHaveLength(1);
    }
    expect(servico.recusasDaLinha('ordem', 1)[0]).toEqual({
      texto: campos[2],
      codigo: '2',
      referencia: campos[2],
    });
    expect(servico.recusasDaLinha('quadro', 2)).toHaveLength(1);
    expect(servico.recusasDaLinha('quadro', 0)).toEqual([]);
  });

  it.each(['ocupacao', 'quadro', 'momento'] as const)(
    'limpa somente a recusa da escolha de %s',
    (grupo) => {
      servico.receberRecusas([
        { field: 'regraDeOcupacao', code: 'a', message: 'A' },
        { field: 'regraDoQuadroDeRemanejamento', code: 'b', message: 'B' },
        { field: 'regraDoMomentoDoRemanejamento', code: 'c', message: 'C' },
      ]);
      servico.escolher(grupo, null);
      expect(servico.recusasDe(grupo === 'quadro' ? 'regra-do-quadro' : grupo)).toEqual([]);
      expect(
        ['ocupacao', 'quadro', 'momento']
          .filter((outro) => outro !== grupo)
          .every(
            (outro) =>
              servico.recusasDe(outro === 'quadro' ? 'regra-do-quadro' : (outro as typeof grupo))
                .length === 1,
          ),
      ).toBe(true);
    },
  );

  it('limpa todas as recusas quando solicitado', () => {
    servico.receberRecusas([
      { field: 'ordemDeOcupacao[0]', code: 'a', message: 'A' },
      { field: 'regraDeOcupacao', code: 'b', message: 'B' },
    ]);
    servico.limparRecusas();
    expect(servico.recusas().size).toBe(0);
  });

  it('limpa todas as recusas quando a distribuição refaz as escolhas', () => {
    ofertas.set([oferta()]);
    TestBed.flushEffects();
    servico.receberRecusas([{ field: 'regraDeOcupacao', code: 'a', message: 'A' }]);
    ofertas.set([oferta('B')]);
    TestBed.flushEffects();
    expect(servico.recusas().size).toBe(0);
  });
});
