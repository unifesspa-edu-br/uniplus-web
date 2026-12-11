import { CenarioDoFormularioDoCandidato } from './formulario-do-candidato.testing';
import {
  FORMULARIO_COM_GRUPO_DA_FAMILIA,
  FORMULARIO_COM_TERMO_DE_VERACIDADE,
  FORMULARIO_DA_FAMILIA_COM_DOIS_SUBCAMPOS,
  FORMULARIO_DE_DUAS_SECOES,
} from './formularios-de-exemplo.testing';

const INTEGRANTES = [
  { id: 'membro-1', respostas: { RENDA: 100, PROFISSAO: 'Agricultora' } },
  { id: 'membro-2', respostas: { RENDA: 200 } },
];

function recusaDeSubcampo(identificador: string, dado: string, mensagem: string) {
  return {
    destino: { tipo: 'campo-da-ocorrencia', grupo: 'FAMILIA', identificador, dado },
    campo: `FAMILIA.${identificador}.${dado}`,
    mensagem,
  };
}

function prepararFamilia(cenario: CenarioDoFormularioDoCandidato) {
  return cenario.montar(FORMULARIO_DA_FAMILIA_COM_DOIS_SUBCAMPOS, {
    inicial: { grupos: { FAMILIA: INTEGRANTES } },
  });
}

function aplicarRecusas(
  cenario: CenarioDoFormularioDoCandidato,
  recusas: Parameters<typeof cenario.fixture.componentRef.setInput>[1],
) {
  cenario.fixture.componentRef.setInput('errosDoServidor', recusas);
  cenario.fixture.detectChanges();
}

function digitarRenda(cenario: CenarioDoFormularioDoCandidato, tela: HTMLElement) {
  cenario.digitar(
    tela.querySelector('[data-campo="FAMILIA.membro-1.RENDA"] input') as HTMLInputElement,
    '90',
  );
}

function grupoRecusado(mensagem: string) {
  return { campo: 'FAMILIA', mensagem, destino: { tipo: 'grupo', grupo: 'FAMILIA' } };
}

