import * as fs from 'node:fs';
import * as path from 'node:path';
import type { ArquivoCenariosRegressao, CenarioRegressao, EditalAlvo } from '../config/tipos';

const CAMINHO_PADRAO = path.resolve(__dirname, '../../dados/cenarios-inscricao.json');

export function carregarArquivoCenarios(
  caminho: string = CAMINHO_PADRAO,
): ArquivoCenariosRegressao {
  const bruto = fs.readFileSync(caminho, 'utf-8');
  const parsed = JSON.parse(bruto) as ArquivoCenariosRegressao;
  if (!Array.isArray(parsed.cenarios) || parsed.cenarios.length === 0) {
    throw new Error(`Arquivo de cenários vazio ou inválido em ${caminho}.`);
  }
  return parsed;
}

export function filtrarCenariosPorCategoria(
  cenarios: readonly CenarioRegressao[],
  categorias: readonly CenarioRegressao['categoria'][],
): readonly CenarioRegressao[] {
  return cenarios.filter((item) => categorias.includes(item.categoria));
}

export function filtrarCenariosPorEdital(
  cenarios: readonly CenarioRegressao[],
  edital: EditalAlvo,
): readonly CenarioRegressao[] {
  return cenarios.filter((item) => item.edital === edital);
}
