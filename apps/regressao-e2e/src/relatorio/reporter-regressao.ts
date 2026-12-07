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

const ANOTACAO_RESUMO = 'regressao-resumo';

interface MetadadosAnexo {
  readonly envio?: string;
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

export function extrairMensagem(result: TestResult, envio?: string): string {
  const situacao = SITUACOES[result.status];
  if (situacao) return situacao;
  const mensagem = result.error?.message ?? '';
  const segura = mensagem.match(/^ErroMensagemSegura: ([^\n]*)/);
  if (segura) return higienizarTextoRelatorio(segura[1]);
  const conferencia = mensagem.match(
    /Conferência falhou: (recibo|comprovante|modalidades|FADA|lista de espera|termos|status HTTP|recusa)\./,
  )?.[0];
  if (conferencia) return [conferencia, envio].filter(Boolean).join(' ');
  const status = mensagem.match(/\bHTTP (\d{3})\b/)?.[1];
  return status ? `Falha: HTTP ${status}.` : 'Caso reprovado.';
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
    this.registros.push({
      id: higienizarTextoRelatorio(test.id),
      titulo: higienizarTextoRelatorio(test.title),
      ambiente: higienizarTextoRelatorio(process.env['REGRESSAO_AMBIENTE'] ?? 'local'),
      resultado: traduzirResultado(result.status),
      mensagem: higienizarTextoRelatorio(extrairMensagem(result, meta.envio)),
      modalidadesGravadas: (meta.modalidadesGravadas ?? []).map(higienizarTextoRelatorio),
      fadaGravado: meta.fadaGravado ?? null,
      listaDeEsperaGravada: higienizarOpcional(meta.listaDeEsperaGravada),
      termosAceitos: (meta.termosAceitos ?? []).map(higienizarTextoRelatorio),
    });
  }

  onEnd(_result: FullResult): void {
    const ambiente = higienizarTextoRelatorio(process.env['REGRESSAO_AMBIENTE'] ?? 'local');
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
