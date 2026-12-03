# Acompanhamentos Tintomax — como instalar (uma vez só, uns 10 minutos)

O que é: um site simples. O líder escolhe seu nome, coloca o PIN, cadastra as pessoas da equipe e, a cada acompanhamento,
preenche poucos campos (e cola o resumo da gravação, se gravou). O site gera o PDF da pessoa e manda tudo para o painel do gestor.
Tudo fica numa planilha Google que só você (RH) abre.

## Passo a passo
1. Abra [script.google.com](https://script.google.com) com a mesma conta do painel de RH (a que enxerga a planilha "Factorial (colunas do painel)") e clique em **Novo projeto**.
2. Apague o código que aparece e cole **todo** o conteúdo do arquivo `app-acompanhamento/dist/Acompanhamentos.gs`. Salve (disquete).
3. Na lista de funções (ao lado de Executar), escolha **prepararPlanilha** e clique em **Executar**. Aceite as permissões (Avançado → Acessar → Permitir).
   Ela cria a planilha **Acompanhamentos Tintomax** e já traz os colaboradores ativos do Factorial. O link da planilha e as contagens aparecem em **Registro de execução**.
4. Abra a planilha. Na aba **Lideres** estão os responsáveis, já com **PIN**, setor, lojas e gestor. Confira e corrija:
   - `papel`: **lider**, **gestor** ou **rh**
   - `gestor`: o nome do gestor da pessoa
   - Para incluir um **apoio responsável** (ou qualquer pessoa que não seja supervisor, multiplicador ou gestor pelo cargo), escreva uma linha nova com o **nome completo igual ao da aba Colaboradores** e `papel` = lider. Setor, lojas e PIN são preenchidos quando você rodar **atualizarColaboradores**.
5. Volte ao Apps Script: **Implantar → Nova implantação → App da Web** (engrenagem), **Executar como: Eu**, **Quem tem acesso: Qualquer pessoa**. Copie o link: esse é o site.
6. Entregue a cada responsável o link e o PIN dele.

## Como o site sabe quem é quem
- **Colaboradores** vem da planilha do Factorial do painel: nome completo, cargo e loja(s). Desligados e perfis sem utilização ficam de fora.
- **Setor** vem das lojas, com o mesmo mapa do painel (Norte, Sul Joinville, Sul Praias, Sudeste, Nordeste, Litoral). Gestores e RH ficam em "Gestão e RH"; quem não tem loja fica em "Base (apoio)".
- **Responsável** pelo cargo: supervisor e multiplicador = lider; gestor = gestor; RH (Recursos Humanos) = rh. O gestor de cada lider é o gestor que tem a loja dele.
- **Equipe de cada responsável** (os nomes que ele vê para escolher): primeiro quem tem o nome dele na coluna `responsavel` da aba Colaboradores; se ninguém, quem trabalha na mesma loja; se ainda não houver, o mesmo setor. Gestores e RH nunca aparecem como equipe de ninguém.
- Se a equipe de alguém aparecer errada, escreva o nome dele na coluna `responsavel` dos colaboradores certos. Isso vale sobre a regra da loja.

## Atualizar a lista de colaboradores
Rode **atualizarColaboradores** (mesma lista de funções). PIN, papel e gestor que você editou, e o `responsavel` que você digitou, **não se perdem**.
**Atenção:** a planilha do Factorial do painel foi gerada em 06/10/2026. Contratados e desligados depois dessa data só aparecem quando essa planilha for atualizada (ou quando o painel passar a ler o Factorial direto). Para usar outra planilha, crie a propriedade de script `FACTORIAL_PLANILHA_ID` com o código dela.

## Quem vê o quê
- **lider**: só a equipe dele. Escolhe o colaborador, preenche e gera PDF.
- **gestor**: o painel (acompanhamentos no mês, atrasados há mais de 15 dias, nunca acompanhados) dos líderes dele, e o PDF de cada pessoa.
- **rh**: o painel de todos.

## Cuidados
- O site pede nome + PIN, mas o link é aberto. **Não coloque** no resumo da gravação dados de saúde, família ou outros assuntos sensíveis da pessoa: escreva só o que ajuda no acompanhamento.
- A planilha tem nomes de colaboradores e os PINs: **não compartilhe** com ninguém além do RH, e não coloque esses dados no GitHub.
- Dá para trocar o PIN de alguém direto na aba Lideres.

## Como usar (para os líderes)
1. Abra o link.
2. Escolha o **setor**, depois o seu **nome**, e digite o **PIN**.
3. **Novo acompanhamento**: escolha o **colaborador** que você está acompanhando. O site mostra a missão combinada da última vez e pergunta o resultado dela.
   Preencha o que foi conversado e a nova missão. Se gravou a conversa, marque "Gravei" e cole o resumo.
4. Em **Minha equipe**, toque em **Gerar PDF** para baixar o relatório do colaborador, com todos os acompanhamentos.

## Limites conhecidos
- Esta versão foi testada aqui com um Google simulado, mas ainda **não foi testada no Google de verdade**.
  O ponto mais provável de ajuste é o visual do PDF (o Google converte o HTML para PDF do jeito dele).
- O resumo da gravação é colado pelo líder. Resumir a gravação automaticamente exigiria uma chave de IA e custa por uso: fica para uma segunda etapa, se você quiser.
