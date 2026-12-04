import { CenarioDoFormularioDoCandidato } from './formulario-do-candidato.testing';
import { FORMULARIO_DE_DUAS_SECOES } from './formularios-de-exemplo.testing';

describe('navegação ao próximo formulário', () => {
  it('oferece o título e emite ao avançar da última seção sem conferi-la', () => {
    const cenario = CenarioDoFormularioDoCandidato.preparar();
    cenario.montar(FORMULARIO_DE_DUAS_SECOES);
    cenario.fixture.componentRef.setInput('tituloDoProximoFormulario', 'Dados acadêmicos');
    cenario.fixture.componentRef.setInput('exigirSecaoValida', false);
    cenario.fixture.detectChanges();
    const proximo = vi.fn();
    cenario.fixture.componentInstance.irAoProximoFormulario.subscribe(proximo);
    cenario.clicar(cenario.botao('Avançar para'));
    cenario.fixture.componentRef.setInput('exigirSecaoValida', true);
    cenario.fixture.detectChanges();
    expect(cenario.botao('Avançar para Dados acadêmicos')).toBeDefined();
    cenario.clicar(cenario.botao('Avançar para'));
    expect(proximo).toHaveBeenCalledOnce();
  });
});
