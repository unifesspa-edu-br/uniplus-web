import { describe, expect, it } from 'vitest';
import { carregarEsquemasDoDocumento, type EsquemasDoDocumento } from './esquemas-do-documento';

function conferirReferencias(valor: unknown, esquemas: EsquemasDoDocumento): void {
  if (Array.isArray(valor)) return valor.forEach((item) => conferirReferencias(item, esquemas));
  if (!valor || typeof valor !== 'object') return;
  for (const [chave, item] of Object.entries(valor)) {
    if (chave === '$ref' && typeof item === 'string') {
      expect(item).toMatch(/^#\/components\/schemas\/DocumentoDaConfiguracao/);
      expect(esquemas[item.slice('#/components/schemas/'.length)]).toBeDefined();
    } else conferirReferencias(item, esquemas);
  }
}

describe('esquemas do documento', () => {
  it('contém o componente principal e referências resolvidas', async () => {
    const esquemas = await carregarEsquemasDoDocumento();
    expect(esquemas['DocumentoDaConfiguracao']).toBeDefined();
    conferirReferencias(esquemas, esquemas);
  });

  it('preserva os títulos das propriedades do contrato', async () => {
    const esquemas = await carregarEsquemasDoDocumento();
    const fase = esquemas['DocumentoDaConfiguracaoCronogramaFase'];
    expect(fase.title).toBe('Fase do cronograma');
    expect(fase.properties?.['inicio'].title).toBe('Início da fase');
    expect(fase.properties?.['fim'].title).toBe('Fim da fase');
  });
});