describe('FormularioDoCandidatoComponent', () => {
  let cenario: CenarioDoFormularioDoCandidato;

  beforeEach(() => {
    cenario = CenarioDoFormularioDoCandidato.preparar();
  });

  it('a recusa do servidor leva à seção do campo, põe o foco nele e o descreve', async () => {
    const tela = cenario.montar(FORMULARIO_DE_DUAS_SECOES);
    aplicarRecusas(cenario, [{ campo: 'NOME_SOCIAL', mensagem: 'Informe nome e sobrenome.' }]);
    await cenario.fixture.whenStable();
    const input = tela.querySelector('input') as HTMLInputElement;
    expect(tela.querySelector('h3')?.textContent).toContain('Nome');
    expect(document.activeElement).toBe(input);
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(tela.querySelector(`#${input.getAttribute('aria-describedby')}`)?.textContent).toContain(
      'Informe nome e sobrenome.',
    );
    expect(cenario.itemDoPasso('2').classList).toContain('is-error');
  });

  it('a recusa do campo some quando ele muda', async () => {
    const tela = cenario.montar(FORMULARIO_DE_DUAS_SECOES);
    aplicarRecusas(cenario, [{ campo: 'NOME_SOCIAL', mensagem: 'Informe nome e sobrenome.' }]);
    await cenario.fixture.whenStable();
    cenario.digitar(tela.querySelector('input') as HTMLInputElement, 'Ariel Drumond');
    expect(tela.textContent).not.toContain('Informe nome e sobrenome.');
  });

  it('a recusa do servidor a um campo de ocorrência aparece ao lado dele, e a do grupo, no grupo', () => {
    const tela = cenario.montar(FORMULARIO_COM_GRUPO_DA_FAMILIA, {
      inicial: { grupos: { FAMILIA: [INTEGRANTES[0]] } },
    });
    aplicarRecusas(cenario, [
      recusaDeSubcampo('membro-1', 'RENDA', 'Renda acima do teto.'),
      grupoRecusado('Informe de 1 a 2.'),
    ]);

    const renda = tela.querySelector('[data-campo="FAMILIA.membro-1.RENDA"]');
    expect(renda?.querySelector('.field__error')?.textContent).toContain('Renda acima do teto.');
    expect(
      tela.querySelector('fieldset.formulario-candidato__grupo > .field__error')?.textContent,
    ).toContain('Informe de 1 a 2.');
  });

  it('editar um subcampo do grupo descarta só a recusa dele e preserva a de outro subcampo e a de outra ocorrência', () => {
    const tela = prepararFamilia(cenario);
    aplicarRecusas(cenario, [
      recusaDeSubcampo('membro-1', 'RENDA', 'Renda acima do teto.'),
      recusaDeSubcampo('membro-1', 'PROFISSAO', 'Profissão não aceita.'),
      recusaDeSubcampo('membro-2', 'RENDA', 'Renda do segundo acima do teto.'),
    ]);

    digitarRenda(cenario, tela);

    expect(tela.textContent).not.toContain('Renda acima do teto.');
    expect(tela.textContent).toContain('Profissão não aceita.');
    expect(tela.textContent).toContain('Renda do segundo acima do teto.');
  });

  it('remover a ocorrência que a API recusou tira a marcação de erro da seção, e a mensagem não volta', () => {
    const tela = prepararFamilia(cenario);
    aplicarRecusas(cenario, [
      recusaDeSubcampo('membro-2', 'RENDA', 'Renda do segundo acima do teto.'),
    ]);
    expect(cenario.itemDoPasso('1').classList).toContain('is-error');

    cenario.clicar(cenario.botao('Remover Integrante 2'));
    expect(cenario.itemDoPasso('1').classList).not.toContain('is-error');

    cenario.clicar(cenario.botao('Acrescentar'));
    expect(cenario.itemDoPasso('1').classList).not.toContain('is-error');
    expect(tela.textContent).not.toContain('Renda do segundo acima do teto.');
  });

  it('editar um subcampo descarta a recusa do próprio grupo, como a de cardinalidade', () => {
    const tela = prepararFamilia(cenario);
    aplicarRecusas(cenario, [grupoRecusado('Quantidade de integrantes recusada.')]);
    expect(tela.textContent).toContain('Quantidade de integrantes recusada.');

    digitarRenda(cenario, tela);

    expect(tela.textContent).not.toContain('Quantidade de integrantes recusada.');
  });

  it('a recusa do servidor a um termo aparece no termo', () => {
    const tela = cenario.montar(FORMULARIO_COM_TERMO_DE_VERACIDADE);
    cenario.fixture.componentRef.setInput('errosDoServidor', [
      { campo: 'Inscricao:VERACIDADE', mensagem: 'Aceite a versão vigente do termo.' },
    ]);
    cenario.fixture.detectChanges();

    const alerta = tela.querySelector('.formulario-candidato__termo ui-alert');
    const caixa = tela.querySelector('.formulario-candidato__termo input');
    expect(alerta?.textContent).toContain('Aceite a versão vigente do termo.');
    expect(alerta?.querySelector('.alert--danger .alert__icon')?.textContent).toContain('!');
    expect(alerta?.querySelector('[role="alert"], [aria-live]')).toBeNull();
    expect(caixa?.getAttribute('aria-invalid')).toBe('true');
    expect(alerta?.querySelector('[id]')?.id).toBe(caixa?.getAttribute('aria-describedby'));
  });

  it('aceitar o termo recusado desfaz a recusa dele, citada pelo código nas regras', () => {
    const tela = cenario.montar(FORMULARIO_COM_TERMO_DE_VERACIDADE);
    cenario.fixture.componentRef.setInput('errosDoServidor', [
      { campo: 'Inscricao:VERACIDADE', mensagem: 'Aceite a versão vigente do termo.' },
    ]);
    cenario.fixture.detectChanges();

    cenario.clicar(tela.querySelector('[data-campo="Inscricao:VERACIDADE"] input') as HTMLElement);

    expect(tela.querySelector('.formulario-candidato__termo ui-alert')).toBeNull();
  });

  it('a recusa do servidor avisa no topo da seção que tem o campo recusado', () => {
    const tela = cenario.montar(FORMULARIO_DE_DUAS_SECOES, {
      errosDoServidor: [{ campo: 'EMAIL', mensagem: 'Recusado.' }],
    });

    expect(tela.querySelector('.formulario-candidato__secao ui-alert')?.textContent).toContain(
      'O servidor recusou 1 resposta desta seção',
    );
  });
});
