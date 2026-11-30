import { HttpHeaders } from '@angular/common/http';
import { apiOk } from '@uniplus/shared-core/http';
import type { ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';
import { ReleituraDoSnapshot } from '../../shared/releitura-do-snapshot.service';
import { TestBed } from '@angular/core/testing';
import { ProblemI18nService } from '@uniplus/shared-core/http';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { CadastroInicial } from '../../shared/cadastro-inicial.service';
import { GravacaoDasEdicoes } from './gravacao-das-edicoes.service';
import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';

describe('GravacaoDasEdicoes', () => {
  const definir = vi.fn();
  const obterDetalhe = vi.fn();
  let store: ProcessoSeletivoStore;
  let gravacao: GravacaoDasEdicoes;

  beforeEach(() => {
    definir.mockReset();
    obterDetalhe.mockReset();
    TestBed.configureTestingModule({
      providers: [
        ProcessoSeletivoStore,
        GravacaoDasEdicoes,
        GravacaoDoProcesso,
        ReleituraDoSnapshot,
        { provide: CadastroInicial, useValue: { definirOpcoesDeclaradas: definir, obterDetalhe } },
        { provide: ProblemI18nService, useValue: { resolve: () => ({ title: 'Recusado' }) } },
      ],
    });
    store = TestBed.inject(ProcessoSeletivoStore);
    gravacao = TestBed.inject(GravacaoDasEdicoes);
    store.processoSeletivoId.set('processo');
    store.patchObjectSection('classificacao', {
      edicoesEnem: ['2024', '2025'],
      quantidadeMaximaDeEdicoesEnem: 2,
    });
  });

  it('exige classificação gravada baseada no ENEM', async () => {
    await gravacao.gravar();
    expect(definir).not.toHaveBeenCalled();
  });

  it('envia opções e máximo juntos sem mínima', async () => {
    store.classificacao.baseadaEmEnemGravada.set(true);
    definir.mockResolvedValue({ ok: true });
    await gravacao.gravar();
    expect(definir).toHaveBeenCalledWith('processo', 'EDICOES_DO_ENEM', {
      opcoes: [
        { codigo: '2024', rotulo: 'ENEM 2024' },
        { codigo: '2025', rotulo: 'ENEM 2025' },
      ],
      quantidadeMaximaDeEscolhas: 2,
    });
    expect(store.classificacao.quantidadeMaximaDeEdicoesGravada()).toBe(2);
    expect(gravacao.sucesso()).toBe(true);
  });

  it('fecha a repetição das edições com os valores enviados e limpa as recusas', async () => {
    store.classificacao.baseadaEmEnemGravada.set(true);
    store.travamentoDeOrquestracao.set(true);
    definir.mockResolvedValue({
      ok: false,
      inconclusiva: true,
      problem: { errors: [{ field: 'opcoes[0].codigo', message: 'Recusa' }] },
    });
    await gravacao.gravar();
    store.patchObjectSection('classificacao', { edicoesEnem: ['2026'] });
    TestBed.inject(GravacaoDoProcesso).confirmarRepeticao({
      recurso: 'classificacao',
      passo: 'Fórmula e precisão',
    });
    expect(gravacao.sucesso()).toBe(false);
    TestBed.inject(GravacaoDoProcesso).confirmarRepeticao({
      recurso: 'opcoesDeclaradas',
      passo: 'Fórmula e precisão',
    });
    expect(store.classificacao.edicoesGravadas()).toEqual(['2024', '2025']);
    expect(store.classificacao.quantidadeMaximaDeEdicoesGravada()).toBe(2);
    expect(gravacao.recusasDosAnos().size).toBe(0);
    expect(gravacao.sucesso()).toBe(true);
  });

  it('distribui todas as recusas e preserva o rascunho', async () => {
    store.classificacao.baseadaEmEnemGravada.set(true);
    definir.mockResolvedValue({
      ok: false,
      inconclusiva: false,
      problem: {
        errors: [
          { field: 'opcoes[0].codigo', message: 'Ano recusado' },
          { field: 'quantidadeMaximaDeEscolhas', message: 'Máximo recusado' },
          { message: 'Recusa geral' },
        ],
      },
    });
    await gravacao.gravar();
    expect(gravacao.recusasDosAnos().get(0)).toEqual(['Ano recusado']);
    expect(gravacao.recusasDoMaximo()).toEqual(['Máximo recusado']);
    expect(gravacao.recusasGerais()).toEqual(['Recusa geral']);
    expect(gravacao.sucesso()).toBe(false);
    expect(store.draft().classificacao.edicoesEnem).toEqual(['2024', '2025']);
  });

  it.each([
    [
      'uniplus.selecao.opcoes_do_dado.quantidade_maxima_invalida',
      'quantidadeMaximaDeEscolhas',
      'maximo',
    ],
    [
      'uniplus.selecao.opcoes_do_dado.quantidade_maxima_maior_que_opcoes',
      'quantidadeMaximaDeEscolhas',
      'maximo',
    ],
    ['uniplus.selecao.edicoes_do_enem.edicao_sem_leiaute', 'opcoes[1].codigo', 'ano'],
    ['uniplus.selecao.edicoes_do_enem.ano_da_edicao_invalido', 'opcoes[1].codigo', 'ano'],
    ['uniplus.selecao.opcoes_do_dado.codigo_invalido', 'opcoes[1].codigo', 'ano'],
    ['uniplus.selecao.opcoes_do_dado.codigo_repetido', 'opcoes[1].codigo', 'ano'],
    ['uniplus.selecao.opcoes_do_dado.rotulo_invalido', 'opcoes[1].rotulo', 'geral'],
    ['uniplus.selecao.opcoes_do_dado.origem_das_opcoes_incompativel', 'dadoCodigo', 'geral'],
    [
      'uniplus.selecao.opcoes_do_dado.limites_nao_permitidos',
      'quantidadeMinimaDeEscolhas',
      'geral',
    ],
    [
      'uniplus.selecao.opcoes_do_dado.quantidade_minima_invalida',
      'quantidadeMinimaDeEscolhas',
      'geral',
    ],
    [
      'uniplus.selecao.opcoes_do_dado.quantidade_minima_maior_que_maxima',
      'quantidadeMinimaDeEscolhas',
      'geral',
    ],
    [
      'uniplus.selecao.edicoes_do_enem.quantidade_minima_nao_configuravel',
      'quantidadeMinimaDeEscolhas',
      'geral',
    ],
    ['uniplus.selecao.opcoes_do_dado.opcao_ainda_referenciada', 'opcoes', 'geral'],
    ['uniplus.selecao.edicoes_do_enem.configuracao_nao_permitida', 'dadoCodigo', 'geral'],
    ['uniplus.selecao.processo_seletivo.mutacao_pos_publicacao_bloqueada', '', 'geral'],
    ['uniplus.selecao.processo_seletivo.mutacao_fora_de_estado_editavel', '', 'geral'],
  ])('encaminha %s', async (code, field, destino) => {
    store.classificacao.baseadaEmEnemGravada.set(true);
    definir.mockResolvedValue({
      ok: false,
      inconclusiva: false,
      problem: {
        errors: [{ code, field, message: 'Recusa' }],
      },
    });
    await gravacao.gravar();
    expect(gravacao.recusasDosAnos().get(1) ?? []).toEqual(destino === 'ano' ? ['Recusa'] : []);
    expect(gravacao.recusasDoMaximo()).toEqual(destino === 'maximo' ? ['Recusa'] : []);
    expect(gravacao.recusasGerais()).toEqual(destino === 'geral' ? ['Recusa'] : []);
  });

  it('descarta releitura iniciada antes da gravação aceita', async () => {
    let responder!: (valor: ReturnType<typeof apiOk<ProcessoSeletivoDto>>) => void;
    obterDetalhe.mockReturnValue(
      new Promise((resolve) => {
        responder = resolve;
      }),
    );
    store.classificacao.baseadaEmEnemGravada.set(true);
    store.travamentoDeOrquestracao.set(true);
    definir.mockResolvedValue({ ok: true });
    const leitura = TestBed.inject(ReleituraDoSnapshot).reler();
    await gravacao.gravar();
    responder(
      apiOk({ opcoesDosDados: [] } as unknown as ProcessoSeletivoDto, 200, new HttpHeaders()),
    );
    await expect(leitura).resolves.toBe('superada');
    expect(store.classificacao.edicoesGravadas()).toEqual(['2024', '2025']);
  });

  it('descarta releitura iniciada durante a gravação aceita', async () => {
    let concluir!: (valor: { ok: true }) => void;
    let responder!: (valor: ReturnType<typeof apiOk<ProcessoSeletivoDto>>) => void;
    definir.mockReturnValue(new Promise((resolve) => (concluir = resolve)));
    obterDetalhe.mockReturnValue(new Promise((resolve) => (responder = resolve)));
    store.classificacao.baseadaEmEnemGravada.set(true);
    store.travamentoDeOrquestracao.set(true);
    const envio = gravacao.gravar();
    const leitura = TestBed.inject(ReleituraDoSnapshot).reler();
    concluir({ ok: true });
    await envio;
    responder(
      apiOk({ opcoesDosDados: [] } as unknown as ProcessoSeletivoDto, 200, new HttpHeaders()),
    );
    await expect(leitura).resolves.toBe('superada');
    expect(store.classificacao.edicoesGravadas()).toEqual(['2024', '2025']);
  });

  it('descarta releitura anterior à resposta inconclusiva e aceita uma posterior', async () => {
    let concluir!: (valor: { ok: false; inconclusiva: true; problem: object }) => void;
    let responder!: (valor: ReturnType<typeof apiOk<ProcessoSeletivoDto>>) => void;
    definir.mockReturnValue(new Promise((resolve) => (concluir = resolve)));
    obterDetalhe.mockReturnValueOnce(new Promise((resolve) => (responder = resolve)));
    store.classificacao.baseadaEmEnemGravada.set(true);
    store.travamentoDeOrquestracao.set(true);
    const envio = gravacao.gravar();
    const releitura = TestBed.inject(ReleituraDoSnapshot);
    const leituraAnterior = releitura.reler();
    concluir({ ok: false, inconclusiva: true, problem: {} });
    await envio;
    responder(
      apiOk({ opcoesDosDados: [] } as unknown as ProcessoSeletivoDto, 200, new HttpHeaders()),
    );
    await expect(leituraAnterior).resolves.toBe('superada');
    expect(store.classificacao.edicoesGravadas()).toBeNull();

    obterDetalhe.mockResolvedValue(
      apiOk({ opcoesDosDados: [] } as unknown as ProcessoSeletivoDto, 200, new HttpHeaders()),
    );
    await expect(releitura.reler()).resolves.toBe('lida');
    expect(store.classificacao.edicoesGravadas()).toEqual([]);
  });

  it('impede dois envios simultâneos', async () => {
    store.classificacao.baseadaEmEnemGravada.set(true);
    let concluir: (valor: { ok: true }) => void = () => undefined;
    definir.mockReturnValue(
      new Promise((resolve) => {
        concluir = resolve;
      }),
    );
    const primeira = gravacao.gravar();
    await gravacao.gravar();
    expect(definir).toHaveBeenCalledTimes(1);
    concluir({ ok: true });
    await primeira;
  });
});
