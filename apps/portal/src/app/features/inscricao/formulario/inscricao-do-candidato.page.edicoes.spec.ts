import { FORMULARIO_ACADEMICO, RESPONDIDA_NOS_DOIS } from './formularios-da-inscricao.testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { of } from 'rxjs';
import { TipoDeCampoCodigo } from '@uniplus/shared-data/selecao';
import { HttpHeaders } from '@angular/common/http';
import { apiFailure } from '@uniplus/shared-core/http';
import {
  campoColetado,
  comCampoColetado,
  FORMULARIO_DE_INSCRICAO_MOCK,
} from './inscricao-do-candidato.testing';
import {
  botao,
  botaoDeEnvio,
  CenarioDaInscricao,
  inscricao,
  RESPONDIDA,
} from './inscricao-do-candidato.page.testing';

const edicoes = {
  ...campoColetado('EDICOES_DO_ENEM', 'Edições do ENEM', TipoDeCampoCodigo.ESCOLHA_MULTIPLA),
  valoresSelecionaveis: [
    { codigo: '2024', descricao: 'Edição 2024', ordem: 0 },
    { codigo: '2025', descricao: 'Edição 2025', ordem: 1 },
  ],
  quantidadeMinimaDeEscolhas: 1,
  quantidadeMaximaDeEscolhas: 1,
};

const duasEdicoes = { ...edicoes, quantidadeMaximaDeEscolhas: 2 };
const erros = [
  {
    field: 'EDICOES_DO_ENEM[0]',
    code: 'uniplus.selecao.inscricao.opcao_nao_permitida',
    message: 'Primeira edição não permitida.',
  },
  {
    field: 'EDICOES_DO_ENEM[1]',
    code: 'uniplus.selecao.inscricao.valor_repetido',
    message: 'Segunda edição repetida.',
  },
  {
    field: 'EDICOES_DO_ENEM',
    code: 'uniplus.selecao.inscricao.quantidade_acima_do_maximo',
    message: 'Quantidade acima do máximo.',
  },
];

function prepararRecusa(cenario: CenarioDaInscricao): void {
  cenario.servico.formularios = [comCampoColetado(FORMULARIO_DE_INSCRICAO_MOCK, duasEdicoes)];
  cenario.servico.inscricao = inscricao({
    ...RESPONDIDA,
    respostas: { ...RESPONDIDA.respostas, EDICOES_DO_ENEM: ['2024', '2025'] },
  });
  cenario.servico.recusaDoEnvio = apiFailure(
    {
      type: 'about:blank',
      title: 'Recusada',
      status: 422,
      code: erros[0].code,
      traceId: '',
      errors: erros,
    },
    422,
    new HttpHeaders(),
  );
}

function conferirDescricao(tela: HTMLElement, controle: HTMLInputElement): void {
  expect(document.activeElement).toBe(controle);
  expect(controle.getAttribute('aria-invalid')).toBe('true');
  const descricao = controle
    .getAttribute('aria-describedby')
    ?.split(' ')
    .map((id) => tela.querySelector(`#${id}`)?.textContent)
    .join(' ');
  expect(descricao).toContain('Primeira edição não permitida.');
  expect(descricao).toContain('Segunda edição repetida.');
  expect(descricao).toContain('Quantidade acima do máximo.');
}

