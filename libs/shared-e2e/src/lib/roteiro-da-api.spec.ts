import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EXECUCAO_COM_AJUSTES, rodarRoteiroComAjustes } from './roteiro-da-api';

interface Fase {
  tipoFaseId: string;
  inicio: string;
  fim: string;
}

const fases: Fase[] = [
  { tipoFaseId: 'inscricao', inicio: 'original', fim: 'original' },
  { tipoFaseId: 'classificacao', inicio: 'original', fim: 'original' },
  { tipoFaseId: 'outra', inicio: 'original', fim: 'original' },
];
let diretorio: string;

function executar(ajustes: object, id = 'classificacao') {
  return spawnSync('bash', ['-c', EXECUCAO_COM_AJUSTES, 'bash', join(diretorio, 'roteiro.sh')], {
    encoding: 'utf8',
    env: {
      ...process.env,
      AJUSTES_DO_ROTEIRO: JSON.stringify(ajustes),
      FASE_CLASSIFICACAO_ID: id,
      SAIDA: join(diretorio, 'saida'),
    },
  });
}

function fasesEnviadas(): Fase[] {
  return JSON.parse(readFileSync(join(diretorio, 'saida'), 'utf8')) as Fase[];
}

describe('ajustes do roteiro da API', () => {
  beforeEach(() => {
    diretorio = mkdtempSync(join(tmpdir(), 'roteiro-api-'));
    writeFileSync(
      join(diretorio, 'roteiro.sh'),
      `api_get() { :; }
api() { printf '%s' "$3" > "$SAIDA"; }
main() { api PUT /cronograma-fases '${JSON.stringify(fases)}'; echo PROCESSO_ID=12345678-1234-1234-1234-123456789abc; }
`,
    );
  });
  afterEach(() => rmSync(diretorio, { recursive: true, force: true }));

  it('ajusta a inscrição e a fase de classificação', () => {
    const antes = Date.now();
    const resultado = executar({
      fimDaInscricaoEmMinutos: 5,
      faseDeClassificacaoAbertaPorHoras: 2,
    });
    const depois = Date.now();
    expect(resultado.status).toBe(0);
    const enviadas = fasesEnviadas();
    expect(enviadas[0].fim).toMatch(/-03:00$/);
    expect(enviadas[1].inicio).toMatch(/-03:00$/);
    expect(enviadas[1].fim).toMatch(/-03:00$/);
    const fim = Date.parse(enviadas[0].fim);
    expect(fim).toBeGreaterThanOrEqual(antes + 300_000 - 1000);
    expect(fim).toBeLessThanOrEqual(depois + 300_000);
    expect(Date.parse(enviadas[1].inicio) - fim).toBe(1000);
    expect(Date.parse(enviadas[1].fim) - fim).toBe(7_200_000);
    expect(enviadas[2]).toEqual(fases[2]);
  });

  it('preserva a classificação quando o ajuste não foi pedido', () => {
    expect(executar({ fimDaInscricaoEmMinutos: 5 }).status).toBe(0);
    expect(fasesEnviadas()[1]).toEqual(fases[1]);
  });

  it('informa quando a fase de classificação não existe', () => {
    const resultado = executar(
      { fimDaInscricaoEmMinutos: 5, faseDeClassificacaoAbertaPorHoras: 2 },
      'inexistente',
    );
    expect(resultado.status).not.toBe(0);
    expect(resultado.stderr).toContain('Fase de classificação não encontrada');
  });

  it('informa quando o ID da classificação está vazio', () => {
    const resultado = executar(
      { fimDaInscricaoEmMinutos: 5, faseDeClassificacaoAbertaPorHoras: 2 },
      '',
    );
    expect(resultado.status).not.toBe(0);
    expect(resultado.stderr).toContain('ID da fase de classificação não informado');
  });

  it('exige o fim da inscrição para ajustar a classificação', () => {
    expect(() =>
      rodarRoteiroComAjustes('roteiro', { faseDeClassificacaoAbertaPorHoras: 2 }, {}, 1000),
    ).toThrow('O ajuste da classificação exige o fim da inscrição em minutos.');
  });
});
