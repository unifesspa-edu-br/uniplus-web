import * as fs from 'node:fs';
import * as path from 'node:path';
import type {
  FullConfig,
  FullResult,
  Reporter,
  TestCase,
  TestResult,
} from '@playwright/test/reporter';
import type { RegistroRelatorioCaso } from '../config/tipos';
import { higienizarTextoRelatorio } from './mascarar-pii';
import { normalizarAmbiente } from '../config/ambiente';
import { DIRETORIO_SAIDA } from '../config/caminhos';
import { ANOTACAO_RESUMO, type ResumoCenario } from './resumo-cenario';
import { ANOTACAO_MOTIVO_SEGURO } from './erro-mensagem-segura';

export const ANOTACAO_DESTINO_RECUSADO = 'regressao-destino-recusado';
const PASTA_RELATORIO = 'regressao-e2e-relatorio';

function lerMetadados(test: TestCase): ResumoCenario {
  const anotacao = test.annotations.find((item) => item.type === ANOTACAO_RESUMO);
  if (!anotacao?.description) {
    return {};
  }
  try {
    return JSON.parse(anotacao.description) as ResumoCenario;
  } catch {
    return {};
  }
}

function higienizarOpcional(valor: string | null | undefined): string | null {
  return valor ? higienizarTextoRelatorio(valor) : null;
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

const SITUACOES: Partial<Record<TestResult['status'], string>> = {
  passed: 'Caso aprovado.',
  skipped: 'Caso ignorado.',
  timedOut: 'Caso excedeu o tempo limite.',
  interrupted: 'Caso interrompido.',
};

export function extrairMensagem(test: TestCase, result: TestResult): string {
  if (test.annotations.some((item) => item.type === ANOTACAO_DESTINO_RECUSADO)) {
    return 'Destino não autorizado recusado.';
  }
  const situacao = SITUACOES[result.status];
  if (situacao) return situacao;
  const motivo = test.annotations.find((item) => item.type === ANOTACAO_MOTIVO_SEGURO);
  return motivo?.description ? higienizarTextoRelatorio(motivo.description) : 'Caso reprovado.';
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

function ambienteDoRelatorio(): string {
  return higienizarTextoRelatorio(normalizarAmbiente(process.env['REGRESSAO_AMBIENTE']));
}

export default class ReporterRegressao implements Reporter {
  private readonly registros: RegistroRelatorioCaso[] = [];
  private diretorioSaida = path.resolve(DIRETORIO_SAIDA, '..', PASTA_RELATORIO);

  onBegin(config: FullConfig): void {
    this.diretorioSaida = path.join(
      path.dirname(config.projects[0]?.outputDir ?? process.cwd()),
      PASTA_RELATORIO,
    );
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    const meta = lerMetadados(test);
    this.registros.push({
      id: higienizarTextoRelatorio(test.id),
      titulo: higienizarTextoRelatorio(test.title),
      ambiente: ambienteDoRelatorio(),
      resultado: traduzirResultado(result.status),
      mensagem: higienizarTextoRelatorio(extrairMensagem(test, result)),
      modalidadesGravadas: (meta.modalidadesGravadas ?? []).map(higienizarTextoRelatorio),
      fadaGravado: meta.fadaGravado ?? null,
      listaDeEsperaGravada: higienizarOpcional(meta.listaDeEsperaGravada),
      termosAceitos: (meta.termosAceitos ?? []).map(higienizarTextoRelatorio),
    });
  }

  onEnd(_result: FullResult): void {
    const ambiente = ambienteDoRelatorio();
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

export { ReporterRegressao };
