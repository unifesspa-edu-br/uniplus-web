import { AbrangenciaCodigo } from '@uniplus/shared-data/configuracao';
import { describe, expect, it } from 'vitest';
import {
  aplicarAbrangencia,
  comandoDoDiaNaoUtil,
  controleDoDiaNoServidor,
  criarGrupoDeDiaNaoUtil,
  errosDoDia,
  gravarMunicipioEscolhido,
  indiceDoDiaNoServidor,
  municipioSelecionadoDe,
  type GrupoDoDia,
} from './dia-nao-util-form';

const MARABA = { codigoIbge: '1504208', nome: 'Marabá', uf: 'PA' };

function diaMunicipalEscolhido(): GrupoDoDia {
  const grupo = criarGrupoDeDiaNaoUtil();
  grupo.controls.abrangencia.setValue(AbrangenciaCodigo.MUNICIPAL);
  aplicarAbrangencia(grupo);
  gravarMunicipioEscolhido(grupo, MARABA);
  grupo.controls.data.setValue('2026-04-05');
  grupo.controls.descricao.setValue('Aniversário de Marabá');
  return grupo;
}

describe('dia não útil — formulário', () => {
  it('nasce estadual, no Pará e sem município escolhido', () => {
    const grupo = criarGrupoDeDiaNaoUtil();

    expect(grupo.controls.abrangencia.value).toBe(AbrangenciaCodigo.ESTADUAL);
    expect(grupo.controls.uf.value).toBe('PA');
    expect(municipioSelecionadoDe(grupo)).toBeNull();
  });

  it('a abrangência municipal começa sem nenhum município, nem o de uma constante', () => {
    const grupo = criarGrupoDeDiaNaoUtil();
    grupo.controls.abrangencia.setValue(AbrangenciaCodigo.MUNICIPAL);
    aplicarAbrangencia(grupo);

    expect(grupo.controls.codigoMunicipio.value).toBe('');
    expect(grupo.controls.municipioNome.value).toBeNull();
    expect(grupo.controls.municipioUf.value).toBeNull();
    expect(grupo.errors?.['snapshotMunicipal']).toBe(true);
  });

  it('mudar para nacional descarta o snapshot inteiro, a UF e a busca, e as regras da região', () => {
    const grupo = diaMunicipalEscolhido();
    expect(grupo.errors).toBeNull();

    grupo.controls.abrangencia.setValue(AbrangenciaCodigo.NACIONAL);
    aplicarAbrangencia(grupo);

    expect(grupo.controls.codigoMunicipio.value).toBe('');
    expect(grupo.controls.municipioNome.value).toBeNull();
    expect(grupo.controls.municipioUf.value).toBeNull();
    expect(grupo.controls.uf.value).toBe('');
    expect(grupo.controls.codigoMunicipio.validator).toBeNull();
    expect(grupo.controls.uf.validator).toBeNull();
    expect(grupo.errors).toBeNull();
  });

  it('recusa o snapshot cuja UF não corresponde ao prefixo do código IBGE', () => {
    const grupo = diaMunicipalEscolhido();

    grupo.controls.municipioUf.setValue('SP');

    expect(grupo.errors?.['snapshotMunicipal']).toBe(true);
  });

  it('o dia municipal sem escolha da Geo mostra o aviso do município, mas só depois de tocado', () => {
    const grupo = criarGrupoDeDiaNaoUtil();
    grupo.controls.abrangencia.setValue(AbrangenciaCodigo.MUNICIPAL);
    aplicarAbrangencia(grupo);

    expect(
      errosDoDia(grupo, { duplicada: false, foraDaCobertura: false }).codigoMunicipio,
    ).toBeNull();
    grupo.controls.codigoMunicipio.markAsTouched();
    expect(errosDoDia(grupo, { duplicada: false, foraDaCobertura: false }).codigoMunicipio).toBe(
      'Selecione um município na busca.',
    );
  });

  it('a duplicidade vence o erro de obrigatoriedade na data', () => {
    const grupo = criarGrupoDeDiaNaoUtil();
    grupo.controls.data.markAsTouched();

    expect(errosDoDia(grupo, { duplicada: false, foraDaCobertura: false }).data).toBe(
      'Campo obrigatório.',
    );
    expect(errosDoDia(grupo, { duplicada: true, foraDaCobertura: false }).data).toBe(
      'Esta data está duplicada para a mesma abrangência e região.',
    );
  });

  it('bloqueia a descrição composta só por espaços', () => {
    const grupo = criarGrupoDeDiaNaoUtil();
    grupo.controls.descricao.setValue('   ');

    expect(grupo.controls.descricao.errors?.['required']).toBe(true);
  });

  it('envia o snapshot completo no dia municipal e a UF nula', () => {
    expect(comandoDoDiaNaoUtil(diaMunicipalEscolhido())).toEqual({
      abrangencia: AbrangenciaCodigo.MUNICIPAL,
      data: '2026-04-05',
      uf: null,
      municipioIbge: '1504208',
      municipioNome: 'Marabá',
      municipioUf: 'PA',
      descricao: 'Aniversário de Marabá',
    });
  });

  it('envia nulos nos campos regionais que a abrangência não usa', () => {
    const grupo = criarGrupoDeDiaNaoUtil();
    grupo.controls.abrangencia.setValue(AbrangenciaCodigo.NACIONAL);
    aplicarAbrangencia(grupo);
    grupo.controls.data.setValue('2026-09-07');
    grupo.controls.descricao.setValue('  Independência  ');

    expect(comandoDoDiaNaoUtil(grupo)).toEqual({
      abrangencia: AbrangenciaCodigo.NACIONAL,
      data: '2026-09-07',
      uf: null,
      municipioIbge: null,
      municipioNome: null,
      municipioUf: null,
      descricao: 'Independência',
    });
  });

  it('envia a UF só no dia estadual', () => {
    const grupo = criarGrupoDeDiaNaoUtil();
    grupo.controls.data.setValue('2026-08-15');

    expect(comandoDoDiaNaoUtil(grupo)?.uf).toBe('PA');
  });
});

