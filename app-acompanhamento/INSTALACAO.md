# Acompanhamentos Tintomax — como instalar (uma vez só, uns 10 minutos)

O que é: um site simples. O líder escolhe seu nome, coloca o PIN, cadastra as pessoas da equipe e, a cada acompanhamento,
preenche poucos campos (e cola o resumo da gravação, se gravou). O site gera o PDF da pessoa e manda tudo para o painel do gestor.
Tudo fica numa planilha Google que só você (RH) abre.

## Passo a passo
1. Crie uma planilha nova no Google Sheets, com o nome **Acompanhamentos Tintomax**.
2. No menu: **Extensões → Apps Script**.
3. Apague o código que aparece e cole **todo** o conteúdo do arquivo `app-acompanhamento/dist/Acompanhamentos.gs`. Clique em salvar (disquete).
4. Na barra de cima, escolha a função **prepararPlanilha** e clique em **Executar**. O Google vai pedir permissão (é normal): aceite.
5. Volte para a planilha. Preencha a aba **Lideres** (apague as linhas de exemplo):
   - `nome`: como a pessoa vai escolher na lista (ex.: João Silva)
   - `pin`: um número que só ela sabe (ex.: 4821)
   - `papel`: **lider**, **gestor** ou **rh**
   - `gestor`: o nome do gestor dessa pessoa (igual ao nome dele na própria aba). Fica vazio para gestor e rh.
6. No Apps Script: **Implantar → Nova implantação → tipo "App da Web"**.
   - Executar como: **Eu**
   - Quem tem acesso: **Qualquer pessoa**
   - Clique em Implantar e **copie o link**. Esse é o site: mande para os líderes.
7. Quando o código mudar no futuro: Implantar → Gerenciar implantações → editar → Nova versão.

## Quem vê o quê
- **lider**: só as pessoas dele. Cadastra, preenche e gera PDF.
- **gestor**: o painel (quantos acompanhamentos, quem está atrasado há mais de 15 dias, quem nunca foi acompanhado) dos líderes dele, e o PDF de cada pessoa.
- **rh**: o painel de todos.

## Cuidados
- O site pede nome + PIN, mas o link é aberto. **Não coloque** no resumo da gravação dados de saúde, família ou outros assuntos sensíveis da pessoa: escreva só o que ajuda no acompanhamento.
- A planilha tem nomes de colaboradores: **não compartilhe** com ninguém além do RH, e não coloque esses dados no GitHub.
- Dá para trocar o PIN de alguém direto na aba Lideres.

## Como usar (para os líderes)
1. Abra o link, escolha o seu nome e digite o PIN.
2. **Minhas pessoas → Nova pessoa**: cadastre quem você acompanha (nome, loja, cargo).
3. **Novo acompanhamento**: escolha a pessoa. O site mostra a missão combinada da última vez e pergunta o resultado dela.
   Preencha o que foi conversado e a nova missão. Se gravou a conversa, marque "Gravei" e cole o resumo.
4. Toque em **Gerar PDF** para baixar o relatório da pessoa, com todos os acompanhamentos.

## Limites conhecidos
- Esta versão foi testada aqui com um Google simulado, mas ainda **não foi testada no Google de verdade**.
  O ponto mais provável de ajuste é o visual do PDF (o Google converte o HTML para PDF do jeito dele).
- O resumo da gravação é colado pelo líder. Resumir a gravação automaticamente exigiria uma chave de IA e custa por uso: fica para uma segunda etapa, se você quiser.
