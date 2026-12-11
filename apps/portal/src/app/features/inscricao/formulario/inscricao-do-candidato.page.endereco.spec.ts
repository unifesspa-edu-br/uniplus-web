import { FORMULARIO_ACADEMICO, RESPONDIDA_NOS_DOIS } from './formularios-da-inscricao.testing';
import { HttpHeaders } from '@angular/common/http';
import { apiFailure } from '@uniplus/shared-core/http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TipoDeCampoCodigo, TipoObrigatoriedadeCodigo } from '@uniplus/shared-data/selecao';
import {
  FORMULARIO_DE_INSCRICAO_MOCK,
  DADOS,
  campoColetado,
  comFormulario,
  item,
} from './inscricao-do-candidato.testing';
import {
  CenarioDaInscricao,
  botao,
  botaoDeEnvio,
  inscricao,
} from './inscricao-do-candidato.page.testing';

const endereco = {
  cep: '99999000',
  bairro: 'Bairro Modelo',
  logradouro: 'Rua Exemplo',
  numero: null,
  cidade: { codigoIbge: '9999999', nome: 'Cidade Modelo', uf: 'PA' },
  nivelResolucao: 'logradouro',
  origem: 'logradouro',
};

function prepararEndereco(cenario: CenarioDaInscricao): void {
  const formulario = FORMULARIO_DE_INSCRICAO_MOCK.formulario;
  cenario.servico.formularios = [
    comFormulario(FORMULARIO_DE_INSCRICAO_MOCK, {
      coleta: {
        ...formulario.coleta,
        itens: [campoColetado('ENDERECO', 'Endereço', TipoDeCampoCodigo.ENDERECO)],
      },
      regras: {
        ...formulario.regras,
        paginas: formulario.regras.paginas.map((pagina, i) =>
          i === 0 ? { ...pagina, itens: [item('ENDERECO')] } : pagina,
        ),
      },
    }),
  ];
  cenario.servico.inscricao = inscricao({
    respostas: { ENDERECO: endereco },
    ofertaCursoId: 'oferta-1',
    aceites: [
      { formularioCodigo: 'INSCRICAO', codigo: 'VERACIDADE', versaoId: 'v1', hashVersao: 'h1' },
    ],
  });
}

function campo(tela: HTMLElement, parte: string): HTMLInputElement {
  return tela.querySelector(`[data-parte="${parte}"]`) as HTMLInputElement;
}

function apagar(cenario: CenarioDaInscricao, tela: HTMLElement, parte: string): void {
  const input = campo(tela, parte);
  input.value = ' ';
  input.dispatchEvent(new Event('input'));
  cenario.fixture.detectChanges();
}

function falha(errors: { field: string; code: string; message: string }[]) {
  return apiFailure(
    {
      type: 'about:blank',
      title: 'Recusada',
      status: 422,
      code: 'uniplus.validacao',
      traceId: '',
      errors,
    },
    422,
    new HttpHeaders({ 'Content-Type': 'application/problem+json' }),
  );
}

function causaDaParte(parte: string, comSufixo: boolean, codigo = 'ENDERECO') {
  return {
    field: `${codigo}${comSufixo ? `.${parte}` : ''}`,
    code: `uniplus.selecao.inscricao.endereco_${parte}_obrigatorio`,
    message: `Recusa de ${parte}.`,
  };
}

function recusa(parte: string, comSufixo: boolean, codigo = 'ENDERECO') {
  return falha([causaDaParte(parte, comSufixo, codigo)]);
}

function conferirMensagem(tela: HTMLElement, parte: string, mensagem: string): void {
  const input = campo(tela, parte);
  expect(input.getAttribute('aria-invalid')).toBe('true');
  expect(tela.querySelector(`#${input.getAttribute('aria-describedby')}`)?.textContent).toContain(
    mensagem,
  );
}

function prepararGrupo(cenario: CenarioDaInscricao): void {
  const formulario = FORMULARIO_DE_INSCRICAO_MOCK.formulario;
  const ocorrencias = { minimo: 1, maximo: 2, incluiCandidato: false };
  cenario.servico.formularios = [
    comFormulario(FORMULARIO_DE_INSCRICAO_MOCK, {
      coleta: {
        itens: [],
        grupos: [
          {
            codigo: 'FAMILIA',
            ordem: 0,
            paginaCodigo: DADOS,
            rotulo: 'Integrante',
            ocorrencias,
            subitens: [campoColetado('ENDERECO', 'Endereço', TipoDeCampoCodigo.ENDERECO)],
          },
        ],
      },
      regras: {
        ...formulario.regras,
        paginas: formulario.regras.paginas.map((pagina, i) =>
          i === 0
            ? {
                ...pagina,
                itens: [],
                grupos: [
                  {
                    codigo: 'FAMILIA',
                    ocorrencias,
                    regras: {
                      exibicao: null,
                      obrigatoriedade: { tipo: TipoObrigatoriedadeCodigo.SEMPRE, predicado: null },
                    },
                    subitens: [item('ENDERECO')],
                  },
                ],
              }
            : { ...pagina, itens: [] },
        ),
      },
    }),
  ];
  cenario.servico.inscricao = inscricao({
    grupos: {
      FAMILIA: [
        { id: 'um', respostas: { ENDERECO: endereco } },
        { id: 'dois', respostas: { ENDERECO: endereco } },
      ],
    },
    ofertaCursoId: 'oferta-1',
    aceites: [
      { formularioCodigo: 'INSCRICAO', codigo: 'VERACIDADE', versaoId: 'v1', hashVersao: 'h1' },
    ],
  });
}