describe('dia não útil — campo apontado pelo servidor', () => {
  it('acha o controle do campo, qualquer que seja a posição do dia no comando', () => {
    const grupo = criarGrupoDeDiaNaoUtil();

    expect(controleDoDiaNoServidor(grupo, 'DiasNaoUteis[2].Descricao')).toBe(
      grupo.controls.descricao,
    );
  });

  it.each(['municipioIbge', 'municipioNome', 'municipioUf'])(
    'na abrangência municipal, o campo %s aponta o campo Município, o único que a pessoa corrige',
    (campo) => {
      const grupo = diaMunicipalEscolhido();

      expect(controleDoDiaNoServidor(grupo, `diasNaoUteis[0].${campo}`)).toBe(
        grupo.controls.codigoMunicipio,
      );
    },
  );

  it('na abrangência nacional, UF e município não estão na tela e não recebem a causa', () => {
    const grupo = criarGrupoDeDiaNaoUtil();
    grupo.controls.abrangencia.setValue(AbrangenciaCodigo.NACIONAL);
    aplicarAbrangencia(grupo);

    expect(controleDoDiaNoServidor(grupo, 'diasNaoUteis[0].uf')).toBeNull();
    expect(controleDoDiaNoServidor(grupo, 'diasNaoUteis[0].municipioIbge')).toBeNull();
  });

  it('na abrangência estadual, a UF recebe a causa e o município, escondido, não', () => {
    const grupo = criarGrupoDeDiaNaoUtil();

    expect(controleDoDiaNoServidor(grupo, 'uf')).toBe(grupo.controls.uf);
    expect(controleDoDiaNoServidor(grupo, 'municipioIbge')).toBeNull();
  });

  it('não aponta nada quando o campo não existe na tela', () => {
    expect(controleDoDiaNoServidor(criarGrupoDeDiaNaoUtil(), 'diasNaoUteis')).toBeNull();
  });

  it('lê a posição do dia no nome do campo', () => {
    expect(indiceDoDiaNoServidor('diasNaoUteis[3].data')).toBe(3);
    expect(indiceDoDiaNoServidor('versaoDoCalendario')).toBeNull();
  });
});
