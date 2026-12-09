import { CenarioDoFormularioDoCandidato } from './formulario-do-candidato.testing';
import { FORMULARIO_DE_DUAS_SECOES } from './formularios-de-exemplo.testing';

describe('aviso ao avançar', () => {
  it('anuncia novamente a mesma pendência ao tentar avançar duas vezes', () => {
    const cenario = CenarioDoFormularioDoCandidato.preparar();
    cenario.montar(FORMULARIO_DE_DUAS_SECOES, { exigirSecaoValida: true });
    const regiao = cenario.tela.querySelector('insc-regiao-de-aviso') as HTMLElement;
    const escritas = new MutationObserver(() => undefined);
    escritas.observe(regiao, { childList: true, subtree: true });

    cenario.clicar(cenario.botao('Avançar para'));
    const primeiro = regiao.querySelector('p');
    const texto = primeiro?.textContent;
    cenario.clicar(cenario.botao('Avançar para'));
    const segundo = regiao.querySelector('p');

    expect(texto).toBeTruthy();
    expect(segundo?.textContent).toBe(texto);
    expect(segundo).not.toBe(primeiro);
    const paragrafos = escritas
      .takeRecords()
      .flatMap((registro) => [...registro.addedNodes].filter((no) => no.nodeName === 'P'));
    expect(paragrafos).toHaveLength(2);
    expect(paragrafos.map((no) => no.textContent)).toEqual([texto, texto]);
    escritas.disconnect();
  });
});
