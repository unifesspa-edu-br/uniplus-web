import {
  baseRespostas,
  TERMO_BANCO_CENTRAL,
  TERMO_FADA,
  TERMO_RESERVA,
  TERMOS_FIXOS,
} from './definicoes-base.mjs';

function criarCenarioModalidade(cfg) {
  return {
    id: cfg.id,
    titulo: cfg.titulo,
    edital: cfg.edital,
    categoria: 'MODALIDADES',
    pessoaFicticia: cfg.pessoa,
    cpfMascarado: '***.999.999-**',
    dataNascimento: '2001-04-15',
    opcoesDeCurso: cfg.opcoesDeCurso,
    respostas: baseRespostas(cfg.respostas),
    aceitarTermosObrigatorios: true,
    expectativa: {
      aceita: true,
      statusHttp: 200,
      modalidadesEsperadas: cfg.modalidades,
      fadaEsperado: false,
      termosEsperados: cfg.modalidades.length > 1 ? [...TERMOS_FIXOS, TERMO_RESERVA] : TERMOS_FIXOS,
      termosAusentes:
        cfg.modalidades.length > 1
          ? [TERMO_BANCO_CENTRAL, TERMO_FADA]
          : [TERMO_BANCO_CENTRAL, TERMO_FADA, TERMO_RESERVA],
    },
  };
}

export function cenariosDeModalidades() {
  const med = { primeira: 'MED_BACH_IESB' };
  const psr = { primeira: 'FISICA_LIC_ICE', listaDeEspera: 'PRIMEIRA' };
  return [
    criarCenarioModalidade({
      id: 'MOD-01-AC',
      titulo: 'Ampla concorrência pura (escola privada, sem PcD, sem FADA)',
      edital: 'MEDICINA_2027',
      pessoa: 'Ana Teste Silva',
      opcoesDeCurso: med,
      respostas: {},
      modalidades: ['AC'],
    }),
    criarCenarioModalidade({
      id: 'MOD-02-AC-PCD',
      titulo: 'Ampla concorrência com PcD (AC + AC_PCD)',
      edital: 'MEDICINA_2027',
      pessoa: 'Bruno Teste Souza',
      opcoesDeCurso: med,
      respostas: { PCD: true, TIPO_DEFICIENCIA: ['FISICA'], CONCORRER_PCD: true },
      modalidades: ['AC', 'AC_PCD'],
    }),
    criarCenarioModalidade({
      id: 'MOD-03-LB-PPI',
      titulo:
        'Cota escola pública, baixa renda, preto ou pardo (AC + LB_EP + LI_EP + LB_PPI + LI_PPI)',
      edital: 'PSR_2027',
      pessoa: 'Carla Teste Oliveira',
      opcoesDeCurso: psr,
      respostas: {
        COR_RACA: 'PARDA',
        ONDE_CURSOU_EM: 'SOMENTE_PUBLICA',
        CONCORRER_EP: true,
        QUILOMBOLA: false,
        CONCORRER_PPI: true,
        BAIXA_RENDA: true,
        CONCORRER_RENDA: true,
      },
      modalidades: ['AC', 'LB_EP', 'LI_EP', 'LB_PPI', 'LI_PPI'],
    }),
    criarCenarioModalidade({
      id: 'MOD-04-LB-Q',
      titulo: 'Cota escola pública, baixa renda, quilombola (AC + LB_EP + LI_EP + LB_Q + LI_Q)',
      edital: 'PSR_2027',
      pessoa: 'Diego Teste Santos',
      opcoesDeCurso: psr,
      respostas: {
        ONDE_CURSOU_EM: 'SOMENTE_PUBLICA',
        CONCORRER_EP: true,
        QUILOMBOLA: true,
        CONCORRER_Q: true,
        BAIXA_RENDA: true,
        CONCORRER_RENDA: true,
      },
      modalidades: ['AC', 'LB_EP', 'LI_EP', 'LB_Q', 'LI_Q'],
    }),
    criarCenarioModalidade({
      id: 'MOD-05-LB-PCD',
      titulo:
        'Cota escola pública, baixa renda, PcD (AC + AC_PCD + LB_EP + LI_EP + LB_PCD + LI_PCD)',
      edital: 'MEDICINA_2027',
      pessoa: 'Elena Teste Costa',
      opcoesDeCurso: med,
      respostas: {
        ONDE_CURSOU_EM: 'SOMENTE_PUBLICA',
        PCD: true,
        TIPO_DEFICIENCIA: ['FIBROMIALGIA'],
        CONCORRER_PCD: true,
        CONCORRER_EP: true,
        QUILOMBOLA: false,
        BAIXA_RENDA: true,
        CONCORRER_RENDA: true,
      },
      modalidades: ['AC', 'AC_PCD', 'LB_EP', 'LI_EP', 'LB_PCD', 'LI_PCD'],
    }),
    criarCenarioModalidade({
      id: 'MOD-06-LI-EP',
      titulo: 'Cota escola pública independente de renda (AC + LI_EP)',
      edital: 'PSR_2027',
      pessoa: 'Fabio Teste Lima',
      opcoesDeCurso: psr,
      respostas: {
        ONDE_CURSOU_EM: 'SOMENTE_PUBLICA',
        CONCORRER_EP: true,
        QUILOMBOLA: false,
        BAIXA_RENDA: false,
      },
      modalidades: ['AC', 'LI_EP'],
    }),
  ];
}

