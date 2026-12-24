import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { basename, join, matchesGlob } from 'node:path';
import { workspaceRoot } from '@nx/devkit';
import { describe, expect, it } from 'vitest';
import { importacao } from './analise-do-lint.testing';

const APOIO = 'libs/shared-testing/src/index.testing.ts';
const PROIBIDA = '@uniplus/shared-core/http/testing';
const REGRA = 'fronteira-das-bibliotecas/ponto-de-entrada-publico';
const CINCO_PARAMETROS = 'export const juntar = (a, b, c, d, e) => [a, b, c, d, e];';

function ler(arquivo: string): string {
  return readFileSync(join(workspaceRoot, arquivo), 'utf8');
}

// Como o `lint-staged`: padrão sem barra vale para o nome do arquivo, em qualquer pasta.
function comandoDoCommit(arquivo: string): string[] {
  const tarefas: Record<string, string | string[]> = JSON.parse(ler('package.json'))['lint-staged'];
  const comandos = Object.entries(tarefas)
    .filter(([padrao]) => matchesGlob(basename(arquivo), padrao))
    .flatMap(([, tarefa]) => tarefa);
  return comandos.find((comando) => comando.startsWith('eslint ')).split(' ');
}

// O ESLint recusa `--fix` em código vindo da entrada padrão; `--fix-dry-run` corrige sem gravar.
function verificarNoCommit(arquivo: string, codigo: string) {
  const [programa, ...opcoes] = comandoDoCommit(arquivo).map((parte) =>
    parte === '--fix' ? '--fix-dry-run' : parte,
  );
  const execucao = spawnSync(
    join(workspaceRoot, 'node_modules/.bin', programa),
    [...opcoes, '--format=json', '--stdin', '--stdin-filename', join(workspaceRoot, arquivo)],
    { cwd: workspaceRoot, input: codigo, encoding: 'utf8' },
  );
  const [{ messages }] = JSON.parse(execucao.stdout);
  const erros = messages.filter((mensagem) => mensagem.severity === 2);
  return { saida: execucao.status, erros: erros.map((erro) => erro.ruleId), mensagens: messages };
}

describe('verificação de lint do commit', { timeout: 60_000 }, () => {
  it('aceita a importação que a configuração da biblioteca permite', () => {
    const resultado = verificarNoCommit(APOIO, ler(APOIO));
    expect(resultado).toEqual({ saida: 0, erros: [], mensagens: [] });
  });

  it.each([
    [
      'a importação de teste proibida ao aplicativo',
      'apps/portal/src/app/prova.spec.ts',
      importacao(PROIBIDA),
      REGRA,
    ],
    [
      'o que só a configuração do projeto proíbe',
      'apps/configuracao/src/app/features/prova/prova.ts',
      "import { HttpClient } from '@angular/common/http';\nexport const cliente = HttpClient;",
      'no-restricted-imports',
    ],
    [
      'o que a configuração raiz proíbe a um projeto com configuração própria',
      'apps/portal-e2e/src/prova.ts',
      CINCO_PARAMETROS,
      'max-params',
    ],
  ])('recusa %s', (_caso, arquivo, codigo, regra) => {
    const resultado = verificarNoCommit(arquivo, `${codigo}\n`);
    expect(resultado.saida).toBe(1);
    expect(resultado.erros).toContain(regra);
  });

  it('ignora o código de terceiros copiado para a biblioteca de componentes', () => {
    const resultado = verificarNoCommit('libs/shared-ui/src/assets/prova.js', 'var a = a;\n');
    expect(resultado).toMatchObject({ saida: 0, erros: [] });
  });
});
