import { CenarioDoFormularioDoCandidato } from './formulario-do-candidato.testing';
import {
  CODIGO_DA_SECAO_DE_DADOS,
  FORMULARIO_DE_ENDERECO_COM_ALDEIA,
  campoApresentado,
  itemDasRegras,
} from './formularios-de-exemplo.testing';

const formulario = {
  ...FORMULARIO_DE_ENDERECO_COM_ALDEIA,
  coleta: {
    itens: [campoApresentado('NOME_SOCIAL', 'Nome social', 'TEXTO', { ajuda: 'Ajuda do campo.' })],
    grupos: [],
  },
  regras: {
    paginas: [{ codigo: CODIGO_DA_SECAO_DE_DADOS, itens: [itemDasRegras('NOME_SOCIAL')] }],
  },
};

describe('nome social como texto', () => {
  it.each([
    ['Ana Exemplo', 'Ana Exemplo'],
    ['', 'Nenhum nome social cadastrado no seu perfil.'],
  ])('apresenta o valor fixo "%s" com seu rótulo', (valor, esperado) => {
    const cenario = CenarioDoFormularioDoCandidato.preparar();
    const tela = cenario.montar(formulario, {
      respostasFixas: { NOME_SOCIAL: { valor: valor || null, exibicao: valor } },
    });
    const campo = tela.querySelector('[data-campo="NOME_SOCIAL"]') as HTMLElement;
    const grupo = campo;
    expect(grupo.getAttribute('role')).toBe('group');
    expect(grupo.getAttribute('tabindex')).toBe('-1');
    expect(campo.querySelector('input, a')).toBeNull();
    expect(campo.querySelector('p')?.textContent).toContain(esperado);
    const descricoes = (grupo.getAttribute('aria-describedby') as string).split(' ');
    const paragrafo = campo.querySelector('p') as HTMLElement;
    expect(descricoes.at(-1)).toBe(paragrafo.id);
    expect(paragrafo.textContent).toContain(esperado);
    expect(
      campo.querySelector(`#${grupo.getAttribute('aria-describedby')?.split(' ')[0]}`)?.textContent,
    ).toContain('Ajuda do campo.');
    expect(grupo.querySelector(`#${grupo.getAttribute('aria-labelledby')}`)?.textContent).toContain(
      'Nome social',
    );
  });
});
