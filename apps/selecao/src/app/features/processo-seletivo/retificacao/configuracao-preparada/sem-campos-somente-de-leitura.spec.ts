import { expect, it } from 'vitest';
import { carregarEsquemasDoDocumento } from '@uniplus/shared-data/selecao';
import { semCamposSomenteDeLeitura } from './sem-campos-somente-de-leitura';

it('retira um campo identificado como somente de leitura no esquema oficial', async () => {
  const esquemas = await carregarEsquemasDoDocumento();
  expect(esquemas['DocumentoDaConfiguracao'].properties?.['id']?.readOnly).toBe(true);
  const documento = {
    formato: 'uniplus.selecao.configuracao',
    versaoFormato: 1,
    id: '123',
  } as const;
  expect(semCamposSomenteDeLeitura(documento)).toEqual({
    formato: documento.formato,
    versaoFormato: documento.versaoFormato,
  });
});
