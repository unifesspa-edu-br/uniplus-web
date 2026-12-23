import { expect, it } from 'vitest';
import {
  carregarEsquemasDoDocumento,
  type DocumentoDaConfiguracao,
} from '@uniplus/shared-data/selecao';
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

it('retira o rótulo do operador dentro das condições', () => {
  const condicao = { codigoDoDado: 'MODALIDADE', operador: 'ALGUM_DE', valor: ['A'] };
  const documento = {
    documentosExigidos: {
      exigencias: [
        { chave: 'rg', condicoes: [[{ ...condicao, operadorRotulo: 'é um de' }, condicao]] },
      ],
    },
  } as unknown as DocumentoDaConfiguracao;
  expect(semCamposSomenteDeLeitura(documento)).toEqual({
    documentosExigidos: { exigencias: [{ chave: 'rg', condicoes: [[condicao, condicao]] }] },
  });
});
