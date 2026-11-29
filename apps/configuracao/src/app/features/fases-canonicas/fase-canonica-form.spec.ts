import { ORIGENS_DE_DATA } from './origens-de-data.testing';
import { FaseCanonicaDto } from '@uniplus/shared-data/configuracao';
import { describe, expect, it } from 'vitest';
import {
  comandoDeAtualizacao,
  controleDoCampoDoServidor,
  criarFormularioDeFase,
  derivarMarcaDeIsencao,
  sinalizadoresAdmitidos,
  valoresDaFase,
} from './fase-canonica-form';

const fase: FaseCanonicaDto = {
  id: 'f1',
  codigo: 'AVALIACAO',
  nome: 'Avaliação',
  descricao: null,
  unidadeSugerida: null,
  agrupaEtapas: true,
  permitePedidoDeReenvio: true,
  admiteAgruparEtapas: true,
  baseLegal: null,
  coletaInscricao: false,
  coletaSolicitacaoIsencao: false,
  organizadaEmChamadas: false,
  origemData: ORIGENS_DE_DATA.NO_EDITAL,
  criadoEm: '',
};

/** O comando de atualização que `fase` produz, sem alteração no formulário. */
const COMANDO_DA_FASE = {
  id: 'f1',
  nome: 'Avaliação',
  descricao: null,
  unidadeSugeridaId: null,
  baseLegal: null,
  agrupaEtapas: true,
  permitePedidoDeReenvio: true,
  coletaInscricao: false,
  coletaSolicitacaoIsencao: false,
  organizadaEmChamadas: false,
  origemData: ORIGENS_DE_DATA.NO_EDITAL.codigo,
};

describe('formulário de tipo de fase', () => {
  it('preenche os opcionais em branco, valida e prepara a atualização sem o código', () => {
    const form = criarFormularioDeFase();
    expect(form.invalid).toBe(true);
    form.reset(valoresDaFase(fase));
    expect(form.valid).toBe(true);
    expect(form.getRawValue()).toEqual({
      codigo: 'AVALIACAO',
      unidadeSugeridaId: '',
      nome: 'Avaliação',
      descricao: '',
      baseLegal: '',
      agrupaEtapas: true,
      permitePedidoDeReenvio: true,
      origemData: ORIGENS_DE_DATA.NO_EDITAL.codigo,
      coletaInscricao: false,
      coletaSolicitacaoIsencao: false,
      organizadaEmChamadas: false,
    });
    form.controls.nome.setValue(' Nome ');
    form.controls.baseLegal.setValue(' Lei ');
    expect(comandoDeAtualizacao('f1', form)).toEqual({
      ...COMANDO_DA_FASE,
      nome: 'Nome',
      baseLegal: 'Lei',
    });
  });

  it('começa sem valor marcado em "organizada em chamadas" e só vale depois de escolher', () => {
    const form = criarFormularioDeFase();
    expect(form.controls.organizadaEmChamadas.value).toBeNull();

    form.reset({ ...valoresDaFase(fase), organizadaEmChamadas: null });
    expect(form.controls.organizadaEmChamadas.hasError('required')).toBe(true);
    expect(form.invalid).toBe(true);
  });

  it.each([true, false])('devolve no comando "organizada em chamadas" lida como %s', (valor) => {
    const form = criarFormularioDeFase();
    form.reset(valoresDaFase({ ...fase, organizadaEmChamadas: valor }));

    expect(comandoDeAtualizacao('f1', form).organizadaEmChamadas).toBe(valor);
  });

  it('liga a recusa do servidor ao campo "organizada em chamadas"', () => {
    expect(controleDoCampoDoServidor('OrganizadaEmChamadas')).toBe('organizadaEmChamadas');
  });

  it('devolve no comando os sinalizadores como foram lidos, sem consultar o código da fase', () => {
    const homologacao = { ...fase, codigo: 'HOMOLOGACAO_INSCRICOES', agrupaEtapas: false };
    const form = criarFormularioDeFase();
    form.reset(valoresDaFase({ ...homologacao, permitePedidoDeReenvio: true }));
    expect(comandoDeAtualizacao('f1', form)).toEqual({
      ...COMANDO_DA_FASE,
      agrupaEtapas: false,
      permitePedidoDeReenvio: true,
    });

    form.reset(valoresDaFase({ ...homologacao, permitePedidoDeReenvio: false }));
    expect(comandoDeAtualizacao('f1', form)).toEqual({
      ...COMANDO_DA_FASE,
      agrupaEtapas: false,
      permitePedidoDeReenvio: false,
    });
  });

  it.each([
    ['AVALIACAO', true, false],
    ['MATRICULA', true, true],
    ['HOMOLOGACAO_INSCRICOES', false, true],
  ])(
    'a fase %s lida com agrupa=%s e pedido de reenvio=%s volta igual no comando',
    (codigo, agrupaEtapas, permitePedidoDeReenvio) => {
      const form = criarFormularioDeFase();
      form.reset(valoresDaFase({ ...fase, codigo, agrupaEtapas, permitePedidoDeReenvio }));
      expect(comandoDeAtualizacao('f1', form)).toEqual({
        ...COMANDO_DA_FASE,
        agrupaEtapas,
        permitePedidoDeReenvio,
      });
    },
  );

  it.each([true, false])(
    'oferece agrupar etapas=%s conforme o que a fase admite, qualquer que seja o código',
    (admiteAgruparEtapas) => {
      expect(sinalizadoresAdmitidos({ ...fase, codigo: 'QUALQUER', admiteAgruparEtapas })).toEqual({
        agrupaEtapas: admiteAgruparEtapas,
      });
    },
  );

  it('liga a recusa do servidor ao campo "permite pedir reenvio de documento"', () => {
    expect(controleDoCampoDoServidor('permitePedidoDeReenvio')).toBe('permitePedidoDeReenvio');
  });

  it('não oferece nenhum sinalizador sem fase em edição', () => {
    expect(sinalizadoresAdmitidos(null)).toEqual({ agrupaEtapas: false });
  });

  it('deriva a marca de isenção do código e retira a coleta de inscrição da fase de isenção', () => {
    const form = criarFormularioDeFase();
    form.controls.coletaInscricao.setValue(true);
    derivarMarcaDeIsencao(form, 'SOLICITACAO_ISENCAO');
    expect(form.controls.coletaSolicitacaoIsencao.value).toBe(true);
    expect(form.controls.coletaInscricao.value).toBe(false);
    derivarMarcaDeIsencao(form, 'AVALIACAO');
    expect(form.controls.coletaSolicitacaoIsencao.value).toBe(false);
  });

  it('mapeia o campo recusado pelo servidor ao controle, ou a nenhum', () => {
    expect(controleDoCampoDoServidor('UnidadeSugeridaId')).toBe('unidadeSugeridaId');
    expect(controleDoCampoDoServidor('Desconhecido')).toBeNull();
  });
});
