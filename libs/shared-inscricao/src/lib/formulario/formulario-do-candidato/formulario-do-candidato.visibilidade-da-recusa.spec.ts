import { TestBed } from '@angular/core/testing';
import { CenarioDoFormularioDoCandidato } from './formulario-do-candidato.testing';
import {
  CODIGO_DA_SECAO_DE_DADOS,
  FORMULARIO_COM_GRUPO_DA_FAMILIA,
  FORMULARIO_DA_FAMILIA_COM_DOIS_SUBCAMPOS,
  FORMULARIO_DE_ENDERECO_COM_ALDEIA,
  grupoDasRegras,
  itemDasRegras,
} from './formularios-de-exemplo.testing';

const ENDERECO = FORMULARIO_DE_ENDERECO_COM_ALDEIA;
const GRUPO = FORMULARIO_COM_GRUPO_DA_FAMILIA.coleta.grupos[0];
const PROFISSAO = FORMULARIO_DA_FAMILIA_COM_DOIS_SUBCAMPOS.coleta.grupos[0].subitens[1];
const FORMULARIO = {
  ...ENDERECO,
  coleta: { itens: [ENDERECO.coleta.itens[0]], grupos: [GRUPO] },
  regras: {
    paginas: [
      {
        codigo: CODIGO_DA_SECAO_DE_DADOS,
        itens: [itemDasRegras('TIPO_ENDERECO', { oferta: ['ALDEIA', 'URBANO'] })],
        grupos: [
          grupoDasRegras('FAMILIA', [
            itemDasRegras('RENDA', {
              exibicao: [[{ fato: 'TIPO_ENDERECO', operador: 'IGUAL', valor: 'ALDEIA' }]],
            }),
          ]),
        ],
      },
    ],
  },
};

describe('visibilidade de subcampo de ocorrência', () => {
  it('recalcula a visibilidade ao mudar a resposta', () => {
    const cenario = CenarioDoFormularioDoCandidato.preparar();
    const tela = cenario.montar(FORMULARIO, {
      inicial: { grupos: { FAMILIA: [{ id: 'um', respostas: {} }] } },
    });
    cenario.clicar(cenario.opcao('Urbano'));
    expect(tela.querySelector('[data-campo="FAMILIA.um.RENDA"]')).toBeNull();
    cenario.clicar(cenario.opcao('Aldeia'));
    expect(tela.querySelector('[data-campo="FAMILIA.um.RENDA"]')).not.toBeNull();
  });
});

const MENSAGEM = 'Resposta recusada pelo servidor.';
const FORMULARIO_COM_ALTERNATIVA = {
  ...FORMULARIO,
  coleta: {
    ...FORMULARIO.coleta,
    grupos: [{ ...GRUPO, subitens: [...GRUPO.subitens, PROFISSAO] }],
  },
  regras: {
    paginas: [
      {
        ...FORMULARIO.regras.paginas[0],
        grupos: [
          grupoDasRegras('FAMILIA', [
            itemDasRegras('RENDA', {
              exibicao: [[{ fato: 'TIPO_ENDERECO', operador: 'IGUAL', valor: 'ALDEIA' }]],
            }),
            itemDasRegras('PROFISSAO', {
              exibicao: [[{ fato: 'TIPO_ENDERECO', operador: 'IGUAL', valor: 'URBANO' }]],
            }),
          ]),
        ],
      },
    ],
  },
};

const INTEGRANTES = [
  { id: 'um', respostas: {} },
  { id: 'dois', respostas: {} },
];

function montarComRecusa(campo: string, alternativa = false): CenarioDoFormularioDoCandidato {
  const cenario = CenarioDoFormularioDoCandidato.preparar();
  const destino = campo.includes('[')
    ? { tipo: 'ocorrencia', grupo: 'FAMILIA', identificador: 'um' }
    : { tipo: 'campo-da-ocorrencia', grupo: 'FAMILIA', identificador: 'um', dado: 'RENDA' };
  cenario.montar(alternativa ? FORMULARIO_COM_ALTERNATIVA : FORMULARIO, {
    inicial: { grupos: { FAMILIA: INTEGRANTES } },
    errosDoServidor: [
      { campo: campo.includes('[') ? 'FAMILIA.um' : campo, mensagem: MENSAGEM, destino },
    ],
  });
  return cenario;
}

