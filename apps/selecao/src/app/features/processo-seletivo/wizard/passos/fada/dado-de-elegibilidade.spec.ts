import { OrigemCandidatosCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import type { ConteudoDoFormulario } from '@uniplus/shared-inscricao/formulario';
import type { WizardDraft } from '../../processo-seletivo.models';
import {
  citaDadoDeElegibilidade,
  dadosDeElegibilidade,
  rotuloDoDado,
} from './dado-de-elegibilidade';

const rascunho = (aplica: boolean | null, origem: OrigemCandidatosCodigo): WizardDraft =>
  ({
    fada: { aplica },
    identificacao: { origemCandidatos: origem },
  }) as unknown as WizardDraft;

const item = (dadoCodigo: string, tipoDeCampo: string, rotulo = dadoCodigo) => ({
  dadoCodigo,
  apresentacao: { tipoDeCampo, rotulo },
});

describe('citaDadoDeElegibilidade', () => {
  it('só quando o processo aplica o acréscimo e o candidato se inscreve nele', () => {
    expect(citaDadoDeElegibilidade(rascunho(true, OrigemCandidatosCodigo.INSCRICAO_PROPRIA))).toBe(
      true,
    );
    expect(citaDadoDeElegibilidade(rascunho(true, OrigemCandidatosCodigo.IMPORTACAO_EXTERNA))).toBe(
      false,
    );
    expect(citaDadoDeElegibilidade(rascunho(false, OrigemCandidatosCodigo.INSCRICAO_PROPRIA))).toBe(
      false,
    );
  });
});

const nomes = (codigo: string): string | undefined =>
  codigo === 'TEM_DIREITO' ? 'Tem direito ao acréscimo' : undefined;

const formulario = (...itens: ReturnType<typeof item>[]): ConteudoDoFormulario =>
  ({ itens }) as unknown as ConteudoDoFormulario;

const derivadoBooleano = (codigoDado: string) => ({
  codigoDado,
  regras: [{ contribui: null, ordem: 1, quando: [] }],
});

const derivadoDeValor = (codigoDado: string) => ({
  codigoDado,
  regras: [{ contribui: 'AC', ordem: 1, quando: [] }],
});

describe('dadosDeElegibilidade', () => {
  it('oferece só os campos de sim ou não da inscrição, com o texto da pergunta', () => {
    const inscricao = formulario(
      item('PEDE_O_ACRESCIMO', 'SIM_OU_NAO', 'Deseja solicitar o acréscimo?'),
      item('MUNICIPIO_DE_RESIDENCIA', 'MUNICIPIO'),
    );

    expect(dadosDeElegibilidade(inscricao, [], nomes)).toEqual([
      { codigo: 'PEDE_O_ACRESCIMO', rotulo: 'Deseja solicitar o acréscimo? (PEDE_O_ACRESCIMO)' },
    ]);
  });

  it('oferece só as derivações de sim ou não, com o nome do cadastro', () => {
    const derivacao = [derivadoBooleano('TEM_DIREITO'), derivadoDeValor('MODALIDADE')];

    expect(dadosDeElegibilidade(formulario(), derivacao, nomes)).toEqual([
      { codigo: 'TEM_DIREITO', rotulo: 'Tem direito ao acréscimo (TEM_DIREITO)' },
    ]);
  });

  it('mostra só o código do dado derivado que o cadastro não nomeia', () => {
    const dados = dadosDeElegibilidade(formulario(), [derivadoBooleano('SEM_NOME')], nomes);

    expect(dados).toEqual([{ codigo: 'SEM_NOME', rotulo: 'SEM_NOME' }]);
  });

  it('usa o nome do cadastro no campo cuja pergunta está em branco', () => {
    const inscricao = formulario(item('TEM_DIREITO', 'SIM_OU_NAO', ''));

    expect(dadosDeElegibilidade(inscricao, [], nomes)).toEqual([
      { codigo: 'TEM_DIREITO', rotulo: 'Tem direito ao acréscimo (TEM_DIREITO)' },
    ]);
  });

  it('trata a pergunta só com espaços como em branco e usa o nome do cadastro', () => {
    const inscricao = formulario(item('TEM_DIREITO', 'SIM_OU_NAO', '   '));

    expect(dadosDeElegibilidade(inscricao, [], nomes)).toEqual([
      { codigo: 'TEM_DIREITO', rotulo: 'Tem direito ao acréscimo (TEM_DIREITO)' },
    ]);
  });

  it('mostra só o código do campo sem pergunta e sem nome no cadastro', () => {
    const inscricao = formulario(item('OUTRO', 'SIM_OU_NAO', ''));

    expect(dadosDeElegibilidade(inscricao, [], nomes)).toEqual([
      { codigo: 'OUTRO', rotulo: 'OUTRO' },
    ]);
  });
});

describe('rotuloDoDado', () => {
  it('escreve "Nome (CÓDIGO)" e cai no código quando o nome falta ou está em branco', () => {
    expect(rotuloDoDado('A', 'Nome do dado')).toBe('Nome do dado (A)');
    expect(rotuloDoDado('A', undefined)).toBe('A');
    expect(rotuloDoDado('A', '  ')).toBe('A');
  });
});
