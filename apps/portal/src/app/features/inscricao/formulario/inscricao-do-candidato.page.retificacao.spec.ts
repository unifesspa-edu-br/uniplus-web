import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { of } from 'rxjs';
import { FORMULARIO_DE_INSCRICAO_MOCK, comFormulario } from './inscricao-do-candidato.testing';
import {
  CenarioDaInscricao,
  DIREITO,
  MEDICINA,
  botao,
  campoDe,
  inscricao,
  problema,
  RESPONDIDA,
} from './inscricao-do-candidato.page.testing';

describe('retificação durante a inscrição', () => {
  let cenario: CenarioDaInscricao;
  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
  });
  afterEach(() => cenario.encerrar());

  it('salva com a nova revisão sem a pergunta retirada nem aceite do termo alterado', async () => {
    cenario.servico.inscricao = inscricao({ respostas: RESPONDIDA.respostas });
    const tela = await cenario.abrir();
    campoDe(tela, 'NOME').value = 'Resposta retirada';
    campoDe(tela, 'NOME').dispatchEvent(new Event('input'));
    const secoes = tela.querySelectorAll<HTMLButtonElement>(
      'nav[aria-label="Seções do formulário"] button',
    );
    await cenario.clicar(secoes[secoes.length - 1]);
    const termo = tela.querySelector<HTMLInputElement>(
      '[data-campo="Inscricao:VERACIDADE"] input[type="checkbox"]',
    );
    expect(termo).not.toBeNull();
    await cenario.clicar(termo as HTMLInputElement);
    expect(termo?.checked).toBe(true);
    const formulario = FORMULARIO_DE_INSCRICAO_MOCK.formulario;
    cenario.servico.formularios = [
      comFormulario(FORMULARIO_DE_INSCRICAO_MOCK, {
        coleta: {
          ...formulario.coleta,
          itens: formulario.coleta.itens.filter((item) => item.dadoCodigo !== 'NOME'),
        },
        termos: formulario.termos.map((item) => ({ ...item, versaoId: 'nova-versao' })),
      }),
    ];
    cenario.servico.inscricao = inscricao({ eTag: '"nova"', versaoFormularioId: 'versao-2' });
    const salvar = cenario.servico.salvar;
    cenario.servico.salvar = () =>
      of(problema(412, 'uniplus.selecao.inscricao.precondicao_falhou'));
    await cenario.clicar(botao(tela, 'Salvar rascunho'));
    expect(tela.textContent).toContain('formulário mudou');
    const chamada = vi.fn(salvar);
    cenario.servico.salvar = chamada;
    await cenario.clicar(botao(tela, 'Salvar rascunho'));
    expect(chamada).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ aceites: [] }),
      '"nova"',
    );
    expect(cenario.servico.salvos[0].respostas).not.toHaveProperty('NOME');
  });
  it('informa o curso adotado quando a retificação deixa uma oferta', async () => {
    cenario.servico.ofertas = [MEDICINA, DIREITO];
    const tela = await cenario.abrir();
    const selecao = tela.querySelector<HTMLSelectElement>('select');
    if (!selecao) throw new Error('Seleção de curso não encontrada');
    selecao.value = DIREITO.id;
    selecao.dispatchEvent(new Event('change'));
    cenario.servico.ofertas = [MEDICINA];
    cenario.servico.inscricao = inscricao({ eTag: '"nova"', versaoFormularioId: 'versao-2' });
    cenario.servico.salvar = () =>
      of(problema(412, 'uniplus.selecao.inscricao.precondicao_falhou'));
    await cenario.clicar(botao(tela, 'Salvar rascunho'));
    const aviso = tela.querySelector('ui-alert[heading="A inscrição foi atualizada"]');
    expect(aviso?.textContent).toContain(MEDICINA.nome);
    expect(aviso?.textContent).toContain('foi selecionado para você');
    expect(aviso?.querySelector('button')).toBeNull();
  });
});
