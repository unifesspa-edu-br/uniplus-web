import { FormControl, FormGroup } from '@angular/forms';
import { describe, expect, it } from 'vitest';
import { recusasDoProblema, type ProblemDetails } from '@uniplus/shared-core/http';
import {
  aplicarRecusasDoProblema,
  recusasDoControle,
  temCausasDeRecusa,
  textoDaCausaGeral,
  textoDasDemaisCausas,
} from './recusa-do-servidor';

function problema(errors: ProblemDetails['errors']): ProblemDetails {
  return {
    type: 'https://developers.example.test/erros/uniplus.configuracao.validacao',
    title: 'Validação',
    status: 422,
    code: 'uniplus.configuracao.validacao',
    traceId: '',
    errors,
  };
}

function formulario(): FormGroup<{ nome: FormControl<string> }> {
  return new FormGroup({ nome: new FormControl('', { nonNullable: true }) });
}

const controleDoNome = (campo: string): 'nome' | null => (campo === 'Nome' ? 'nome' : null);
const CAUSA_GERAL = { code: 'uniplus.configuracao.bloqueada', message: 'A edição está bloqueada.' };

describe('recusas do problema com causa geral', () => {
  it('separa a causa geral da recusa de campo e mantém a raiz como recusa de campo', () => {
    const recusas = recusasDoProblema(
      problema([CAUSA_GERAL, { field: '', code: 'raiz', message: 'Raiz inválida.' }]),
    );

    expect(recusas.gerais).toEqual([CAUSA_GERAL]);
    expect(recusas.deCampo.map((recusa) => recusa.campo)).toEqual(['']);
  });

  it('mostra a causa geral na área geral com o texto da API', () => {
    const texto = aplicarRecusasDoProblema(problema([CAUSA_GERAL]), formulario(), controleDoNome);

    expect(texto).toBe('A edição está bloqueada.');
  });

  it('a recusa da raiz e a de campo sem controle vão à área geral com o texto da API', () => {
    const form = formulario();

    const texto = aplicarRecusasDoProblema(
      problema([
        { field: '', code: 'raiz', message: 'Raiz inválida.' },
        { field: 'Desconhecido', code: 'outro', message: 'Campo sem controle.' },
      ]),
      form,
      controleDoNome,
    );

    expect(recusasDoControle(form.controls.nome)).toEqual([]);
    expect(texto).toBe('Raiz inválida. Campo sem controle.');
  });

  it('marca o campo mapeado e deixa na área geral só a causa geral', () => {
    const form = formulario();

    const texto = aplicarRecusasDoProblema(
      problema([{ field: 'Nome', code: 'nome', message: 'Informe o nome.' }, CAUSA_GERAL]),
      form,
      controleDoNome,
    );

    expect(recusasDoControle(form.controls.nome)).toHaveLength(1);
    expect(texto).toBe('A edição está bloqueada.');
  });

  it('sem causa geral e com o campo mapeado, a área geral fica vazia', () => {
    const texto = aplicarRecusasDoProblema(
      problema([{ field: 'Nome', code: 'nome', message: 'Informe.' }]),
      formulario(),
      controleDoNome,
    );

    expect(texto).toBeNull();
  });

  it('une as mensagens das causas gerais do problema e ignora as de campo', () => {
    const texto = textoDaCausaGeral(
      problema([
        CAUSA_GERAL,
        { field: 'Nome', code: 'nome', message: 'Informe o nome.' },
        { code: 'outra', message: 'Há pendência.' },
      ]),
    );

    expect(texto).toBe('A edição está bloqueada. Há pendência.');
  });

  it('o problema sem causa geral não tem texto de causa geral', () => {
    expect(textoDaCausaGeral(problema([{ field: 'Nome', code: 'n', message: 'm' }]))).toBeNull();
    expect(textoDaCausaGeral(problema(undefined))).toBeNull();
  });
});

const CAUSA_DO_NOME = { field: 'Nome', code: 'nome_invalido', message: 'Nome inválido.' };
const falhaDoServidor = (): ProblemDetails => ({
  ...problema([CAUSA_DO_NOME]),
  status: 503,
  code: 'uniplus.indisponivel',
  traceId: 'trace-503',
});

describe('recusas do problema na falha do servidor (5xx)', () => {
  it('não marca o campo nem devolve texto para a área geral', () => {
    const form = formulario();

    const texto = aplicarRecusasDoProblema(falhaDoServidor(), form, controleDoNome);

    expect(texto).toBeNull();
    expect(recusasDoControle(form.controls.nome)).toEqual([]);
  });

  it('não conta as causas como recusa a mostrar; abaixo de 500 conta', () => {
    expect(temCausasDeRecusa(falhaDoServidor())).toBe(false);
    expect(temCausasDeRecusa(problema([CAUSA_DO_NOME]))).toBe(true);
    expect(temCausasDeRecusa(problema([]))).toBe(false);
  });
});

describe('textoDasDemaisCausas', () => {
  const doMotivo = { field: 'Motivo', code: 'motivo', message: 'Motivo longo demais.' };
  const deOutroCampo = { field: 'Outro', code: 'outro', message: 'Campo que a tela não tem.' };
  const comStatus = (status: number): ProblemDetails => ({
    ...problema([doMotivo, CAUSA_GERAL, CAUSA_GERAL, deOutroCampo]),
    status,
  });

  it('abaixo de 500, une as demais causas sem repetir', () => {
    const texto = textoDasDemaisCausas(comStatus(422), [CAUSA_GERAL, CAUSA_GERAL, deOutroCampo]);

    expect(texto).toBe('A edição está bloqueada. Campo que a tela não tem.');
  });

  it('na falha do servidor, mostra só as causas sem campo, sem tirar repetição', () => {
    const texto = textoDasDemaisCausas(comStatus(500), [CAUSA_GERAL, CAUSA_GERAL, deOutroCampo]);

    expect(texto).toBe('A edição está bloqueada. A edição está bloqueada.');
  });

  it('na falha do servidor sem causa sem campo, não há texto', () => {
    expect(textoDasDemaisCausas({ ...problema([doMotivo]), status: 503 }, [])).toBeNull();
  });
});
