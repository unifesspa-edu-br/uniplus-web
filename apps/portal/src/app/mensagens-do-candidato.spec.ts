import { TestBed } from '@angular/core/testing';
import { type ProblemDetails, ProblemI18nService } from '@uniplus/shared-core/http';

const problema = (code: string): ProblemDetails => ({
  type: `https://exemplo/${code}`,
  title: 'A versão do envelope congelado não está no registro de codecs',
  detail: 'A versão 0.0.23 do envelope congelado não está no registro de codecs.',
  status: 422,
  code,
  traceId: '',
});

describe('mensagens do candidato', () => {
  let problemas: ProblemI18nService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    problemas = TestBed.inject(ProblemI18nService);
  });

  it('inclui o campo com seção própria dentro de um grupo entre as falhas da publicação', () => {
    const codigo = 'uniplus.grupo_formulario.campo_com_secao_propria';
    const recusa = { ...problema(codigo), title: 'O campo tem seção própria', detail: 'Campo X.' };

    expect(problemas.resolve(recusa)).toEqual({ title: recusa.title });
    expect(problemas.resolve(recusa).title).toBe(recusa.title);
  });

  it('mantém o texto da API em recusa sem tratamento próprio', () => {
    const recusa = problema('uniplus.selecao.inscricao.fora_do_periodo');
    expect(problemas.resolve(recusa)).toEqual({ title: recusa.title });
  });
});