describe('endereço de ocorrência na inscrição', () => {
  let cenario: CenarioDaInscricao;
  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
    prepararGrupo(cenario);
  });
  afterEach(() => cenario.encerrar());

  it('bloqueia o envio, valida a ocorrência e salva o rascunho', async () => {
    const tela = await cenario.abrir();
    const primeira = tela.querySelector('[data-campo="FAMILIA.um.ENDERECO"]') as HTMLElement;
    const segunda = tela.querySelector('[data-campo="FAMILIA.dois.ENDERECO"]') as HTMLElement;
    apagar(cenario, segunda, 'bairro');
    await cenario.irAoUltimoPasso(tela);
    expect(cenario.servico.enviados).toHaveLength(0);
    expect(tela.querySelector('#inscricao-pendencias-titulo')).not.toBeNull();
    conferirMensagem(segunda, 'bairro', 'Informe o bairro.');
    expect(document.activeElement).toBe(campo(segunda, 'bairro'));
    expect(campo(primeira, 'bairro').getAttribute('aria-invalid')).not.toBe('true');
    await cenario.clicar(botao(tela, 'Salvar rascunho'));
    expect(
      cenario.servico.salvos[0].grupos?.['FAMILIA']?.[1].respostas?.['ENDERECO'],
    ).toMatchObject({ bairro: null });
  });

  it('ao enviar com endereço pendente em outro formulário, foca a ocorrência sem enviar', async () => {
    cenario.servico.formularios = [...cenario.servico.formularios, FORMULARIO_ACADEMICO];
    cenario.servico.inscricao = {
      ...cenario.servico.inscricao,
      formulario: {
        ...cenario.servico.inscricao.formulario,
        respostas: RESPONDIDA_NOS_DOIS.respostas ?? {},
        aceites: RESPONDIDA_NOS_DOIS.aceites ?? [],
      },
    };
    const tela = await cenario.abrir();
    const segunda = tela.querySelector('[data-campo="FAMILIA.dois.ENDERECO"]') as HTMLElement;
    apagar(cenario, segunda, 'bairro');
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botaoDeEnvio(tela));
    expect(cenario.servico.enviados).toHaveLength(0);
    conferirMensagem(segunda, 'bairro', 'Informe o bairro.');
    expect(document.activeElement).toBe(campo(segunda, 'bairro'));
  });

  it.each([false, true])('encaminha recusa da API à ocorrência (sufixo: %s)', async (sufixo) => {
    cenario.servico.recusaDoEnvio = recusa('bairro', sufixo, 'FAMILIA.dois.ENDERECO');
    const tela = await cenario.abrir();
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));
    const segunda = tela.querySelector('[data-campo="FAMILIA.dois.ENDERECO"]') as HTMLElement;
    conferirMensagem(segunda, 'bairro', 'Recusa de bairro.');
    expect(document.activeElement).toBe(campo(segunda, 'bairro'));
    expect(tela.querySelector('[data-campo="FAMILIA.um.ENDERECO"]')?.textContent).not.toContain(
      'Recusa de bairro.',
    );
  });
});

