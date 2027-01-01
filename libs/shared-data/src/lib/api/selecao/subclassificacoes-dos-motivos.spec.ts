import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { apiOk } from '@uniplus/shared-core/http';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { FUNDAMENTOS_DE_ISENCAO } from './fundamentos-de-isencao';
import { MotivosDeDecisaoApi } from './motivos-de-decisao.api';
import { ProcessosSeletivosApi } from './processos-seletivos.api';
import { FundamentoIsencaoCodigo, TipoMotivoDeDecisaoCodigo } from './schema';
import {
  fornecerSubclassificacoesDosMotivos,
  SUBCLASSIFICACOES_DOS_MOTIVOS,
  type SubclassificacoesDosMotivos,
} from './subclassificacoes-dos-motivos';

const ISENCAO = TipoMotivoDeDecisaoCodigo.ISENCAO_DA_TAXA;
const ANALISE = TipoMotivoDeDecisaoCodigo.ANALISE_DOCUMENTAL;
const FUNDAMENTO = FundamentoIsencaoCodigo.CARENCIA_SOCIOECONOMICA;
const FALTA_DE_ENVIO = {
  codigo: 'SEM_ENVIO',
  rotulo: 'Falta de envio dos documentos',
};

const resposta = <T>(dados: T) => of(apiOk(dados, 200, new HttpHeaders()));

describe('subclassificações dos motivos de decisão', () => {
  const listarFundamentosIsencao = vi.fn(() =>
    resposta([{ codigo: FUNDAMENTO, nome: 'Baixa renda', descricao: 'Renda familiar baixa.' }]),
  );
  const listarDaAnalise = vi.fn(() => resposta([FALTA_DE_ENVIO]));
  let subclassificacoes: SubclassificacoesDosMotivos;

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        fornecerSubclassificacoesDosMotivos(),
        { provide: ProcessosSeletivosApi, useValue: { listarFundamentosIsencao } },
        {
          provide: MotivosDeDecisaoApi,
          useValue: { listarSubclassificacoesDaAnaliseDocumental: listarDaAnalise },
        },
      ],
    });
    subclassificacoes = TestBed.inject(SUBCLASSIFICACOES_DOS_MOTIVOS);
    subclassificacoes.carregar();
    TestBed.tick();
  });

  it('dá à isenção os fundamentos, com o nome deles como rótulo', () => {
    expect(subclassificacoes.doTipo(ISENCAO)).toBe(TestBed.inject(FUNDAMENTOS_DE_ISENCAO));
    expect(subclassificacoes.doTipo(ISENCAO)?.itens()).toMatchObject([
      { codigo: FUNDAMENTO, rotulo: 'Baixa renda' },
    ]);
    expect(subclassificacoes.rotulo(ISENCAO, FUNDAMENTO)).toBe('Baixa renda');
  });

  it('dá à análise documental o vocabulário da API', () => {
    expect(subclassificacoes.doTipo(ANALISE)?.itens()).toEqual([FALTA_DE_ENVIO]);
    expect(subclassificacoes.rotulo(ANALISE, 'SEM_ENVIO')).toBe(FALTA_DE_ENVIO.rotulo);
  });

  it('o tipo sem subclassificação não tem vocabulário, e o código desconhecido volta como veio', () => {
    expect(subclassificacoes.doTipo(TipoMotivoDeDecisaoCodigo.CLASSIFICACAO)).toBeNull();
    expect(subclassificacoes.rotulo(TipoMotivoDeDecisaoCodigo.CLASSIFICACAO, 'X')).toBe('X');
    expect(subclassificacoes.rotulo(ANALISE, 'OUTRA')).toBe('OUTRA');
  });

  it('expõe os vocabulários dos dois tipos, para quem precisa do estado de cada um', () => {
    expect(subclassificacoes.vocabularios).toEqual([
      subclassificacoes.doTipo(ISENCAO),
      subclassificacoes.doTipo(ANALISE),
    ]);
  });

  it('carregar não repete a leitura que deu certo, e recarregar repete as duas', () => {
    subclassificacoes.carregar();
    expect(listarDaAnalise).toHaveBeenCalledTimes(1);

    subclassificacoes.recarregar();
    TestBed.tick();

    expect(listarDaAnalise).toHaveBeenCalledTimes(2);
    expect(listarFundamentosIsencao).toHaveBeenCalledTimes(2);
  });
});

describe('subclassificações dos motivos com as listas vazias', () => {
  it('carregar não repete as duas leituras vazias que deram certo', () => {
    const listarFundamentos = vi.fn(() => resposta([]));
    const listarAnalise = vi.fn(() => resposta([]));
    TestBed.configureTestingModule({
      providers: [
        fornecerSubclassificacoesDosMotivos(),
        {
          provide: ProcessosSeletivosApi,
          useValue: { listarFundamentosIsencao: listarFundamentos },
        },
        {
          provide: MotivosDeDecisaoApi,
          useValue: { listarSubclassificacoesDaAnaliseDocumental: listarAnalise },
        },
      ],
    });
    const vazias = TestBed.inject(SUBCLASSIFICACOES_DOS_MOTIVOS);

    vazias.carregar();
    vazias.carregar();
    TestBed.tick();

    expect(listarFundamentos).toHaveBeenCalledTimes(1);
    expect(listarAnalise).toHaveBeenCalledTimes(1);
  });
});