describe('edições do ENEM na inscrição', () => {
  let cenario: CenarioDaInscricao;
  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
    cenario.servico.formularios = [comCampoColetado(FORMULARIO_DE_INSCRICAO_MOCK, edicoes)];
    cenario.servico.inscricao = inscricao(RESPONDIDA);
  });
  afterEach(() => cenario.encerrar());

  it('salva uma escolha em lista e envia a mesma resposta', async () => {
    const tela = await cenario.abrir();
    const campo = tela.querySelector('[data-campo="EDICOES_DO_ENEM"]') as HTMLElement;
    expect(campo.textContent).toContain('Edição 2024');
    expect(campo.textContent).toContain('Edição 2025');
    await cenario.clicar(campo.querySelector('input[type="checkbox"]') as HTMLElement);
    await cenario.clicar(botao(tela, 'Salvar rascunho'));
    expect(cenario.servico.salvos[0].respostas?.['EDICOES_DO_ENEM']).toEqual(['2024']);
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));
    expect(cenario.servico.enviados[0].respostas?.['EDICOES_DO_ENEM']).toEqual(['2024']);
  });

  it('salva sem escolha, mas não permite enviar', async () => {
    const tela = await cenario.abrir();
    await cenario.clicar(botao(tela, 'Salvar rascunho'));
    expect(cenario.servico.salvos).toHaveLength(1);
    await cenario.irAoUltimoPasso(tela);
    expect(cenario.servico.enviados).toHaveLength(0);
    expect(tela.querySelector('#inscricao-pendencias-titulo')).not.toBeNull();
    expect(document.activeElement).toBe(tela.querySelector('[data-campo="EDICOES_DO_ENEM"] input'));
  });

  it('ao enviar sem edição em outro formulário, foca a escolha sem enviar', async () => {
    cenario.servico.formularios = [...cenario.servico.formularios, FORMULARIO_ACADEMICO];
    cenario.servico.inscricao = inscricao(RESPONDIDA_NOS_DOIS);
    const tela = await cenario.abrir();
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botaoDeEnvio(tela));
    expect(cenario.servico.enviados).toHaveLength(0);
    const campo = tela.querySelector('[data-campo="EDICOES_DO_ENEM"]');
    expect(document.activeElement).toBe(campo?.querySelector('input'));
    expect(campo?.querySelector('.field__error')?.textContent?.trim()).toBeTruthy();
  });

  it('mostra na revisão os rótulos da versão da inscrição', async () => {
    prepararRecusa(cenario);
    const tela = await cenario.abrir();
    await cenario.irAoPasso(tela, 'Revisão e aceite');
    const revisao = tela.querySelector('.formulario-candidato__resumo');
    expect(tela.textContent).toContain('Edição 2024, Edição 2025');
    expect(revisao).not.toBeNull();
  });

  it('apresenta juntas as recusas indexadas e a de quantidade, com foco e descrição', async () => {
    prepararRecusa(cenario);
    const tela = await cenario.abrir();
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));
    const campo = tela.querySelector('[data-campo="EDICOES_DO_ENEM"]') as HTMLElement;
    const controle = campo.querySelector('input') as HTMLInputElement;
    conferirDescricao(tela, controle);
    await cenario.clicar(controle);
    expect(campo.textContent).not.toContain('Primeira edição não permitida.');
    expect(campo.textContent).toContain('Segunda edição repetida.');
    expect(campo.textContent).not.toContain('Quantidade acima do máximo.');
  });

  it('corrige a recusa no rascunho e envia a escolha corrigida', async () => {
    prepararRecusa(cenario);
    const recusa = cenario.servico.recusaDoEnvio;
    if (!recusa || recusa.ok) throw new Error('Recusa não preparada');
    vi.spyOn(cenario.servico, 'salvar').mockReturnValueOnce(of(recusa));
    cenario.servico.recusaDoEnvio = null;
    const tela = await cenario.abrir();
    await cenario.clicar(botao(tela, 'Salvar rascunho'));
    const campo = tela.querySelector('[data-campo="EDICOES_DO_ENEM"]') as HTMLElement;
    expect(campo.textContent).toContain('Primeira edição não permitida.');
    const controles = campo.querySelectorAll<HTMLInputElement>('input');
    await cenario.clicar(controles[0]);
    await cenario.clicar(controles[1]);
    await cenario.clicar(controles[0]);
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));
    expect(cenario.servico.enviados[0].respostas?.['EDICOES_DO_ENEM']).toEqual(['2024']);
  });
});
