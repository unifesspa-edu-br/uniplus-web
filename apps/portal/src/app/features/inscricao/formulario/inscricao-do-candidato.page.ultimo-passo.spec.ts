import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { OperadorCodigo, SituacaoInscricaoCodigo } from '@uniplus/shared-data/selecao';
import { FORMULARIO_DE_INSCRICAO_MOCK, comFormulario } from './inscricao-do-candidato.testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  botao,
  campoDe,
  CenarioDaInscricao,
  DIREITO,
  MEDICINA,
  inscricao,
  passos,
  problema,
  RESPONDIDA,
} from './inscricao-do-candidato.page.testing';

describe('ações no último passo', () => {
  let cenario: CenarioDaInscricao;
  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
  });
  afterEach(() => cenario.encerrar());

  it('mantém o botão após um envio sem resposta', async () => {
    cenario.servico.inscricao = inscricao(RESPONDIDA);
    const tela = await cenario.abrir();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate');
    expect(botao(tela, 'Enviar inscrição')).toBeUndefined();
    await cenario.irAoUltimoPasso(tela);
    expect(botao(tela, 'Enviar inscrição')).toBeDefined();
    cenario.servico.recusaDoEnvio = problema(0, 'uniplus.teste');
    await cenario.clicar(botao(tela, 'Enviar inscrição'));
    expect(navegar).not.toHaveBeenCalled();
    expect(botao(tela, 'Enviar inscrição')).toBeDefined();
  });

  it('mantém as ações de rascunho ao voltar e avançar, preservando a resposta', async () => {
    cenario.servico.inscricao = inscricao(RESPONDIDA);
    const tela = await cenario.abrir();
    const valor = campoDe(tela, 'NOME').value;
    expect(botao(tela, 'Salvar rascunho')).toBeDefined();
    expect(botao(tela, 'Salvar rascunho e sair')).toBeDefined();
    for (const passo of passos(tela)) {
      await cenario.clicar(passo);
      expect(botao(tela, 'Salvar rascunho')).toBeDefined();
      expect(botao(tela, 'Salvar rascunho e sair')).toBeDefined();
    }
    await cenario.clicar(passos(tela)[0]);
    expect(botao(tela, 'Enviar inscrição')).toBeUndefined();
    expect(campoDe(tela, 'NOME').value).toBe(valor);
    await cenario.irAoUltimoPasso(tela);
    expect(botao(tela, 'Enviar inscrição')).toBeDefined();
  });

  it('não oferece envio no passo de escolha de curso', async () => {
    cenario.servico.ofertas = [MEDICINA, DIREITO];
    const tela = await cenario.abrir();
    expect(tela.querySelector('#inscricao-oferta')).not.toBeNull();
    expect(botao(tela, 'Enviar inscrição')).toBeUndefined();
    expect(botao(tela, 'Salvar rascunho')).toBeDefined();
    expect(botao(tela, 'Salvar rascunho e sair')).toBeDefined();
  });

  it('esconde o envio quando uma resposta revela uma seção posterior', async () => {
    const base = FORMULARIO_DE_INSCRICAO_MOCK.formulario;
    const paginas = base.paginas.slice(0, 2);
    const regras = base.regras.paginas.map((pagina, i) =>
      i === 1
        ? {
            ...pagina,
            exibicao: [[{ dado: 'NOME', operador: OperadorCodigo.IGUAL, valor: 'Ana Silva' }]],
          }
        : pagina,
    );
    cenario.servico.formularios = [
      comFormulario(FORMULARIO_DE_INSCRICAO_MOCK, {
        paginas,
        termos: [],
        regras: { ...base.regras, paginas: regras, termos: [] },
      }),
    ];
    cenario.servico.inscricao = inscricao(RESPONDIDA);
    const tela = await cenario.abrir();
    await cenario.irAoUltimoPasso(tela);
    expect(botao(tela, 'Enviar inscrição')).toBeDefined();
    const nome = campoDe(tela, 'NOME');
    nome.value = 'Ana Silva';
    nome.dispatchEvent(new Event('input', { bubbles: true }));
    await cenario.atenderOFormulario();
    expect(botao(tela, 'Enviar inscrição')).toBeUndefined();
  });

  it('na correção oculta a seção de ações e os rascunhos fora do último passo', async () => {
    cenario.servico.inscricao = inscricao({
      ...RESPONDIDA,
      situacao: { codigo: SituacaoInscricaoCodigo.ENVIADA, rotulo: 'Enviada' },
    });
    const tela = await cenario.abrir();
    expect(tela.querySelector('.inscricao-fechamento')?.hasAttribute('hidden')).toBe(true);
    expect(botao(tela, 'Salvar rascunho')).toBeUndefined();
    expect(botao(tela, 'Salvar rascunho e sair')).toBeUndefined();
    await cenario.irAoUltimoPasso(tela);
    expect(botao(tela, 'Reenviar inscrição')).toBeDefined();
  });

  it('ao enviar com pendência leva o foco ao campo', async () => {
    cenario.servico.inscricao = inscricao({ ...RESPONDIDA, aceites: [] });
    const tela = await cenario.abrir();
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));
    expect(cenario.servico.enviados).toEqual([]);
    expect(document.activeElement).toBe(
      tela.querySelector('[data-campo="Inscricao:VERACIDADE"] input[type="checkbox"]'),
    );
  });
});
