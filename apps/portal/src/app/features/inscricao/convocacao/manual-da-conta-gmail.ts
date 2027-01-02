import type { ConfirmacaoDoEmailNoFormulario } from '@uniplus/shared-inscricao/formulario';

export const MANUAL_DA_CONTA_GMAIL: NonNullable<
  ReturnType<ConfirmacaoDoEmailNoFormulario['manual']>
> = {
  titulo: 'Como criar uma conta Gmail',
  blocos: [
    {
      paragrafos: [
        'Se você já tem um endereço terminado em @gmail.com, não precisa criar outro: informe esse endereço nesta página.',
        'Criar a conta é gratuito. Use outra aba do navegador ou outro aparelho e deixe esta página aberta.',
      ],
    },
    {
      subtitulo: 'Criar a conta',
      paragrafos: [],
      lista: {
        numerada: true,
        itens: [
          'Abra accounts.google.com, escolha «Criar conta» e depois «Para uso pessoal».',
          'Preencha os dados pedidos, como nome e data de nascimento.',
          'Escolha um endereço sugerido ou crie o seu. Ele precisa terminar em @gmail.com. Não use a opção de aproveitar um e-mail que você já tem em outro serviço.',
          'Crie uma senha, guarde-a em lugar seguro e siga as instruções até o fim. O Google pode pedir um número de telefone.',
        ],
      },
    },
    {
      subtitulo: 'Informar o endereço no Uni+',
      paragrafos: [],
      lista: {
        numerada: true,
        itens: [
          'Volte a esta página, digite o endereço novo e escolha «Pedir código».',
          'Em outra aba, abra gmail.com, entre com o endereço e a senha da conta nova, se forem pedidos, e procure a mensagem com o código. Se não a encontrar, olhe também a pasta de spam.',
          'Digite o código nesta página e escolha «Confirmar código».',
        ],
      },
    },
    {
      subtitulo: 'Cuidados',
      paragrafos: [],
      lista: {
        numerada: false,
        itens: [
          'O Uni+ nunca pede a senha do seu Gmail.',
          'No dia da entrevista, entre na sala com essa mesma conta. A sala só abre para o endereço confirmado.',
        ],
      },
    },
  ],
};
