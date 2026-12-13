import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

function codigo(arquivo: string): string {
  return readFileSync(new URL(arquivo, import.meta.url), 'utf8');
}

function ocorrencias(texto: string, trecho: string): number {
  return texto.split(trecho).length - 1;
}

describe('Definições compartilhadas da retificação', () => {
  it('define uma vez o código de ciclo não declarado', () => {
    const arquivos = ['recusa-de-ciclo-novo.ts', 'publicacao-da-retificacao.ts'];
    expect(
      ocorrencias(
        arquivos.map(codigo).join('\n'),
        'uniplus.selecao.retificacao.ciclo_novo_nao_declarado',
      ),
    ).toBe(1);
  });

  it('classifica a falha geográfica em um único lugar', () => {
    const arquivos = ['analise-da-retificacao.service.ts', 'retificacao-do-processo.page.html'];
    expect(ocorrencias(arquivos.map(codigo).join('\n'), '.geo_indisponivel')).toBe(1);
  });

  it('extrai as bancas do documento em um único lugar', () => {
    const arquivos = [
      'bancas/recusas-das-bancas-no-documento.ts',
      'bancas/recusas-dos-itens-de-conferencia.ts',
    ];
    expect(
      ocorrencias(arquivos.map(codigo).join('\n'), '.flatMap((fase) => fase.bancasRequeridas'),
    ).toBe(0);
  });

  it('define o rótulo de fase sem nome em um único lugar', () => {
    const arquivos = [
      'exigencias/exigencias-novas-da-retificacao.component.ts',
      'pre-analise-dos-formularios.component.ts',
      'bancas/parte-de-bancas-da-retificacao.component.ts',
    ];
    expect(ocorrencias(arquivos.map(codigo).join('\n'), "'Fase sem nome")).toBe(0);
  });

  it('define uma vez a orientação sobre resultado por banca', () => {
    const texto = codigo('bancas/autoridade-e-recurso.component.html');
    expect(
      ocorrencias(texto, 'Para resultado por banca, indique as bancas que publicam acima.'),
    ).toBe(1);
  });

  it('seleciona as etapas candidatas em um único lugar', () => {
    const arquivos = [
      'pre-analise-dos-formularios.component.ts',
      'vinculo-de-pre-analise.component.ts',
    ];
    expect(
      ocorrencias(arquivos.map(codigo).join('\n'), 'etapasDeConferenciaCandidatas(documento)'),
    ).toBe(0);
  });

  it('define uma vez o título da falha de publicação', () => {
    const arquivos = ['resumo-da-publicacao.component.ts', 'retificacao-do-processo.page.html'];
    expect(
      ocorrencias(arquivos.map(codigo).join('\n'), 'Não foi possível publicar a retificação'),
    ).toBe(1);
  });
});
