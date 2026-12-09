import { CenarioDoFormularioDoCandidato } from './formulario-do-candidato.testing';
import {
  FORMULARIO_DE_DUAS_SECOES,
  campoApresentado,
  itemDasRegras,
} from './formularios-de-exemplo.testing';

describe('foco na primeira pendência', () => {
  it('não volta ao campo pendente numa renderização posterior, depois de a pessoa mover o foco', async () => {
    const cenario = CenarioDoFormularioDoCandidato.preparar();
    const tela = cenario.montar({
      ...FORMULARIO_DE_DUAS_SECOES,
      coleta: { itens: [campoApresentado('TEL', 'Telefone', 'TEXTO')], grupos: [] },
      regras: {
        paginas: [{ codigo: 'Inscricao:CONTATO', itens: [itemDasRegras('TEL')] }],
        derivacoes: [],
      },
    });
    cenario.fixture.componentInstance.conferencia.irAPrimeiraPendencia();
    expect(document.activeElement).toBe(tela.querySelector('[data-campo="TEL"] input'));
    const outroControle = document.createElement('button');
    tela.append(outroControle);
    outroControle.focus();

    cenario.fixture.detectChanges();
    await cenario.fixture.whenStable();

    expect(document.activeElement).toBe(outroControle);
  });
});