describe('endereço da inscrição', () => {
  let cenario: CenarioDaInscricao;
  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
    prepararEndereco(cenario);
  });
  afterEach(() => cenario.encerrar());

  it('bloqueia o envio e valida as partes do endereço', async () => {
    const tela = await cenario.abrir();
    apagar(cenario, tela, 'bairro');
    apagar(cenario, tela, 'logradouro');
    await cenario.irAoUltimoPasso(tela);
    expect(cenario.servico.enviados).toHaveLength(0);
    expect(tela.querySelector('#inscricao-motivo-envio')).toBeNull();
    expect(tela.querySelector('#inscricao-pendencias-titulo')).not.toBeNull();
    conferirMensagem(tela, 'bairro', 'Informe o bairro.');
    conferirMensagem(tela, 'logradouro', 'Informe o logradouro (rua, avenida ou similar).');
    expect(document.activeElement).toBe(campo(tela, 'bairro'));
  });

  it('ao enviar com endereço pendente em outro formulário, foca o bairro sem enviar', async () => {
    cenario.servico.formularios = [...cenario.servico.formularios, FORMULARIO_ACADEMICO];
    cenario.servico.inscricao = {
      ...cenario.servico.inscricao,
      formulario: {
        ...cenario.servico.inscricao.formulario,
        respostas: { ...RESPONDIDA_NOS_DOIS.respostas, ENDERECO: endereco },
        aceites: RESPONDIDA_NOS_DOIS.aceites ?? [],
      },
    };
    const tela = await cenario.abrir();
    apagar(cenario, tela, 'bairro');
    apagar(cenario, tela, 'logradouro');
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botaoDeEnvio(tela));
    expect(cenario.servico.enviados).toHaveLength(0);
    conferirMensagem(tela, 'bairro', 'Informe o bairro.');
    conferirMensagem(tela, 'logradouro', 'Informe o logradouro (rua, avenida ou similar).');
    expect(document.activeElement).toBe(campo(tela, 'bairro'));
  });

  it('salva o rascunho com endereço incompleto', async () => {
    const tela = await cenario.abrir();
    apagar(cenario, tela, 'bairro');
    apagar(cenario, tela, 'logradouro');
    await cenario.clicar(botao(tela, 'Salvar rascunho'));
    expect(cenario.servico.salvos[0].respostas?.['ENDERECO']).toMatchObject({
      cep: '99999000',
      bairro: null,
      logradouro: null,
      numero: null,
    });
  });

  it.each(['bairro', 'logradouro'])('valida %s quando é a única pendência', async (parte) => {
    const tela = await cenario.abrir();
    apagar(cenario, tela, parte);
    await cenario.clicar(botao(tela, 'Avançar para'));
    conferirMensagem(
      tela,
      parte,
      parte === 'bairro' ? 'Informe o bairro.' : 'Informe o logradouro',
    );
    expect(document.activeElement).toBe(campo(tela, parte));
  });

  it.each(['bairro', 'logradouro'])(
    'mostra recusa da API para %s somente no subcampo',
    async (parte) => {
      cenario.servico.recusaDoEnvio = recusa(parte, true);
      const tela = await cenario.abrir();
      await cenario.irAoUltimoPasso(tela);
      await cenario.clicar(botao(tela, 'Enviar inscrição'));
      expect(cenario.servico.enviados).toHaveLength(1);
      conferirMensagem(tela, parte, `Recusa de ${parte}.`);
      expect(document.activeElement).toBe(campo(tela, parte));
      expect(
        tela.querySelector('[data-campo="ENDERECO"]')?.querySelectorAll('.field__error'),
      ).toHaveLength(1);
      expect(tela.querySelector('ui-alert[variant="danger"]')?.textContent).not.toContain(
        `Recusa de ${parte}.`,
      );
    },
  );

  it('mostra as duas recusas e foca logradouro, primeiro na resposta', async () => {
    cenario.servico.recusaDoEnvio = falha([
      {
        ...causaDaParte('logradouro', true),
        message: 'Informe o logradouro (rua, avenida ou similar) do seu endereço.',
      },
      { ...causaDaParte('bairro', true), message: 'Informe o bairro do seu endereço.' },
    ]);
    const tela = await cenario.abrir();
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));
    conferirMensagem(
      tela,
      'logradouro',
      'Informe o logradouro (rua, avenida ou similar) do seu endereço.',
    );
    conferirMensagem(tela, 'bairro', 'Informe o bairro do seu endereço.');
    expect(document.activeElement).toBe(campo(tela, 'logradouro'));
  });

  it('mantém a ordem das recusas de campo e sem localização no resumo', async () => {
    cenario.servico.recusaDoEnvio = falha([
      causaDaParte('logradouro', true),
      { field: 'DESCONHECIDO', code: 'uniplus.validacao', message: 'Recusa geral.' },
      causaDaParte('bairro', true),
    ]);
    const tela = await cenario.abrir();
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));
    const itens = [...tela.querySelectorAll('#inscricao-recusas-titulo + ul li')];
    expect(itens.map((item) => item.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      expect.stringContaining('Recusa de logradouro.'),
      'Resposta recusada: Recusa geral.',
      expect.stringContaining('Recusa de bairro.'),
    ]);
    expect(tela.querySelectorAll('#inscricao-recusas-titulo + ul [role="alert"]')).toHaveLength(1);
  });

  it.each([
    'sem_cep',
    'complemento_longo',
    'cep_nao_encontrado',
    'cep_de_outra_cidade',
    'cep_nao_confirmado',
  ])('mantém a recusa %s no endereço inteiro', async (codigo) => {
    cenario.servico.recusaDoEnvio = falha([
      {
        field: 'ENDERECO',
        code: `uniplus.selecao.inscricao.endereco_${codigo}`,
        message: 'Endereço recusado.',
      },
    ]);
    const tela = await cenario.abrir();
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));
    const enderecoNaTela = tela.querySelector('[data-campo="ENDERECO"]') as HTMLElement;
    expect(enderecoNaTela.textContent).toContain('Endereço recusado.');
    expect(document.activeElement).toBe(tela.querySelector('input[id$="-cep"]'));
    expect(campo(tela, 'bairro').getAttribute('aria-invalid')).not.toBe('true');
    expect(campo(tela, 'logradouro').getAttribute('aria-invalid')).not.toBe('true');
  });
});
