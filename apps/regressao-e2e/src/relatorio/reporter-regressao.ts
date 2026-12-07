import * as fs from 'node:fs';
import * as path from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import type {
  FullConfig,
  FullResult,
  Reporter,
  TestCase,
  TestResult,
} from '@playwright/test/reporter';
import type { RegistroRelatorioCaso } from '../config/tipos';
import { higienizarTextoRelatorio } from './mascarar-pii';

const ANOTACAO_RESUMO = 'regressao-resumo';

interface MetadadosAnexo {
  readonly modalidadesGravadas?: readonly string[];
  readonly fadaGravado?: boolean | null;
  readonly listaDeEsperaGravada?: string | null;
  readonly termosAceitos?: readonly string[];
}

function lerMetadados(test: TestCase): MetadadosAnexo {
  const anotacao = test.annotations.find((item) => item.type === ANOTACAO_RESUMO);
  if (!anotacao?.description) {
    return {};
  }
  try {
    return JSON.parse(anotacao.description) as MetadadosAnexo;
  } catch {
    return {};
  }
}

function traduzirResultado(status: TestResult['status']): RegistroRelatorioCaso['resultado'] {
  if (status === 'passed') {
    return 'APROVADO';
  }
  if (status === 'skipped') {
    return 'IGNORADO';
  }
  return 'REPROVADO';
}

function extrairMensagem(result: TestResult): string {
  const bruto =
    result.error?.message ?? (result.status === 'passed' ? 'Caso aprovado.' : result.status);
  return higienizarTextoRelatorio(
    stripVTControlCharacters(bruto).split('\n')[0] ?? bruto,
  ).replaceAll('|', '\\|');
}

function formatarLinhaMarkdown(item: RegistroRelatorioCaso): string {
  const mods = item.modalidadesGravadas.length > 0 ? item.modalidadesGravadas.join(', ') : '-';
  const fada = item.fadaGravado === null ? '-' : item.fadaGravado ? 'Sim' : 'Não';
  const espera = item.listaDeEsperaGravada ?? '-';
  const termos = item.termosAceitos.length > 0 ? item.termosAceitos.join(', ') : '-';
  return `| ${item.titulo} | ${item.resultado} | ${mods} | ${fada} | ${espera} | ${termos} | ${item.mensagem} |`;
}

function montarMarkdown(ambiente: string, itens: readonly RegistroRelatorioCaso[]): string {
  const cabecalho = [
    `# Relatório da suíte de regressão (${ambiente})`,
    '',
    '| Caso | Resultado | Modalidades gravadas | FADA | Lista de espera | Termos aceitos | Mensagem |',
    '|---|---|---|---|---|---|---|',
  ];
  return `${[...cabecalho, ...itens.map(formatarLinhaMarkdown)].join('\n')}\n`;
}

export default class ReporterRegressao implements Reporter {
  private readonly registros: RegistroRelatorioCaso[] = [];
  private diretorioSaida = path.resolve(process.cwd(), 'tmp/playwright/regressao-e2e-relatorio');

  onBegin(config: FullConfig): void {
    this.diretorioSaida = path.join(
      path.dirname(config.projects[0]?.outputDir ?? process.cwd()),
      'regressao-e2e-relatorio',
    );
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    const meta = lerMetadados(test);
    const ambiente = process.env['REGRESSAO_AMBIENTE'] ?? 'local';
    this.registros.push({
      id: test.id,
      titulo: higienizarTextoRelatorio(test.title),
      ambiente,
      resultado: traduzirResultado(result.status),
      mensagem: extrairMensagem(result),
      modalidadesGravadas: meta.modalidadesGravadas ?? [],
      fadaGravado: meta.fadaGravado ?? null,
      listaDeEsperaGravada: meta.listaDeEsperaGravada ?? null,
      termosAceitos: meta.termosAceitos ?? [],
    });
  }

  onEnd(_result: FullResult): void {
    const ambiente = process.env['REGRESSAO_AMBIENTE'] ?? 'local';
    fs.mkdirSync(this.diretorioSaida, { recursive: true });
    fs.writeFileSync(
      path.join(this.diretorioSaida, 'relatorio.json'),
      `${JSON.stringify({ ambiente, casos: this.registros }, null, 2)}\n`,
      'utf-8',
    );
    fs.writeFileSync(
      path.join(this.diretorioSaida, 'relatorio.md'),
      montarMarkdown(ambiente, this.registros),
      'utf-8',
    );
  }
}
