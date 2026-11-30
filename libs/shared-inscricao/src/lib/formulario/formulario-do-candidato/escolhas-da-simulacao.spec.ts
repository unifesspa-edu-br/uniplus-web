import { CenarioDoFormularioDoCandidato } from './formulario-do-candidato.testing';
import {
  CODIGO_DA_SECAO_DE_DADOS,
  FORMULARIO_DE_ENDERECO_COM_ALDEIA,
  campoApresentado,
  itemDasRegras,
} from './formularios-de-exemplo.testing';

describe('escolhas na simulação', () => {
  it('mantém uma escolha como lista e avisa quando ultrapassa o máximo', () => {
    const cenario = CenarioDoFormularioDoCandidato.preparar();
    const tela = cenario.montar({
      ...FORMULARIO_DE_ENDERECO_COM_ALDEIA,
      coleta: {
        itens: [
          campoApresentado('EDICOES_DO_ENEM', 'Edições', 'ESCOLHA_MULTIPLA', {
            valoresSelecionaveis: [
              { codigo: '2024', descricao: 'Edição 2024', ordem: 0 },
              { codigo: '2025', descricao: 'Edição 2025', ordem: 1 },
            ],
            quantidadeMinimaDeEscolhas: 1,
            quantidadeMaximaDeEscolhas: 1,
          }),
        ],
        grupos: [],
      },
      regras: {
        paginas: [{ codigo: CODIGO_DA_SECAO_DE_DADOS, itens: [itemDasRegras('EDICOES_DO_ENEM')] }],
      },
    });
    cenario.clicar(cenario.opcao('Edição 2024'));
    expect(cenario.respostasDaUltimaSimulacao()['EDICOES_DO_ENEM']).toEqual(['2024']);
    const grupo = tela.querySelector('fieldset');
    expect(grupo?.querySelector('legend')?.textContent).toContain('Edições');
    expect(grupo?.getAttribute('aria-describedby')).toContain('-escolhas');
    cenario.clicar(cenario.opcao('Edição 2025'));
    expect(tela.textContent).toContain('Escolha no máximo a quantidade indicada.');
    expect(tela.querySelector('[id$="-erro"][aria-live="polite"]')?.textContent).toContain(
      'Escolha no máximo a quantidade indicada.',
    );
  });

  it.each([1, null])('mostra opções e máximo %s recebidos', (maximo) => {
    const cenario = CenarioDoFormularioDoCandidato.preparar();
    const tela = cenario.montar({
      ...FORMULARIO_DE_ENDERECO_COM_ALDEIA,
      coleta: {
        itens: [
          campoApresentado('EDICOES_DO_ENEM', 'Edições', 'ESCOLHA_MULTIPLA', {
            valoresSelecionaveis: [{ codigo: '2025', descricao: 'Edição 2025', ordem: 0 }],
            quantidadeMinimaDeEscolhas: 1,
            quantidadeMaximaDeEscolhas: maximo,
          }),
        ],
        grupos: [],
      },
      regras: {
        paginas: [{ codigo: CODIGO_DA_SECAO_DE_DADOS, itens: [itemDasRegras('EDICOES_DO_ENEM')] }],
      },
    });
    expect(tela.textContent).toContain('Edição 2025');
    expect(tela.textContent).toContain(`Máximo de escolhas: ${maximo ?? 'sem limite'}`);
    expect(tela.querySelector('input[type="checkbox"]')).not.toBeNull();
  });

  it('não oferece entrada de código quando as edições não foram recebidas', () => {
    const cenario = CenarioDoFormularioDoCandidato.preparar();
    const tela = cenario.montar({
      ...FORMULARIO_DE_ENDERECO_COM_ALDEIA,
      coleta: {
        itens: [campoApresentado('EDICOES_DO_ENEM', 'Edições', 'ESCOLHA_MULTIPLA')],
        grupos: [],
      },
      regras: {
        paginas: [{ codigo: CODIGO_DA_SECAO_DE_DADOS, itens: [itemDasRegras('EDICOES_DO_ENEM')] }],
      },
    });
    expect(tela.querySelector('input[type="text"]')).toBeNull();
    expect(tela.textContent).not.toContain('Mínimo de escolhas');
    expect(tela.textContent).not.toContain('Máximo de escolhas');
  });
});
