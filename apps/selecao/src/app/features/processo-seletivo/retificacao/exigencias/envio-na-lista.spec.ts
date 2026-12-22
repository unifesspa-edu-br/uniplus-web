import type { DocumentoDaConfiguracaoExigencia } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { avisoDaRetirada, resumoDoEnvio } from './envio-na-lista';

const exigencia = (chave: string, exigenciaDeEnvioChave?: string) =>
  ({ chave, exigenciaDeEnvioChave }) as DocumentoDaConfiguracaoExigencia;
const nomear = ({ chave }: DocumentoDaConfiguracaoExigencia) => chave;

describe('Envio do arquivo na lista da retificação', () => {
  const todas = [exigencia('recebe'), exigencia('usa', 'recebe'), exigencia('propria')];

  it('diz em cada exigência qual arquivo ela usa ou quem usa o dela', () => {
    expect(todas.map((item) => resumoDoEnvio(item, todas, nomear))).toEqual([
      'O arquivo enviado nesta vale também para usa',
      'Usa o arquivo enviado em recebe',
      '',
    ]);
  });

  it('avisa o que o servidor exige para retirar a que recebe', () => {
    expect(avisoDaRetirada('Histórico', ['Declaração', 'Comprovante'])).toContain(
      'Declaração e Comprovante usam o arquivo enviado em Histórico.',
    );
  });
});