export function cenariosDeFada() {
  return [
    {
      id: 'FADA-01-PRESENCIAL-COM-COTA',
      titulo: 'FADA 15% por ensino médio em Marabá acumulando com cota escola pública',
      edital: 'PSR_2027',
      categoria: 'FADA',
      pessoaFicticia: 'Gabriela Teste Rocha',
      cpfMascarado: '***.999.999-**',
      dataNascimento: '2002-07-20',
      opcoesDeCurso: { primeira: 'FISICA_LIC_ICE', listaDeEspera: 'PRIMEIRA' },
      respostas: baseRespostas({
        ONDE_CURSOU_EM: 'SOMENTE_PUBLICA',
        CONCORRER_EP: true,
        QUILOMBOLA: false,
        BAIXA_RENDA: false,
        SOLICITA_FATOR_ATENUACAO: true,
        MUNICIPIO_ENSINO_MEDIO_FATOR_ATENUACAO: '1504208',
      }),
      aceitarTermosObrigatorios: true,
      expectativa: {
        aceita: true,
        statusHttp: 200,
        modalidadesEsperadas: ['AC', 'LI_EP'],
        fadaEsperado: true,
        termosEsperados: [...TERMOS_FIXOS, TERMO_FADA, TERMO_RESERVA],
        termosAusentes: [TERMO_BANCO_CENTRAL],
      },
    },
    {
      id: 'FADA-02-CERTIFICACAO-RESIDENCIA',
      titulo: 'FADA 15% por certificação ENCCEJA com residência em Redenção',
      edital: 'MEDICINA_2027',
      categoria: 'FADA',
      pessoaFicticia: 'Henrique Teste Dias',
      cpfMascarado: '***.999.999-**',
      dataNascimento: '1999-11-05',
      opcoesDeCurso: { primeira: 'MED_BACH_IESB' },
      respostas: baseRespostas({
        FORMA_CONCLUSAO_EM: 'ENCCEJA',
        ONDE_CURSOU_EM: 'CERTIFICACAO',
        CONCORRER_EP: false,
        SOLICITA_FATOR_ATENUACAO: true,
        MUNICIPIO_RESIDENCIA_FATOR_ATENUACAO: '1506138',
      }),
      aceitarTermosObrigatorios: true,
      expectativa: {
        aceita: true,
        statusHttp: 200,
        modalidadesEsperadas: ['AC'],
        fadaEsperado: true,
        termosEsperados: [...TERMOS_FIXOS, TERMO_FADA],
        termosAusentes: [TERMO_BANCO_CENTRAL, TERMO_RESERVA],
      },
    },
    {
      id: 'FADA-03-MUNICIPIO-FORA-LISTA',
      titulo: 'Recusa quando município do FADA está fora dos 38 municípios do Anexo V',
      edital: 'PSR_2027',
      categoria: 'FADA',
      pessoaFicticia: 'Igor Teste Alves',
      cpfMascarado: '***.999.999-**',
      dataNascimento: '2000-02-12',
      opcoesDeCurso: { primeira: 'FISICA_LIC_ICE', listaDeEspera: 'PRIMEIRA' },
      respostas: baseRespostas({
        SOLICITA_FATOR_ATENUACAO: true,
        MUNICIPIO_ENSINO_MEDIO_FATOR_ATENUACAO: '1501402',
      }),
      aceitarTermosObrigatorios: true,
      expectativa: {
        aceita: false,
        statusHttp: 422,
        campoErroEsperado: 'MUNICIPIO_ENSINO_MEDIO_FATOR_ATENUACAO',
      },
    },
  ];
}
