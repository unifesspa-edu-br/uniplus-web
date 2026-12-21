import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CertamePublicadoDto } from '@uniplus/shared-data/selecao';
import { faseAbertaComFolga, fimDaInscricao, periodoDaClassificacao } from './fim-da-inscricao';

const inicio = Date.parse('2027-01-01T10:00:00Z');
const fim = Date.parse('2027-01-01T11:00:00Z');
const periodo = { inicio, fim };

describe('faseAbertaComFolga', () => {
  it.each([
    ['antes do início', inicio - 1, false],
    ['no início', inicio, true],
    ['dentro do período', inicio + 1, true],
    ['com folga exata', fim - 30 * 60_000, true],
    ['um instante após a folga exata', fim - 30 * 60_000 + 1, false],
    ['depois do fim', fim + 1, false],
  ])('%s', (_descricao, agora, esperado) => {
    expect(faseAbertaComFolga(periodo, agora, 30)).toBe(esperado);
  });
});

function certameComFases(
  fases: { codigo: string; inicio: string | null; fim: string | null }[],
): CertamePublicadoDto {
  return { cronogramaFases: fases } as unknown as CertamePublicadoDto;
}

describe('periodoDaClassificacao', () => {
  it('lê a fase de classificação entre outras fases', () => {
    const certame = certameComFases([
      { codigo: 'INSCRICAO', inicio: null, fim: null },
      { codigo: 'CLASSIFICACAO', inicio: '2027-01-01T10:00:00Z', fim: '2027-01-01T11:00:00Z' },
    ]);
    expect(periodoDaClassificacao(certame)).toEqual(periodo);
  });

  it('retorna undefined para fase ausente', () => {
    expect(periodoDaClassificacao(certameComFases([]))).toBeUndefined();
  });

  it.each([
    [null, '2027-01-01T11:00:00Z'],
    ['2027-01-01T10:00:00Z', null],
    ['inválida', '2027-01-01T11:00:00Z'],
    ['2027-01-01T10:00:00Z', 'inválida'],
  ])('retorna undefined para datas ausentes ou inválidas', (inicioDaFase, fimDaFase) => {
    const certame = certameComFases([
      { codigo: 'CLASSIFICACAO', inicio: inicioDaFase, fim: fimDaFase },
    ]);
    expect(periodoDaClassificacao(certame)).toBeUndefined();
  });
});

describe('fimDaInscricao', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('lê o fim da resposta pública', async () => {
    const fetchSimulado = vi.fn().mockResolvedValue({
      status: 200,
      json: async () => ({ periodo: { fim: '2027-01-01T11:00:00Z' } }),
    });
    vi.stubGlobal('fetch', fetchSimulado);
    expect(await fimDaInscricao('processo')).toBe(fim);
    expect(fetchSimulado).toHaveBeenCalledWith(
      expect.stringContaining('/api/selecao/certames/processo'),
      {
        headers: { Accept: 'application/vnd.uniplus.certame.v1+json' },
      },
    );
  });

  it('preserva a mensagem original quando o fim falta', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ status: 404, json: async () => ({}) }));
    await expect(fimDaInscricao('processo')).rejects.toThrow(
      'O certame processo não publica o fim do período de inscrição (404).',
    );
  });
});
