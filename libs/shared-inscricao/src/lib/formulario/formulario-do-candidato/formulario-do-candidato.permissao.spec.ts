import { TestBed } from '@angular/core/testing';
import axe from 'axe-core';
import { beforeEach, describe, expect, it } from 'vitest';

import { NomesDeMunicipios } from '@uniplus/shared-ui/components';

import { CenarioDoFormularioDoCandidato } from './formulario-do-candidato.testing';
import {
  CODIGO_DA_SECAO_DE_DADOS,
  FORMULARIO_COM_TERMOS_OBRIGATORIOS_E_OPCIONAL,
  FORMULARIO_DE_ENDERECO_COM_ALDEIA,
  FORMULARIO_DE_ENDERECO_RESIDENCIAL,
  campoApresentado,
  itemDasRegras,
} from './formularios-de-exemplo.testing';
import { PermissaoDeEdicao } from './permissao-de-edicao';

const MOTIVO = 'Seu cadastro está em análise.';

const CAMPOS = [
  campoApresentado('EMAIL', 'E-mail', 'TEXTO', { pedirConfirmacao: true }),
  campoApresentado('TELEFONE', 'Telefone', 'TEXTO', { formato: 'TELEFONE', ordem: 1 }),
  campoApresentado('TIPO_ENDERECO', 'Tipo de endereço', 'ESCOLHA_UNICA', {
    ordem: 2,
    valoresSelecionaveis: [{ codigo: 'ALDEIA', descricao: 'Aldeia', ordem: 0 }],
  }),
  campoApresentado('PCD', 'Pessoa com deficiência', 'SIM_OU_NAO', { ordem: 3 }),
  campoApresentado('MUNICIPIO', 'Município de nascimento', 'MUNICIPIO', { ordem: 4 }),
  campoApresentado('PROFISSAO', 'Profissão', 'TEXTO', { ordem: 5 }),
];

const FORMULARIO = {
  ...FORMULARIO_DE_ENDERECO_COM_ALDEIA,
  coleta: { itens: CAMPOS, grupos: [] },
  regras: {
    paginas: [
      {
        codigo: CODIGO_DA_SECAO_DE_DADOS,
        itens: CAMPOS.map(({ dadoCodigo }) =>
          itemDasRegras(dadoCodigo, dadoCodigo === 'TIPO_ENDERECO' ? { oferta: ['ALDEIA'] } : {}),
        ),
      },
    ],
  },
};

const RESPOSTAS = {
  EMAIL: 'pessoa@exemplo.test',
  TELEFONE: '94900000000',
  TIPO_ENDERECO: 'ALDEIA',
  PCD: false,
  MUNICIPIO: '1504208',
  PROFISSAO: 'Pescadora',
};

const permissao = (pedidos: string[] = [], motivo: string | null = MOTIVO): PermissaoDeEdicao =>
  new PermissaoDeEdicao(new Set(pedidos), motivo);

