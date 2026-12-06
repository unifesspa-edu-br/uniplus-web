import { escolherCurso } from './campo-de-curso.page.testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { of } from 'rxjs';
import { LeituraDaInscricao } from './leitura-da-inscricao';
import { formularioComGrupo } from './recusa-de-grupo.page.testing';
import { FORMULARIO_DE_INSCRICAO_MOCK } from './inscricao-do-candidato.testing';
import {
  CenarioDaInscricao,
  DIREITO,
  MEDICINA,
  RESPONDIDA,
  botao,
  campoDe,
  inscricao,
  problema,
} from './inscricao-do-candidato.page.testing';

describe('gravação seguida de conflito', () => {
  let cenario: CenarioDaInscricao;
  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
  });
  afterEach(() => cenario.encerrar());

  it('usa a gravação como base e conserva os dados da outra janela', async () => {
    cenario.servico.formularios = [formularioComGrupo()];
    cenario.servico.ofertas = [MEDICINA, DIREITO];
    const inicial = inscricao({
      respostas: { ...RESPONDIDA.respostas, NOME: 'Nome Inicial' },
      grupos: { FAMILIA: [{ id: 'um', respostas: { RENDA: 1 } }] },
      ofertaCursoId: DIREITO.id,
    });
    const salva = inscricao({
      eTag: '"salva"',
      respostas: { ...RESPONDIDA.respostas, NOME: 'Nome Salvo' },
      grupos: { FAMILIA: [{ id: 'um', respostas: { RENDA: 5 } }] },
      aceites: [aceite()],
      ofertaCursoId: MEDICINA.id,
    });
    cenario.servico.inscricao = inicial;
    const tela = await cenario.abrir();
    await escolherCurso(cenario.fixture, tela, MEDICINA.id);
    await cenario.irAoPasso(tela, 'Dados pessoais');
    campoDe(tela, 'NOME').value = 'Nome Salvo';
    campoDe(tela, 'NOME').dispatchEvent(new Event('input'));
    campoDe(tela, 'FAMILIA.um.RENDA').value = '5';
    campoDe(tela, 'FAMILIA.um.RENDA').dispatchEvent(new Event('input'));
    await cenario.irAoPasso(tela, 'Revisão e aceite');
    await cenario.clicar(
      tela.querySelector<HTMLInputElement>(
        '[data-campo="Inscricao:VERACIDADE"] input',
      ) as HTMLInputElement,
    );
    cenario.servico.inscricao = salva;
    await cenario.clicar(botao(tela, 'Salvar rascunho'));
    expect(cenario.servico.salvos[0]).toEqual(
      expect.objectContaining({
        respostas: expect.objectContaining({ NOME: 'Nome Salvo' }),
        grupos: salva.formulario.grupos,
        aceites: salva.formulario.aceites,
        ofertaCursoId: MEDICINA.id,
      }),
    );
    const leitura = cenario.fixture.debugElement.injector.get(LeituraDaInscricao);
    expect(leitura.baseDaComparacao()?.inscricao.formulario.respostas['NOME']).toBe('Nome Salvo');
    const outra = inscricao({
      eTag: '"outra"',
      respostas: { ...RESPONDIDA.respostas, NOME: 'Nome Alternativo' },
      grupos: { FAMILIA: [{ id: 'um', respostas: { RENDA: 2 } }] },
      aceites: [],
      ofertaCursoId: DIREITO.id,
    });
    cenario.servico.inscricao = outra;
    const salvar = cenario.servico.salvar;
    cenario.servico.salvar = () =>
      of(problema(412, 'uniplus.selecao.inscricao.precondicao_falhou'));
    await cenario.clicar(botao(tela, 'Salvar rascunho'));
    expect(leitura.baseDaComparacao()?.inscricao.formulario).toEqual(outra.formulario);
    await cenario.irAoPasso(tela, 'Dados pessoais');
    expect(campoDe(tela, 'NOME').value).toBe('Nome Alternativo');
    expect(leitura.resultadoDasEdicoes()?.divergentes).toEqual([]);
    cenario.servico.salvar = vi.fn(salvar);
    await cenario.clicar(botao(tela, 'Salvar rascunho'));
    expect(cenario.servico.salvar).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        respostas: expect.objectContaining({ NOME: 'Nome Alternativo' }),
        grupos: outra.formulario.grupos,
        aceites: outra.formulario.aceites,
        ofertaCursoId: DIREITO.id,
      }),
      '"outra"',
    );
  });
});

function aceite() {
  const termo = FORMULARIO_DE_INSCRICAO_MOCK.formulario.termos[0];
  return {
    formularioCodigo: 'INSCRICAO',
    codigo: 'VERACIDADE',
    versaoId: termo.versaoId,
    hashVersao: termo.conteudo.hashVersao,
  };
}
