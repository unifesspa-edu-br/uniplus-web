import { CenarioDoFormularioDoCandidato } from './formulario-do-candidato.testing';
import { FORMULARIO_DE_DUAS_SECOES } from './formularios-de-exemplo.testing';

const RECUSA = { campo: 'NOME_SOCIAL', mensagem: 'Informe nome e sobrenome.' };

describe('FormularioDoCandidatoComponent, recusa em seção adiante de obrigatória em branco', () => {
  let cenario: CenarioDoFormularioDoCandidato;
  let tela: HTMLElement;

  beforeEach(async () => {
    cenario = CenarioDoFormularioDoCandidato.preparar();
    tela = cenario.montar(FORMULARIO_DE_DUAS_SECOES);
    cenario.fixture.componentRef.setInput('errosDoServidor', [RECUSA]);
    cenario.fixture.detectChanges();
    await cenario.fixture.whenStable();
    cenario.clicar(cenario.botao('1'));
    await cenario.fixture.whenStable();
  });

  it('o link da recusa leva à pergunta, com a mensagem, sem exigir antes a seção anterior', async () => {
    expect(tela.querySelector('h3')?.textContent).toContain('Contato');

    cenario.fixture.componentInstance.irAoCampoDaRecusa(RECUSA.campo);
    cenario.fixture.detectChanges();
    await cenario.fixture.whenStable();

    const campo = tela.querySelector('input') as HTMLInputElement;
    expect(tela.querySelector('h3')?.textContent).toContain('Nome');
    expect(document.activeElement).toBe(campo);
    expect(tela.querySelector(`#${campo.getAttribute('aria-describedby')}`)?.textContent).toContain(
      RECUSA.mensagem,
    );
  });
});