describe('formulário com permissão de edição', () => {
  let cenario: CenarioDoFormularioDoCandidato;

  beforeEach(() => {
    cenario = CenarioDoFormularioDoCandidato.preparar();
  });

  const montar = (entradas: Readonly<Record<string, unknown>> = {}, respostas = RESPOSTAS) =>
    cenario.montar(FORMULARIO, { inicial: { respostas }, ...entradas });
  const campo = (codigo: string) =>
    cenario.tela.querySelector(`[data-campo="${codigo}"]`) as HTMLElement;
  const textos = (ids: string | null) =>
    (ids ?? '')
      .split(' ')
      .filter(Boolean)
      .map((id) => cenario.tela.querySelector(`[id="${id}"]`)?.textContent?.trim());

  it('sem a permissão, tudo se edita e nada é acrescentado à tela', () => {
    const tela = montar();

    const controles = (codigo: string) => [
      ...campo(codigo).querySelectorAll('input, select, textarea'),
    ];
    const semControle = CAMPOS.filter(({ dadoCodigo }) => controles(dadoCodigo).length === 0);
    const travados = CAMPOS.flatMap(({ dadoCodigo }) => controles(dadoCodigo)).filter((controle) =>
      controle.matches(':disabled, [readonly]'),
    );
    expect(semControle).toEqual([]);
    expect(travados).toEqual([]);
    // O e-mail tem a resposta e a confirmação.
    expect(controles('EMAIL')).toHaveLength(2);
    expect(tela.textContent).not.toContain('Só para leitura.');
    expect(tela.textContent).not.toContain('Correção pedida');
    expect(tela.querySelector('ui-alert')).toBeNull();
  });

  it('mostra o motivo uma só vez na seção', () => {
    const tela = montar({ permissao: permissao() });

    const alertas = [...tela.querySelectorAll('ui-alert')].map((a) => a.textContent?.trim());
    expect(alertas).toHaveLength(1);
    expect(alertas[0]).toContain(MOTIVO);
  });

  it('o item não pedido vira texto, num grupo rotulado que recebe o foco', () => {
    montar({ permissao: permissao() });
    const profissao = campo('PROFISSAO');

    expect(profissao.querySelector('input, select, textarea, button')).toBeNull();
    expect(profissao.getAttribute('role')).toBe('group');
    expect(profissao.getAttribute('tabindex')).toBe('-1');
    expect(textos(profissao.getAttribute('aria-labelledby'))).toEqual(['Profissão']);
    expect(textos(profissao.getAttribute('aria-describedby'))).toEqual([
      'Só para leitura.',
      'Pescadora',
    ]);
  });

  it.each([
    ['TELEFONE', '(94) 90000-0000'],
    ['TIPO_ENDERECO', 'Aldeia'],
    ['PCD', 'Não'],
  ])('mostra a resposta de %s como se lê', (codigo, esperado) => {
    montar({ permissao: permissao() });

    expect(campo(codigo).querySelector('p')?.textContent).toBe(esperado);
  });

  it('o item sem resposta segue como pendência, sem mandar responder', () => {
    montar({ permissao: permissao() }, { ...RESPOSTAS, PROFISSAO: '' });

    cenario.fixture.componentInstance.conferencia.irAPrimeiraPendencia();
    cenario.fixture.detectChanges();

    expect(campo('PROFISSAO').querySelector('p')?.textContent).toBe('Sem resposta');
    expect(campo('PROFISSAO').textContent).not.toContain('Responda este campo.');
    expect(document.activeElement).toBe(campo('PROFISSAO'));
    const itens = cenario.fixture.componentInstance.pendenciasPorSecao()[0].itens;
    expect(itens.map((i) => i.rotulo)).toEqual(['Profissão']);
  });

  it('o termo sem aceite, só para leitura, não manda aceitar', () => {
    const tela = cenario.montar(FORMULARIO_COM_TERMOS_OBRIGATORIOS_E_OPCIONAL, {
      permissao: permissao(),
    });

    cenario.fixture.componentInstance.conferencia.irAPrimeiraPendencia();
    cenario.fixture.detectChanges();

    expect(tela.textContent).not.toContain('Aceite o termo para concluir.');
    expect(tela.querySelector('.formulario-candidato__termo--pendente')).toBeNull();
  });

  it('mostra o município pelo nome gravado no envio', () => {
    montar({
      permissao: permissao(),
      municipiosGravados: { MUNICIPIO: { codigo: '1504208', rotulo: 'Marabá' } },
    });

    expect(campo('MUNICIPIO').querySelector('p')?.textContent).toBe('Marabá (PA)');
  });

  it('sem nome gravado, mostra o nome que a sessão conhece, e não o código', () => {
    TestBed.inject(NomesDeMunicipios).lembrar([
      { codigoIbge: '1504208', nome: 'Marabá', uf: 'PA' },
    ]);
    montar({ permissao: permissao() });

    expect(campo('MUNICIPIO').querySelector('p')?.textContent).toBe('Marabá (PA)');
  });

  it('o item pedido continua editável, com o destaque na descrição do controle', () => {
    montar({ permissao: permissao(['PROFISSAO']) });
    const entrada = campo('PROFISSAO').querySelector('input') as HTMLInputElement;

    expect(textos(entrada.getAttribute('aria-describedby'))).toEqual(['Correção pedida']);
    expect(campo('PROFISSAO').textContent).not.toContain('Só para leitura.');
    expect(campo('TELEFONE').querySelector('input')).toBeNull();
    expect(campo('TELEFONE').textContent).not.toContain('Correção pedida');
  });

  it('sem motivo, tudo se edita e só o pedido é destacado', () => {
    const tela = montar({ permissao: permissao(['PROFISSAO'], null) });

    expect(tela.textContent).not.toContain('Só para leitura.');
    expect(tela.querySelector('ui-alert')).toBeNull();
    expect(campo('TELEFONE').querySelector('input')).not.toBeNull();
    expect(campo('TELEFONE').textContent).not.toContain('Correção pedida');
    expect(campo('PROFISSAO').textContent).toContain('Correção pedida');
  });

  it('a resposta fixa continua como está, sem segunda dica', () => {
    montar({
      permissao: permissao(),
      respostasFixas: { PROFISSAO: { valor: 'Pescadora', exibicao: 'Pescadora' } },
    });

    expect(campo('PROFISSAO').querySelector('input')?.readOnly).toBe(true);
    expect(campo('PROFISSAO').textContent).toContain('Este dado não pode ser alterado aqui.');
    expect(campo('PROFISSAO').textContent).not.toContain('Só para leitura.');
  });

  it('a confirmação do item só para leitura não é cobrada', () => {
    const tela = montar({ permissao: permissao() });

    expect(tela.querySelector('input[id$="-confirmacao"]')).toBeNull();
    expect(cenario.fixture.componentInstance.pendenciasPorSecao()).toEqual([]);
  });

  it('a confirmação do item pedido continua cobrada', () => {
    const tela = montar({ permissao: permissao(['EMAIL']) });

    expect(tela.querySelector('input[id$="-confirmacao"]')).not.toBeNull();
    const itens = cenario.fixture.componentInstance.pendenciasPorSecao()[0].itens;
    expect(itens.map((i) => i.rotulo)).toEqual(['Confirme E-mail']);
  });

  it('a recusa de uma parte do endereço aparece junto do endereço em leitura', () => {
    const tela = cenario.montar(FORMULARIO_DE_ENDERECO_RESIDENCIAL, {
      permissao: permissao(),
      inicial: {
        respostas: {
          ENDERECO_RESIDENCIAL: {
            cep: '68507590',
            logradouro: 'Folha 31',
            bairro: 'Nova Marabá',
          },
        },
      },
      errosDoServidor: [{ campo: 'ENDERECO_RESIDENCIAL.bairro', mensagem: 'Confira o bairro.' }],
    });
    const endereco = tela.querySelector('[data-campo="ENDERECO_RESIDENCIAL"]') as HTMLElement;

    expect(endereco.querySelector('ui-endereco-geo')).toBeNull();
    expect(endereco.querySelector('p')?.textContent).toBe('Folha 31 — Nova Marabá — CEP 68507590');
    expect(endereco.querySelector('.field__error')?.textContent?.trim()).toBe('Confira o bairro.');
  });

  it('o termo só para leitura diz se foi aceito, sem caixa de marcação', () => {
    const tela = cenario.montar(FORMULARIO_COM_TERMOS_OBRIGATORIOS_E_OPCIONAL, {
      permissao: permissao(),
      termosAceitosIniciais: ['VERACIDADE', 'LGPD'],
    });
    const termos = [...tela.querySelectorAll<HTMLElement>('.formulario-candidato__termo')];

    expect(tela.querySelector('input[type="checkbox"]')).toBeNull();
    expect(termos.map((t) => textos(t.getAttribute('aria-describedby')))).toEqual([
      ['Só para leitura.', 'Aceito'],
      ['Só para leitura.', 'Aceito'],
      ['Só para leitura.', 'Não aceito'],
    ]);
    expect(termos.map((t) => t.getAttribute('tabindex'))).toEqual(['-1', '-1', '-1']);
  });

  it('a recusa do termo só para leitura entra na descrição dele', () => {
    const tela = cenario.montar(FORMULARIO_COM_TERMOS_OBRIGATORIOS_E_OPCIONAL, {
      permissao: permissao(),
      termosAceitosIniciais: ['VERACIDADE'],
      errosDoServidor: [{ campo: 'Inscricao:VERACIDADE', mensagem: 'Termo recusado.' }],
    });
    const termo = tela.querySelector('[data-campo="Inscricao:VERACIDADE"]') as HTMLElement;

    expect(textos(termo.getAttribute('aria-describedby'))).toEqual([
      'Só para leitura.',
      'Aceito',
      'Termo recusado.',
    ]);
  });

  it('sem a permissão, o termo continua com a caixa de marcação', () => {
    const tela = cenario.montar(FORMULARIO_COM_TERMOS_OBRIGATORIOS_E_OPCIONAL);
    const termo = tela.querySelector('.formulario-candidato__termo') as HTMLElement;

    expect(tela.querySelectorAll('input[type="checkbox"]')).toHaveLength(3);
    expect(termo.getAttribute('tabindex')).toBeNull();
    expect(termo.getAttribute('aria-describedby')).toBeNull();
  });

  it('não apresenta violação de acessibilidade com itens em leitura e pedidos', async () => {
    const tela = montar({ permissao: permissao(['PROFISSAO', 'EMAIL']) });

    // O contraste depende dos estilos globais do design system, que o teste de unidade não carrega.
    const resultado = await axe.run(tela, {
      runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
      rules: { 'color-contrast': { enabled: false } },
    });

    expect(resultado.violations.map((v) => v.id)).toEqual([]);
  });
});
