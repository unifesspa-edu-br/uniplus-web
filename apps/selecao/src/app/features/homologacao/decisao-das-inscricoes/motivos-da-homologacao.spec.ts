import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { apiFailure, apiOk } from '@uniplus/shared-core/http';
import {
  DecisoesDaHomologacaoApi,
  IdentificadoresDaApuracaoApi,
  MotivosDeDecisaoApi,
  SentidoDoMotivoCodigo,
  TipoMotivoDeDecisaoCodigo,
  type MotivoDeDecisaoDto,
} from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { MotivosDoParecer } from '../../parecer-da-banca/motivos-do-parecer';
import { ATO_DA_HOMOLOGACAO } from './ato-da-homologacao';

function motivo(
  id: string,
  descricao: string,
  sentido: MotivoDeDecisaoDto['sentido']['codigo'],
): MotivoDeDecisaoDto {
  return {
    id,
    descricao,
    sentido: { codigo: sentido, rotulo: sentido },
    codigo: id,
    tipo: {
      codigo: TipoMotivoDeDecisaoCodigo.HOMOLOGACAO_DAS_INSCRICOES,
      rotulo: 'Homologação das inscrições',
    },
    subclassificacao: null,
    ativo: true,
  };
}
describe('motivos da homologação', () => {
  it('reúne páginas, ordena e separa os sentidos', () => {
    const listar = vi
      .fn()
      .mockReturnValueOnce(
        of(
          apiOk(
            [motivo('1', 'Zebra', SentidoDoMotivoCodigo.FAVORAVEL)],
            200,
            new HttpHeaders({ Link: '<http://localhost/?cursor=abc>; rel="next"' }),
          ),
        ),
      )
      .mockReturnValueOnce(
        of(
          apiOk(
            [
              motivo('2', 'Ação', SentidoDoMotivoCodigo.FAVORAVEL),
              motivo('3', 'Recusa', SentidoDoMotivoCodigo.DESFAVORAVEL),
            ],
            200,
            new HttpHeaders(),
          ),
        ),
      );
    TestBed.configureTestingModule({
      providers: [
        ATO_DA_HOMOLOGACAO,
        MotivosDoParecer,
        { provide: MotivosDeDecisaoApi, useValue: { listar } },
        { provide: DecisoesDaHomologacaoApi, useValue: {} },
        { provide: IdentificadoresDaApuracaoApi, useValue: {} },
      ],
    });
    const catalogo = TestBed.inject(MotivosDoParecer);
    catalogo.carregar();
    expect(listar).toHaveBeenCalledTimes(2);
    expect(listar.mock.calls[0][0]).toMatchObject({ tipo: 'HOMOLOGACAO_DAS_INSCRICOES' });
    expect(catalogo.favoraveis().map((m) => m.id)).toEqual(['2', '1']);
    expect(catalogo.desfavoraveis().map((m) => m.id)).toEqual(['3']);
    expect(catalogo.carregando()).toBe(false);
  });
  it('informa falha de leitura', () => {
    const problem = {
      type: '',
      title: 'Não foi possível ler os motivos.',
      status: 422,
      code: 'falha',
      traceId: '',
    };
    TestBed.configureTestingModule({
      providers: [
        ATO_DA_HOMOLOGACAO,
        MotivosDoParecer,
        { provide: DecisoesDaHomologacaoApi, useValue: {} },
        { provide: IdentificadoresDaApuracaoApi, useValue: {} },
        {
          provide: MotivosDeDecisaoApi,
          useValue: { listar: () => of(apiFailure(problem, 422, new HttpHeaders())) },
        },
      ],
    });
    const catalogo = TestBed.inject(MotivosDoParecer);
    catalogo.carregar();
    expect(catalogo.erro()).toBe('Não foi possível ler os motivos.');
    expect(catalogo.carregando()).toBe(false);
  });
});
