import { CenarioDoFormularioDoCandidato } from './formulario-do-candidato.testing';
import {
  CODIGO_DA_SECAO_DE_DADOS,
  FORMULARIO_DE_ENDERECO_COM_ALDEIA,
  campoApresentado,
  itemDasRegras,
} from './formularios-de-exemplo.testing';

const campo = campoApresentado('MOTIVO', 'Motivo', 'TEXTO', { formato: 'LIVRE' });
const formulario = {
  ...FORMULARIO_DE_ENDERECO_COM_ALDEIA,
  coleta: { itens: [campo], grupos: [] },
  regras: {
    paginas: [
      {
        codigo: CODIGO_DA_SECAO_DE_DADOS,
        itens: [
          itemDasRegras('MOTIVO', { restricoes: [{ tipo: 'TAMANHO_TEXTO' as const, maximo: 10 }] }),
        ],
      },
    ],
  },
};

describe('texto livre em várias linhas', () => {
  it('mantém o campo de uma linha quando não se pede outra apresentação', () => {
    const cenario = CenarioDoFormularioDoCandidato.preparar();
    const tela = cenario.montar(formulario);
    expect(tela.querySelector('textarea')).toBeNull();
    expect(tela.querySelector('input')).not.toBeNull();
  });
  it('conserva parágrafos e informa os caracteres restantes', () => {
    const cenario = CenarioDoFormularioDoCandidato.preparar();
    const tela = cenario.montar(formulario, { apresentacaoDoTextoLivre: 'varias-linhas' });
    const area = tela.querySelector('textarea') as HTMLTextAreaElement;
    area.value = 'Um\n\nDois';
    area.dispatchEvent(new Event('input'));
    cenario.fixture.detectChanges();
    expect(cenario.respostasDaUltimaSimulacao()['MOTIVO']).toBe('Um\n\nDois');
    expect(tela.querySelector('[id$="-restantes"]')?.textContent).toContain('2 de 10');
    expect(area.getAttribute('aria-describedby')).toContain('-restantes');
  });
});