async function conferirDestino(
  cenario: CenarioDoFormularioDoCandidato,
  seletor: string,
): Promise<void> {
  const alvo = cenario.tela.querySelector<HTMLElement>(seletor);
  expect(alvo).not.toBeNull();
  const controle = alvo?.matches('h4') ? alvo : alvo?.querySelector<HTMLElement>('input');
  expect(controle).toBeTruthy();
  const descricao = controle?.getAttribute('aria-describedby');
  expect(descricao).toBeTruthy();
  expect(cenario.tela.querySelector(`#${descricao}`)?.textContent).toContain(MENSAGEM);
  if (controle?.matches('h4')) expect(controle.getAttribute('aria-invalid')).toBeNull();
  await irAoDestino(cenario);
  expect(document.activeElement).toBe(controle);
}

async function irAoDestino(cenario: CenarioDoFormularioDoCandidato) {
  cenario.fixture.componentInstance.irAoCampoDaRecusa(
    cenario.fixture.componentInstance.errosVigentes()[0].campo,
  );
  cenario.fixture.detectChanges();
  await cenario.fixture.whenStable();
}

describe('destino da recusa ao mudar a visibilidade', () => {
  it('foca o título da ocorrência sem subcampos visíveis ao chegar uma nova recusa', async () => {
    const cenario = CenarioDoFormularioDoCandidato.preparar();
    const tela = cenario.montar(FORMULARIO, {
      inicial: { grupos: { FAMILIA: INTEGRANTES } },
    });
    cenario.clicar(cenario.opcao('Urbano'));
    const titulo = tela.querySelector<HTMLElement>('h4[data-campo="FAMILIA.um"]');
    expect(titulo?.hasAttribute('tabindex')).toBe(false);
    cenario.fixture.componentRef.setInput('errosDoServidor', [
      {
        campo: 'FAMILIA.um',
        mensagem: MENSAGEM,
        destino: { tipo: 'ocorrencia', grupo: 'FAMILIA', identificador: 'um' },
      },
    ]);
    cenario.fixture.detectChanges();
    await cenario.fixture.whenStable();
    expect(titulo?.getAttribute('tabindex')).toBe('-1');
    expect(document.activeElement).toBe(titulo);
  });

  it('linha 4: leva o campo oculto ao primeiro visível da mesma ocorrência e ao título', async () => {
    const cenario = montarComRecusa('FAMILIA.um.RENDA', true);
    cenario.clicar(cenario.opcao('Urbano'));
    await conferirDestino(cenario, '[data-campo="FAMILIA.um.PROFISSAO"]');
    cenario.fixture.destroy();
    TestBed.resetTestingModule();
    const semAlternativa = montarComRecusa('FAMILIA.um.RENDA');
    semAlternativa.clicar(semAlternativa.opcao('Urbano'));
    await conferirDestino(semAlternativa, 'h4[data-campo="FAMILIA.um"]');
  });

  it('linha 5: retorna ao próprio campo quando ele volta a aparecer', async () => {
    const cenario = montarComRecusa('FAMILIA.um.RENDA');
    cenario.clicar(cenario.opcao('Urbano'));
    await conferirDestino(cenario, 'h4[data-campo="FAMILIA.um"]');
    cenario.clicar(cenario.opcao('Aldeia'));
    await conferirDestino(cenario, '[data-campo="FAMILIA.um.RENDA"]');
  });

  it('linha 10: recalcula o destino por posição entre o campo visível e o título', async () => {
    const cenario = montarComRecusa('FAMILIA[0]');
    cenario.clicar(cenario.opcao('Aldeia'));
    await conferirDestino(cenario, '[data-campo="FAMILIA.um.RENDA"]');
    cenario.clicar(cenario.opcao('Urbano'));
    await conferirDestino(cenario, 'h4[data-campo="FAMILIA.um"]');
    cenario.clicar(cenario.opcao('Aldeia'));
    await conferirDestino(cenario, '[data-campo="FAMILIA.um.RENDA"]');
  });
});
