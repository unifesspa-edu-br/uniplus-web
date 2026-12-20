import { expect, it } from 'vitest';
import { documentoSemNada } from '../../wizard/documento/exemplos.testing';
import { partesDeixadasDeFora } from './partes-deixadas-de-fora';

it('lista o preenchimento alterado entre as partes deixadas de fora', () => {
  const base = documentoSemNada();
  const inclusoes = {
    fases: [],
    etapas: [],
    formularios: [],
    exigencias: [],
    regras: [],
    motivos: [],
  };
  expect(
    partesDeixadasDeFora(
      base,
      { ...base, preenchimentoDasVagas: { ordemDeOcupacao: ['AC'] } },
      inclusoes,
    ),
  ).toContain('Preenchimento das vagas');
  expect(partesDeixadasDeFora(base, base, inclusoes)).not.toContain('Preenchimento das vagas');
});
