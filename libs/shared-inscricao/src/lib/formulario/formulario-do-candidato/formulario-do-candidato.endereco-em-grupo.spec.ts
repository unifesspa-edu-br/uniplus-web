import { CenarioDoFormularioDoCandidato } from './formulario-do-candidato.testing';
import {
  campoApresentado,
  FORMULARIO_COM_GRUPO_DA_FAMILIA,
  grupoDasRegras,
  itemDasRegras,
} from './formularios-de-exemplo.testing';

const base = FORMULARIO_COM_GRUPO_DA_FAMILIA;
const formulario = {
  ...base,
  coleta: {
    itens: [],
    grupos: [
      {
        ...base.coleta.grupos[0],
        subitens: [campoApresentado('ENDERECO', 'Endereço', 'ENDERECO')],
      },
    ],
  },
  regras: {
    paginas: [
      {
        codigo: 'Inscricao:DADOS',
        grupos: [grupoDasRegras('FAMILIA', [itemDasRegras('ENDERECO')])],
      },
    ],
  },
};
const endereco = {
  cep: '68507590',
  bairro: 'Centro',
  logradouro: 'Rua',
  cidade: { codigoIbge: '1504208', nome: 'Marabá', uf: 'PA' },
  nivelResolucao: 'logradouro',
  origem: 'logradouro',
};
const inicial = {
  grupos: {
    FAMILIA: [
      { id: 'um', respostas: { ENDERECO: endereco } },
      { id: 'dois', respostas: { ENDERECO: { ...endereco, bairro: null } } },
    ],
  },
};

describe('endereço em ocorrência', () => {
  function verificarPendenciaDoBairro(tela: HTMLElement): void {
    const bairro = tela.querySelector(
      '[data-campo="FAMILIA.dois.ENDERECO"] [data-parte="bairro"]',
    ) as HTMLInputElement;
    const outro = tela.querySelector(
      '[data-campo="FAMILIA.um.ENDERECO"] [data-parte="bairro"]',
    ) as HTMLInputElement;
    expect(document.activeElement).toBe(bairro);
    expect(bairro.getAttribute('aria-invalid')).toBe('true');
    expect(
      tela.querySelector(`#${bairro.getAttribute('aria-describedby')}`)?.textContent,
    ).toContain('Informe o bairro.');
    expect(outro.getAttribute('aria-invalid')).not.toBe('true');
  }

  it('bloqueia a conclusão e leva à parte pendente da ocorrência certa', async () => {
    const cenario = CenarioDoFormularioDoCandidato.preparar();
    const tela = cenario.montar(formulario, { inicial, exigirSecaoValida: true });
    document.body.appendChild(tela);
    const secoes = cenario.fixture.componentInstance.pendenciasPorSecao();
    expect(secoes[0].itens.length).toBe(1);
    cenario.clicar(cenario.botao('Concluir'));
    cenario.fixture.detectChanges();
    await cenario.fixture.whenStable();
    verificarPendenciaDoBairro(tela);
    expect(cenario.fixture.componentInstance.conferencia.concluirTodas()).toBe(1);
  });

  it('mostra a recusa do servidor apenas no subcampo da ocorrência', () => {
    const cenario = CenarioDoFormularioDoCandidato.preparar();
    const tela = cenario.montar(formulario, {
      inicial,
      errosDoServidor: [
        {
          campo: 'FAMILIA.um.ENDERECO.bairro',
          mensagem: 'Bairro recusado.',
          destino: {
            tipo: 'campo-da-ocorrencia',
            grupo: 'FAMILIA',
            identificador: 'um',
            dado: 'ENDERECO',
          },
        },
      ],
    });
    const bairro = tela.querySelector(
      '[data-campo="FAMILIA.um.ENDERECO"] [data-parte="bairro"]',
    ) as HTMLInputElement;
    expect(
      tela.querySelector(`#${bairro.getAttribute('aria-describedby')}`)?.textContent,
    ).toContain('Bairro recusado.');
    expect(tela.querySelector('[data-campo="FAMILIA.dois.ENDERECO"]')?.textContent).not.toContain(
      'Bairro recusado.',
    );
  });
});
