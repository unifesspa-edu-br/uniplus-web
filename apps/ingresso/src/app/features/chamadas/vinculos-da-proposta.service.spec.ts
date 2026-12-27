import { HttpClient, HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { apiOk } from '@uniplus/shared-core/http';
import { INGRESSO_BASE_PATH, type VinculosDaPropostaDto } from '@uniplus/shared-data/ingresso';
import { Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { VinculosDaPropostaService } from './vinculos-da-proposta.service';

const fase = { processoSeletivoId: 'processo', faseId: 'fase' };
const resposta: VinculosDaPropostaDto = { resumoDaProposta: 'resumo', convocados: [] };
type Situacao = NonNullable<VinculosDaPropostaDto['convocados'][number]['vinculoAtivo']>;

describe('VinculosDaPropostaService', () => {
  let servico: VinculosDaPropostaService;
  let pedidos: Subject<ReturnType<typeof apiOk<VinculosDaPropostaDto>>>[];
  let get: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    pedidos = [];
    get = vi.fn(() => {
      const pedido = new Subject<ReturnType<typeof apiOk<VinculosDaPropostaDto>>>();
      pedidos.push(pedido);
      return pedido;
    });
    TestBed.configureTestingModule({
      providers: [
        VinculosDaPropostaService,
        { provide: HttpClient, useValue: { get } },
        { provide: INGRESSO_BASE_PATH, useValue: '' },
      ],
    });
    servico = TestBed.inject(VinculosDaPropostaService);
  });

  it('guarda a resposta ao voltar ao mesmo curso e resumo', () => {
    servico.ler(fase, 1, 'curso', 'resumo');
    pedidos[0].next(apiOk(resposta, 200, new HttpHeaders()));
    servico.ler(fase, 1, 'outro', 'resumo');
    servico.ler(fase, 1, 'curso', 'resumo');
    expect(get).toHaveBeenCalledTimes(2);
    expect(servico.obter('resumo', 'curso')?.estado).toBe('lida');
  });

  it('descarta respostas anteriores quando o resumo muda', () => {
    servico.ler(fase, 1, 'curso', 'resumo');
    servico.ler(fase, 1, 'curso', 'novo');
    pedidos[0].next(apiOk(resposta, 200, new HttpHeaders()));
    expect(servico.obter('novo', 'curso')?.estado).toBe('lendo');
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('só repete a leitura após uma tentativa expressa', () => {
    servico.ler(fase, 1, 'curso', 'resumo');
    pedidos[0].error(new Error('Falha'));
    servico.ler(fase, 1, 'curso', 'resumo');
    expect(get).toHaveBeenCalledTimes(1);
    servico.tentarNovamente(fase, 1, 'curso', 'resumo');
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('conserva os dados durante a nova leitura e após falha', () => {
    servico.ler(fase, 1, 'curso', 'resumo');
    pedidos[0].next(apiOk(resposta, 200, new HttpHeaders()));
    const consultadaEm = servico.obter('resumo', 'curso')?.consultadaEm;
    servico.tentarNovamente(fase, 1, 'curso', 'resumo');
    expect(servico.obter('resumo', 'curso')).toEqual({
      estado: 'lendo',
      dados: resposta,
      consultadaEm,
    });
    servico.tentarNovamente(fase, 1, 'curso', 'resumo');
    expect(get).toHaveBeenCalledTimes(2);
    pedidos[1].error(new Error('Falha'));
    expect(servico.obter('resumo', 'curso')).toEqual({
      estado: 'falhou',
      dados: resposta,
      consultadaEm,
    });
  });

  it('não consulta outros cursos quando não se aplica e volta a consultar com resumo novo', () => {
    servico.ler(fase, 1, 'anterior', 'resumo');
    pedidos[0].next(apiOk(resposta, 200, new HttpHeaders()));
    servico.ler(fase, 1, 'curso', 'resumo');
    pedidos[1].next(
      apiOk(
        {
          ...resposta,
          convocados: [
            {
              numeroInscricao: '001',
              vinculoAtivo: {
                codigo: 'NAO_SE_APLICA' as Situacao['codigo'],
                rotulo: 'Não se aplica',
              },
            },
          ],
        },
        200,
        new HttpHeaders(),
      ),
    );
    servico.ler(fase, 1, 'outro', 'resumo');
    servico.tentarNovamente(fase, 1, 'outro', 'resumo');
    expect(servico.obter('resumo', 'anterior')).toBeUndefined();
    expect(get).toHaveBeenCalledTimes(2);
    servico.ler(fase, 1, 'outro', 'novo');
    expect(get).toHaveBeenCalledTimes(3);
  });

  it('usa os parâmetros do pedido de vínculos', () => {
    servico.ler(fase, 2, 'curso', 'resumo');
    const opcoes = get.mock.calls[0][1];
    expect(opcoes.params.get('numero')).toBe('2');
    expect(opcoes.params.get('ofertaCursoId')).toBe('curso');
  });
});
