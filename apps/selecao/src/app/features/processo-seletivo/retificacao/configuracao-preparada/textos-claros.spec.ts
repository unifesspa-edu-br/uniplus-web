import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { expect, it } from 'vitest';
import { incorporarConfiguracaoPreparada } from './incorporar-configuracao-preparada';
import { baseDaRetificacao } from '../retificacao.testing';

it('orienta a pessoa quando o formato do arquivo é incompatível', () => {
  const base = baseDaRetificacao();
  const preparada = { ...base.documento, versaoFormato: 2 } as unknown as DocumentoDaConfiguracao;
  const resultado = incorporarConfiguracaoPreparada(base.documento, base.documento, preparada);
  expect('recusas' in resultado ? resultado.recusas : []).toContain(
    'Não foi possível usar este arquivo. Escolha um arquivo de configuração compatível.',
  );
});
