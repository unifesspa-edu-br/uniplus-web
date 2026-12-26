import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpHeaders } from '@angular/common/http';
import { apiFailure, apiOk } from '@uniplus/shared-core/http';
import {
  RegrasCatalogoApi,
  VocabulariosDaComprovacaoApi,
  type DocumentoDaConfiguracao,
} from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CatalogoDasConsequenciasDeIndeferimento } from '../../wizard/passos/cronograma/catalogos/catalogo-das-consequencias-de-indeferimento.service';
import { CatalogoDeDocumentos } from '../../wizard/passos/cronograma/catalogos/catalogo-de-documentos.service';
import { CatalogoDeAtos } from '../../wizard/passos/cronograma/catalogos/catalogo-de-atos.service';
import { fornecerVocabulariosDaRegra } from '../../wizard/shared/deliberacao/vocabularios-da-regra.testing';
import { CatalogoDasRegrasDoPreenchimento } from '../../wizard/shared/preenchimento-das-vagas/catalogo-das-regras-do-preenchimento.service';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { baseDaRetificacao } from '../retificacao.testing';
import { OpcoesDoResumo } from './opcoes-do-resumo.service';

const ANTIGA = { codigo: 'REGRA_ANTIGA', versao: 'v1' };
const responder = (dados: unknown) => of(apiOk(dados, 200, new HttpHeaders()));
const falhar = () =>
  of(apiFailure({ status: 503, title: 'Fora do ar' } as never, 503, new HttpHeaders()));

describe('OpcoesDoResumo', () => {
  const listar = vi.fn();
  const obterVersao = vi.fn();
  const erroDosAtos = signal<string | null>(null);

  beforeEach(() => {
    erroDosAtos.set(null);
    listar
      .mockReset()
      .mockImplementation(({ tipo }: { tipo: string }) =>
        responder([{ codigo: `EXEMPLO_${tipo}`, versao: 'v2', rotulo: `Nome de ${tipo}` }]),
      );
    obterVersao.mockReset().mockReturnValue(responder({ ...ANTIGA, rotulo: 'Ordem da lei' }));
  });

  function criar(ordemDeRemanejamento?: object): OpcoesDoResumo {
    TestBed.configureTestingModule({
      providers: [
        OpcoesDoResumo,
        RetificacaoEmEdicao,
        CatalogoDasConsequenciasDeIndeferimento,
        {
          provide: CatalogoDeAtos,
          useValue: {
            atos: signal([{ codigo: 'RENDA', nome: 'Ato' }]),
            carregando: signal(false),
            erro: erroDosAtos,
            carregar: vi.fn(),
          },
        },
        CatalogoDasRegrasDoPreenchimento,
        fornecerVocabulariosDaRegra(),
        {
          provide: CatalogoDeDocumentos,
          useValue: { categorias: signal([{ codigo: 'RENDA', nome: 'Renda' }]) },
        },
        {
          provide: VocabulariosDaComprovacaoApi,
          useValue: {
            listarConsequenciasDeIndeferimento: () =>
              responder([{ codigo: 'ELIMINA', rotulo: 'Eliminação do processo' }]),
          },
        },
        { provide: RegrasCatalogoApi, useValue: { listar, obterVersao } },
      ],
    });
    const base = baseDaRetificacao();
    const documento = { ...base.documento, ordemDeRemanejamento } as DocumentoDaConfiguracao;
    TestBed.inject(RetificacaoEmEdicao).abrir({ ...base, documento });
    const opcoes = TestBed.inject(OpcoesDoResumo);
    opcoes.carregar();
    return opcoes;
  }

  it('dá nome à regra do catálogo e à da forma antiga, com a versão', () => {
    const opcoes = criar({ regra: ANTIGA });

    expect(opcoes.nomeDaRegra(ANTIGA)).toBe('Ordem da lei, versão 1');
    expect(opcoes.nomeDaRegra({ codigo: 'EXEMPLO_REGRA_OCUPACAO_VAGAS', versao: 'v2' })).toBe(
      'Nome de REGRA_OCUPACAO_VAGAS, versão 2',
    );
    expect([opcoes.carregando(), opcoes.erro()]).toEqual([false, null]);
  });

  it('mostra o código e a versão quando o catálogo não traz o nome', () => {
    expect(criar().nomeDaRegra({ codigo: 'DESCONHECIDA', versao: 'v3' })).toBe(
      'DESCONHECIDA, versão 3',
    );
    expect(obterVersao).not.toHaveBeenCalled();
  });

  it('reúne as opções das bancas, as consequências e as categorias', () => {
    expect(criar().opcoes()).toEqual(
      expect.arrayContaining([
        { codigo: 'MAIORIA_SIMPLES', rotulo: 'Maioria simples' },
        expect.objectContaining({ codigo: 'ELIMINA', rotulo: 'Eliminação do processo' }),
        { codigo: 'categoria:RENDA', rotulo: 'Renda' },
        { codigo: 'ato:RENDA', rotulo: 'Ato' },
      ]),
    );
  });

  it('não trava o resumo quando a lista de tipos de ato falha', () => {
    erroDosAtos.set('Fora do ar');

    expect(criar().erro()).toBeNull();
  });

  it('avisa a falha e lê de novo só o que faltou', () => {
    listar.mockImplementationOnce(falhar);
    obterVersao.mockReturnValueOnce(falhar());
    const opcoes = criar({ regra: ANTIGA });
    expect(opcoes.erro()).not.toBeNull();

    opcoes.carregar();

    expect(opcoes.erro()).toBeNull();
    expect(opcoes.nomeDaRegra(ANTIGA)).toBe('Ordem da lei, versão 1');
    opcoes.carregar();
    expect(obterVersao).toHaveBeenCalledTimes(2);
  });
});
