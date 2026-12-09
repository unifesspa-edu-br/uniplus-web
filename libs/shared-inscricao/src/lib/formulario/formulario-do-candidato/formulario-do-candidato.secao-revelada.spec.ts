import { CenarioDoFormularioDoCandidato } from './formulario-do-candidato.testing';
import {
  FORMULARIO_DE_DUAS_SECOES,
  apresentacaoDaPagina,
  campoApresentado,
  itemDasRegras,
} from './formularios-de-exemplo.testing';

describe('pendência em seção revelada', () => {
  it('encontra a seção que aparece ao concluir a seção anterior', async () => {
    const cenario = CenarioDoFormularioDoCandidato.preparar();
    const tela = cenario.montar({
      ...FORMULARIO_DE_DUAS_SECOES,
      coleta: {
        itens: [
          campoApresentado('TEM_BOLSA', 'Tem bolsa', 'TEXTO'),
          campoApresentado('JUSTIFICATIVA', 'Justificativa', 'TEXTO', { ordem: 1 }),
        ],
        grupos: [],
      },
      regras: {
        paginas: [
          {
            codigo: 'Inscricao:CONTATO',
            itens: [itemDasRegras('TEM_BOLSA', { obrigatoriedade: { tipo: 'NUNCA' } })],
          },
          {
            codigo: 'Inscricao:NOME',
            exibicao: [[{ dado: 'BOLSISTA', operador: 'IGUAL', valor: false }]],
            itens: [itemDasRegras('JUSTIFICATIVA')],
          },
        ],
        derivacoes: [
          {
            dadoCodigo: 'BOLSISTA',
            booleano: true,
            regras: [{ quando: [[{ dado: 'TEM_BOLSA', operador: 'IGUAL', valor: 'SIM' }]] }],
          },
        ],
      },
    });
    expect(tela.textContent).not.toContain('Justificativa');
    cenario.fixture.componentInstance.conferencia.irAPrimeiraPendencia();
    cenario.fixture.detectChanges();
    await cenario.fixture.whenStable();
    expect(document.activeElement).toBe(tela.querySelector('[data-campo="JUSTIFICATIVA"] input'));
    expect(tela.textContent).toContain('Há 1 item a corrigir');
  });

  it('encontra a pendência que aparece numa seção já conferida, antes de outra com pendência', () => {
    const cenario = CenarioDoFormularioDoCandidato.preparar();
    const tela = cenario.montar({
      ...FORMULARIO_DE_DUAS_SECOES,
      paginas: [
        ...FORMULARIO_DE_DUAS_SECOES.paginas,
        {
          codigo: 'FINAL',
          codigoNasRegras: 'Inscricao:FINAL',
          ordem: 2,
          tipo: { codigo: 'SECAO' },
          apresentacao: apresentacaoDaPagina('Final'),
        },
      ],
      coleta: {
        itens: [
          campoApresentado('JUSTIFICATIVA', 'Justificativa', 'TEXTO'),
          campoApresentado('TEM_BOLSA', 'Tem bolsa', 'TEXTO', { ordem: 1 }),
          campoApresentado('OBSERVACAO', 'Observação', 'TEXTO', { ordem: 2 }),
        ],
        grupos: [],
      },
      regras: {
        paginas: [
          {
            codigo: 'Inscricao:CONTATO',
            exibicao: [[{ dado: 'BOLSISTA', operador: 'IGUAL', valor: false }]],
            itens: [itemDasRegras('JUSTIFICATIVA')],
          },
          {
            codigo: 'Inscricao:NOME',
            itens: [itemDasRegras('TEM_BOLSA', { obrigatoriedade: { tipo: 'NUNCA' } })],
          },
          { codigo: 'Inscricao:FINAL', itens: [itemDasRegras('OBSERVACAO')] },
        ],
        derivacoes: [
          {
            dadoCodigo: 'BOLSISTA',
            booleano: true,
            regras: [{ quando: [[{ dado: 'TEM_BOLSA', operador: 'IGUAL', valor: 'SIM' }]] }],
          },
        ],
      },
    });
    expect(tela.textContent).not.toContain('Justificativa');

    cenario.fixture.componentInstance.conferencia.irAPrimeiraPendencia();
    cenario.fixture.detectChanges();

    expect(tela.querySelector('[data-campo="JUSTIFICATIVA"]')).not.toBeNull();
    expect(tela.querySelector('[data-campo="OBSERVACAO"]')).toBeNull();
  });
});
