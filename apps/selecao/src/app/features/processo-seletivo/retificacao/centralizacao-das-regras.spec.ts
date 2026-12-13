import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

function fonte(arquivo: string): string {
  return readFileSync(new URL(arquivo, import.meta.url), 'utf8');
}

it('calcula uma vez a aplicação do período', () => {
  const texto = fonte('./fases-da-inscricao.ts');
  expect(texto.match(/!indicadores\.includes\(true\)/g)).toHaveLength(1);
});

it('usa uma interpretação compartilhada do andamento', () => {
  const texto = fonte('./leitura-da-versao-vigente.service.ts');
  expect(texto.match(/=== 'CONCLUIDA'/g)).toHaveLength(1);
  expect(texto).not.toContain("!== 'CONCLUIDA'");
});

it('usa a extração compartilhada ao reaplicar bancas', () => {
  const texto = fonte('./configuracao-preparada/reaplicacao-de-bancas-e-recursos.ts');
  expect(texto).toContain('bancasDoDocumento(documento)');
});

it('usa a identidade compartilhada nos nomes de fase e etapa', () => {
  const diferencas = fonte('./bancas/diferencas-das-bancas.ts');
  const recuperacao = fonte('./configuracao-preparada/recuperacao-de-inclusao.ts');
  expect(diferencas).toContain("identidadeDaParte('fase', fase");
  expect(diferencas).toContain("identidadeDaParte('etapa', etapa");
  expect(recuperacao).not.toContain('function nomeDaParte(');
});
