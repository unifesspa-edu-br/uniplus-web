import { formularioDaResposta, type FormularioNaResposta } from './formulario-da-resposta';
import { CenarioDoFormularioDoCandidato } from './formulario-do-candidato.testing';
import {
  CODIGO_DA_SECAO_DE_DADOS,
  FORMULARIO_DE_ENDERECO_COM_ALDEIA,
  campoApresentado,
  itemDasRegras,
} from './formularios-de-exemplo.testing';

const ajudaDaPergunta = 'Ajuda de exemplo para a pergunta.';
const ajudaDaOpcao = '  Orientação fictícia da opção.  ';

function formulario(ajudaDaOpcaoSim?: string | null): FormularioNaResposta {
  return {
    ...FORMULARIO_DE_ENDERECO_COM_ALDEIA,
    coleta: {
      itens: [
        campoApresentado('DESEJA_NOME_SOCIAL', 'Deseja usar nome social?', 'SIM_OU_NAO', {
          ajuda: ajudaDaPergunta,
          ajudaDaOpcaoSim,
          valoresSelecionaveis: null,
        }),
      ],
      grupos: [],
    },
    regras: {
      paginas: [{ codigo: CODIGO_DA_SECAO_DE_DADOS, itens: [itemDasRegras('DESEJA_NOME_SOCIAL')] }],
    },
  };
}

describe('ajuda da opção Sim', () => {
  it('preserva a ajuda e os valores nulos no mapeamento da resposta', () => {
    const campo = formularioDaResposta(formulario(ajudaDaOpcao)).coleta.itens[0];
    expect(campo.ajudaDaOpcaoSim).toBe(ajudaDaOpcao);
    expect(campo.valoresSelecionaveis).toBeNull();
  });

  it('mostra a ajuda entregue entre as opções e a associa ao Sim', () => {
    const cenario = CenarioDoFormularioDoCandidato.preparar();
    const tela = cenario.montar(formularioDaResposta(formulario(ajudaDaOpcao)));
    const grupo = tela.querySelector('[role="radiogroup"]') as HTMLElement;
    const [sim, nao] = grupo.querySelectorAll('input');
    const orientacao = grupo.querySelector('.formulario-candidato__orientacao') as HTMLElement;
    expect(orientacao.textContent).toBe(ajudaDaOpcao);
    expect(sim.closest('label')?.nextElementSibling).toBe(orientacao);
    expect(orientacao.nextElementSibling).toBe(nao.closest('label'));
    expect(sim.getAttribute('aria-describedby')).toBe(orientacao.id);
    expect(nao.hasAttribute('aria-describedby')).toBe(false);
  });

  it('mantém a ajuda da pergunta associada ao grupo', () => {
    const cenario = CenarioDoFormularioDoCandidato.preparar();
    const tela = cenario.montar(formularioDaResposta(formulario(ajudaDaOpcao)));
    const grupo = tela.querySelector('[role="radiogroup"]') as HTMLElement;
    const idDaAjuda = grupo.getAttribute('aria-describedby');
    expect(tela.querySelector(`[id="${idDaAjuda}"]`)?.textContent).toBe(ajudaDaPergunta);
  });

  it.each([undefined, null, '', '  \t '])(
    'não acrescenta orientação quando a ajuda é %s',
    (ajuda) => {
      const cenario = CenarioDoFormularioDoCandidato.preparar();
      const tela = cenario.montar(formularioDaResposta(formulario(ajuda)));
      const grupo = tela.querySelector('[role="radiogroup"]') as HTMLElement;
      expect(grupo.querySelector('.formulario-candidato__orientacao')).toBeNull();
      expect(
        [...grupo.querySelectorAll('input')].every(
          (input) => !input.hasAttribute('aria-describedby'),
        ),
      ).toBe(true);
      expect(
        tela.querySelector(`[id="${grupo.getAttribute('aria-describedby')}"]`)?.textContent,
      ).toBe(ajudaDaPergunta);
    },
  );
});
