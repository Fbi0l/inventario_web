# inventario_web
Sistema de inventário patrimonial

### Atualizar o aplicativo (1.15.0)

- Botão **Atualizar aplicativo** no menu (no celular, em **Mais**): procura versão nova e atualiza na hora, sem sair da conta.
- O sistema também confere sozinho ao abrir, ao voltar para a aba e a cada 15 minutos. Havendo versão nova, mostra o aviso **Nova versão disponível** com o botão **Atualizar agora**. Nunca recarrega sem a pessoa clicar.
- A versão publicada é lida do `?v=` do `instalar.js` no `index.html`: **toda publicação precisa subir a versão**, senão ninguém é avisado.
- Só o site muda: não há SQL nem função para publicar. Teste: `tests/atualizar-aplicativo-ui.cjs`.

### Relatório e etiquetas só do que foi pesquisado (1.14.0)

- **Equipamentos:** o botão Exportar e as Etiquetas QR (A4) saem só com o que a lista mostra (pesquisa, categoria e situação). Sem filtro, sai tudo, como antes. O arquivo traz a pesquisa no cabeçalho e no nome.
- **Relatórios:** novo campo de pesquisa. Quem pesquisa em Equipamentos e abre Relatórios já encontra a mesma pesquisa preenchida.
- **Etiquetas menores:** 4,5 × 5,5 cm (eram 6 × 6,2 cm), 16 por folha A4. As já coladas continuam valendo.
- **Painel geral:** o atalho "Imprimir etiquetas QR" continua gerando todas.
- A pesquisa aceita o plural: "notebooks" encontra "Notebook Dell".
- Só o site muda: não há SQL nem função para publicar. Teste: `tests/filtro-exportacao-ui.cjs`.

### Lista atualizada ao voltar (1.13.0)

- Quando a pessoa volta para a aba (ou abre o app de novo), o sistema busca sozinho o que os outros mudaram. Não roda com uma janela aberta, para não atrapalhar quem está preenchendo, e espera pelo menos 1 minuto entre uma busca e outra. Sem internet, a lista atual continua na tela.
- Só o site muda: não há SQL nem função para publicar. Teste: `tests/atualizar-ao-voltar-ui.cjs`.

### Aviso de privacidade (1.12.1)

- O aviso passou a dizer que a exclusão depois do prazo é feita pelo administrador, que os termos e a auditoria continuam guardados após a exclusão da conta, quais fornecedores participam e onde ficam as cópias de segurança. O registro de tratamento (`docs/lgpd`) acompanha.
- Só o site muda: não há SQL nem função para publicar. O termo de uso não mudou, então ninguém precisa aceitar de novo.

### Revisão geral (1.12.0)

Correções da revisão geral de 24/12/2026, sem mudar regras de acesso nem o visual.

- **Equipamentos:** itens "Em uso" voltam a poder ser editados (a situação aparece travada e só muda pela devolução); clique duplo em Salvar não cadastra dois; excluir item com histórico explica o motivo em português.
- **Retiradas e devoluções:** datas no futuro são recusadas na tela e no banco; os botões de ação ficam sempre visíveis no notebook e no tablet; a mensagem depois da devolução diz se há termo e quem pode ver.
- **Listas longas:** 100 linhas por vez, com "Mostrar mais". A busca e a exportação continuam alcançando tudo.
- **Avisos:** confirmação ou erro fora da área visível aparece em um aviso flutuante. Carregando, falha (com "Tentar de novo") e lista vazia são mensagens diferentes. Erros comuns em português.
- **Usuários, convites, Arquivos, Auditoria e Termos** aparecem em cartões no celular.
- **Importação:** janela mais larga, e a data da retirada pode ser digitada sem o campo se apagar.
- **Sair** limpa da tela e da memória os dados de quem estava usando. Com o acesso salvo, o sistema carrega uma vez só.
- **Acesso:** conta bloqueada e convites passam por uma conferência a mais no servidor.
- O site pede aos buscadores para não aparecer nas pesquisas.
- Testes novos: `tests/revisao-1-12-db.cjs` e `tests/revisao-1-12-ui.cjs`.

**Ordem para publicar:**

1. Faça backup e execute `ATUALIZACAO_1_12_0_REVISAO.sql` no SQL Editor.
2. Republique as duas funções:
   ```bat
   npx.cmd supabase@latest functions deploy manage-users
   npx.cmd supabase@latest functions deploy register-user --no-verify-jwt
   ```
3. Publique o site (automático pelo GitHub Pages ao juntar o pull request). O `sw.js` troca o nome do cache.

O site novo funciona mesmo antes dos passos 1 e 2; as conferências do servidor só valem depois deles.

### Ícone novo no app instalado (1.11.2)

- Os arquivos de ícone do app instalável ganharam nomes novos (`icone-192-v2.png`, `icone-512-v2.png`, `icone-maskable-512-v2.png`), com o mesmo desenho da 1.10.0. Com o mesmo nome de antes, o Chrome e o Edge não percebiam a troca e o atalho na área de trabalho continuava com o ícone antigo. Agora, na próxima vez que o app for aberto, o navegador nota o ícone novo e pode pedir para confirmar a troca.
- Quem já instalou e quer o ícone novo na hora: desinstalar o app (menu ⋮ da janela do app → Desinstalar) e instalar de novo pelo site. Os dados ficam no Supabase e não se perdem. Se o atalho continuar antigo, reiniciar o computador renova o cache de ícones do Windows.

Sem SQL nem função para republicar. O `sw.js` troca o nome do cache.

### Dependabot (20/11/2026)

- `.github/dependabot.yml`: toda segunda-feira, o Dependabot confere versões novas (e correções de segurança) das bibliotecas de teste (npm) e das ações do GitHub e abre um pull request para revisão. Os testes do Check-up rodam em cada um antes de juntar. As bibliotecas que o site carrega do CDN (com SRI) continuam sendo atualizadas à mão, junto com o hash de integridade.
- Os alertas e correções automáticas de segurança do Dependabot são ligados em *Settings → Code security* do repositório.
- Já testado com o axe 4.14 (versão trazida pelo Dependabot): sem problemas de acessibilidade.

### Acessibilidade conferida a cada versão (1.11.1)

- **Teste novo `tests/acessibilidade-ui.cjs`** (Playwright + axe, no job do navegador do Check-up): abre no Chromium, com Supabase simulado e dados fictícios, a entrada, o cadastro por convite, o termo de uso, as 9 páginas e as janelas de novo equipamento e de retirada, no computador e no celular. Falha com problema de acessibilidade sério ou crítico (WCAG 2.2 AA), erro de JavaScript ou rolagem lateral no celular. Os prints das telas ficam nos artefatos do workflow por 14 dias.
- **Corrigido (achado pelo teste):** as 12 tabelas com rolagem lateral agora rolam pelo teclado, e os links do rodapé ganharam área de toque de 24px no celular.

Sem SQL nem função para republicar. O `sw.js` troca o nome do cache.

### Privacidade e termo de uso (1.11.0)

LGPD: o sistema passa a dizer, para quem usa, quais dados guarda e por quê.

- **Aviso de privacidade** (Embrag e ASBRAS como responsáveis): na tela de entrada, no **cadastro por convite** (onde o CPF é pedido, com uma linha dizendo para que serve), na tela do termo e na nova página **Privacidade** (menu e rodapé). O texto fica num só lugar: `#privacyNoticeTpl` no `index.html`.
- **Termo de uso do sistema:** cada usuário aceita no primeiro acesso e de novo a cada versão (`TERMO_USO_VERSAO` no `app.js`). A versão e a data ficam em `perfis_usuarios`. Não substitui o termo de responsabilidade dos equipamentos.
- **Documentos** em `docs/lgpd/`: registro das operações de tratamento (dados, finalidade, base legal, quem acessa, prazo de 5 anos após a devolução) e plano de resposta a incidentes.
- Testes novos: `tests/termo-uso-db.cjs` e `tests/termo-uso-dom.cjs`. A foto aprovada da auditoria do Supabase inclui a função `aceitar_termo_uso`.

**Ordem para publicar:** primeiro execute `ATUALIZACAO_1_11_0_TERMO_USO.sql` no SQL Editor; só depois publique o site. Sem o SQL, o site novo não encontra a coluna do termo e mostra "Acesso sem perfil definido".

### Visual das duas empresas (1.10.0)

Cores e logo novas, a partir das marcas da Embrag e da ASBRAS:

- menu lateral em azul-marinho (Embrag), com o item ativo em verde-água;
- botões principais em petróleo (ASBRAS);
- faixa fina com as cores das duas empresas no alto do menu e do cartão de login;
- logo nova de leitura de QR Code (cantos em verde-água em volta da "lua" da Embrag), também no ícone do app, na aba do navegador e nos relatórios exportados.

Sem SQL nem função para republicar. O `sw.js` troca o nome do cache e os ícones ganharam `?v=1.10.0` para o navegador buscar os novos.

### Página "Sobre o sistema" (1.9.0)

Nova página **Sobre o sistema**, aberta pelo menu (em **Mais**, no celular) ou pelo link no rodapé, para todos os perfis. Ela traz a justificativa do Inventário: por que foi criado, para que serve, como funciona, benefícios e cuidados com os dados, no padrão de numeração da ABNT. O texto é fixo, sem nenhum dado do banco.

Não há SQL nem função para republicar. Para aplicar, basta publicar o site (automático pelo GitHub Pages). O `sw.js` troca o nome do cache.

### Relatórios e planilhas padronizados (1.8.0)

Tudo que o sistema emite segue um padrão único: **Relatórios**, **Exportar** do cadastro de equipamentos, **Auditoria** e **Arquivos anteriores**.

- **Três formatos no mesmo menu Exportar:** **PDF** (documento para imprimir ou enviar), **Excel (.xlsx)** e **CSV**.
- **Mesmas colunas em tudo**, com nomes legíveis (sem nomes técnicos do banco nem ids internos). A prévia da tela de Relatórios mostra exatamente as colunas exportadas. A planilha de equipamentos exportada pode ser reimportada.
- **Mesmos formatos:** datas `dd/mm/aaaa hh:mm` no horário de Belém (o mesmo dos termos), datas sem hora sem mudar de dia, valores com vírgula decimal.
- **Nome de arquivo padrão:** `inventario_<assunto>_<aaaa-mm-dd>_<hh>h<mm>.<pdf|xlsx|csv>`, por exemplo `inventario_relatorio-equipamentos_2026-11-06_11h07.pdf`.
- **PDF:** A4 deitado, com logo, título, filtros usados, total de registros e resumo (valor total ou retiradas em aberto/atrasadas), data e autor da emissão, cabeçalho da tabela repetido e “Página X de Y”. Substitui o antigo *Imprimir / Salvar PDF*, que variava de navegador para navegador.
- **Excel:** cabeçalho destacado, fixo e com filtro; datas e valores gravados como data e número (somam e ordenam no Excel); aba **Informações** com documento, filtros, emissão e autor. Texto nunca vira fórmula.
- **CSV:** continua com `;`, acentos para o Excel e neutralização de fórmulas (1.5.5).
- Tudo é gerado no próprio aparelho; nenhum dado vai para outro serviço. O gerador de Excel (ExcelJS 4.4.0) é carregado só quando usado, do CDN já permitido, com verificação de integridade.
- Arquivos novos: `exportacoes.js` e `assets/logo-relatorio.png` (logo leve para o PDF), também na pasta `SITE_PUBLICAR`. Testes novos: `tests/exportacoes.cjs` e `tests/exportacoes-ui.cjs`.

Não há SQL nem função para republicar. Para aplicar, basta publicar o site (automático pelo GitHub Pages).

### Interface renovada (1.7.0)

Visual novo no computador e no celular, sem mudar regras, permissões nem dados.

- **Painel geral:** cartões com barra e percentual, aviso de **devoluções que passaram da previsão** (com atalho para a lista filtrada) e bloco de **ações rápidas**. No topo há busca por TAG, patrimônio ou nome e o botão **Ler QR Code**.
- **Equipamentos:** filtro por situação com a contagem de cada uma, TAG em fonte de código e ações com ícone (Excluir em vermelho).
- **Retiradas e devoluções:** novos filtros *Retiradas em aberto* e *Devolução atrasada*; retiradas atrasadas ganham o selo **Atrasada**.
- **Celular:** barra de navegação embaixo com botão central para ler QR Code; Relatórios, Usuários, Arquivos e Auditoria ficam em **Mais**. As listas de equipamentos e movimentações aparecem em cartões.
- **Acessibilidade:** contraste de texto acima de 4,5:1, rótulos em todos os campos de busca e filtro, nome nos botões de fechar, link para pular ao conteúdo, alvos de toque maiores e respeito à opção de reduzir movimento.
- Fontes **Fira Sans** e **Fira Code** hospedadas no próprio site (`assets/fonts/`, licença OFL), porque a política de segurança só aceita fontes locais.

Não há SQL nem função para republicar. Para aplicar, basta publicar o site (automático pelo GitHub Pages). O `sw.js` troca o nome do cache para descartar a cópia antiga.

### App instalável (1.6.0)

O Inventário pode ser **instalado** na área de trabalho (Windows, com Edge ou Chrome) e na tela inicial do celular (Android e iPhone). Ele abre em janela própria, com ícone e nome "Inventário". No **Painel geral** aparece o aviso **Instalar**; o ✕ esconde o aviso para sempre naquele navegador. No iPhone, o aviso explica o caminho: *Compartilhar → Adicionar à Tela de Início*.

- O service worker (`sw.js`) guarda só arquivos do próprio site e das bibliotecas dos CDNs, para abrir rápido. Ele **nunca guarda nada do Supabase** (login, equipamentos, movimentações, termos em PDF). Com internet, sempre busca a versão publicada mais nova. O teste `tests/seguranca-site.cjs` confere isso nas duas cópias do site.
- Arquivos novos: `manifest.webmanifest`, `sw.js`, `instalar.js` e os ícones em `assets/`, também na pasta `SITE_PUBLICAR`.

Não há SQL nem função para republicar nesta versão. Para aplicar, basta publicar o site (automático pelo GitHub Pages).

### Revisão de segurança do site (1.5.5)

- **Bibliotecas externas com verificação de integridade:** as seis bibliotecas carregadas de CDN (Supabase, QR Code, leitor de QR, PDF, fontes e planilhas) só rodam se forem exatamente os arquivos conferidos. Uma cópia adulterada no CDN é bloqueada pelo navegador.
- **Política de segurança (CSP):** o site só aceita scripts dele mesmo e desses CDNs, e só se conecta ao Supabase do projeto.
- **Exportações CSV sem fórmulas:** texto que começa com `=`, `+`, `-` ou `@` recebe um apóstrofo e é aberto no Excel como texto, sem virar fórmula.
- **Cadastro por convite** não informa mais se um e-mail já tem conta.

Para atualizar uma biblioteca, troque a versão **e** a integridade (`integrity`) juntas; o teste `tests/seguranca-site.cjs` acusa o que ficar diferente. Para aplicar esta versão: publique o site (automático pelo GitHub Pages) e republique a função de cadastro:

```bat
npx.cmd supabase@latest functions deploy register-user --no-verify-jwt
```

### Convites de administrador excluído são cancelados (1.5.4)

Ao excluir a conta de um administrador, os convites que ele gerou e que ainda não foram usados **vencem na hora**, como se tivessem sido cancelados. Antes, eles continuavam válidos por até 48 horas. Vale também para exclusões feitas direto no painel do Supabase. Convites já usados continuam no histórico, sem alteração.

Para aplicar, execute `ATUALIZACAO_1_5_4_CONVITES_ADMIN_EXCLUIDO.sql` no SQL Editor, após backup. Não é preciso republicar o site nem as funções.

### Senhas vazadas recusadas (1.5.3)

Senhas novas e trocas de senha (mínimo de 8 caracteres, como antes) agora são **recusadas se já apareceram em vazamentos de dados conhecidos** (base Have I Been Pwned, a mesma usada pelo Supabase no plano Pro). A senha nunca sai do servidor: só os 5 primeiros caracteres do seu hash SHA-1 são consultados, e a comparação final é feita na função. Se o serviço de consulta não responder, a senha é aceita, para não travar cadastros. Quem já tem conta continua entrando com a senha atual.

Vale para o cadastro por convite, a criação de usuário e a troca de senha pelo administrador. Não há SQL nesta versão. Para aplicar, republique as duas funções e o site:

```bat
npx supabase functions deploy manage-users
npx supabase functions deploy register-user --no-verify-jwt
```

### Auditoria automática de segurança (1.5.2)

Toda segunda-feira, um workflow confere, **somente para leitura**, a configuração de segurança do Supabase (RLS, políticas, permissões, funções e buckets) e falha, gerando alerta, se algo mudar ou violar uma regra básica. Ele usa o usuário de banco `auditoria_leitura`, que não tem acesso a nenhum dado. A mesma versão remove de `anon`/`authenticated` as permissões `TRUNCATE`, `TRIGGER`, `REFERENCES` e `MAINTAIN` em equipamentos e movimentações, que o sistema não usa.

Para aplicar: execute `ATUALIZACAO_1_5_2_AUDITORIA_LEITURA.sql`, defina a senha do usuário e crie o segredo `SUPABASE_AUDIT_DB_PASSWORD`, conforme [AUDITORIA_SUPABASE.md](AUDITORIA_SUPABASE.md). Não é preciso republicar o site nem as funções.

### Cancelar convites pendentes (1.5.1)

Em **Usuários**, o quadro de convites lista os links ainda não usados e dentro da validade, com quem gerou cada um. O botão **Cancelar** faz o link parar de funcionar na hora (o convite vence imediatamente) e registra "Cancelou convite" na Auditoria. O link em si nunca é guardado nem exibido de novo; só o resultado da geração aparece uma vez.

Não há SQL nesta versão. Para aplicar, publique a função `manage-users` (Verify JWT ligado) e o site.

### Trilha de auditoria (1.5.0)

O menu **Auditoria**, visível só para administradores, mostra quem fez cada ação administrativa e quando:

- **Usuários:** convites gerados, cadastros por convite, criação, mudança de perfil (antes → depois), alteração de dados do retirante (apenas quais campos mudaram), bloqueio, desbloqueio, troca de senha e exclusão.
- **Equipamentos e movimentações** editados diretamente: criação, alteração com valor antes e depois de cada campo, e exclusão.
- **Arquivamento, restauração e exclusão de ciclos**, e **importações de planilha**.

Retiradas e devoluções não são duplicadas: continuam no histórico de movimentações. Senhas, CPF e telefone nunca são gravados na auditoria. Os registros não podem ser alterados nem apagados pelo sistema, e continuam lá mesmo que a conta do autor seja excluída (aparece "Conta excluída"). A tela mostra os 1.000 mais recentes, com busca, filtro por tipo e exportação CSV.

Para aplicar, nesta ordem:

1. Faça backup e execute `ATUALIZACAO_1_5_0_AUDITORIA.sql` no SQL Editor do Supabase.
2. Publique as duas funções (mantendo as configurações de JWT de cada uma):
   ```bat
   npx supabase functions deploy manage-users
   npx supabase functions deploy register-user --no-verify-jwt
   ```
3. Publique o site (`index.html` e `app.js`, ou a pasta `SITE_PUBLICAR`), se a hospedagem não atualizar sozinha.

Até o passo 1 ser feito, as funções novas continuam funcionando, só não gravam a auditoria. A tela mostra um aviso se a tabela ainda não existir.

### Convites criam contas como Consulta (1.4.5)

Quem se cadastra por link de convite passa a entrar com o perfil **Consulta**, e não mais **Operador**. Assim, um link que chegue a outra pessoa não dá permissão para registrar retiradas e devoluções. Para quem precisa operar, o administrador altera o perfil em **Usuários** depois do cadastro. Contas já existentes não mudam.

Quem tem perfil Consulta continua podendo ser escolhido como retirante e ver os próprios termos.

Para aplicar, republique a função de cadastro e o site:

```bat
npx supabase functions deploy register-user --no-verify-jwt
```

Depois publique `index.html` (ou a pasta `SITE_PUBLICAR`) na hospedagem, se ela não for atualizada automaticamente. Não há SQL nesta versão.

### Integridade de usuários e situação dos equipamentos (1.4.4)

Execute `ATUALIZACAO_1_4_4_INTEGRIDADE.sql` no SQL Editor do Supabase, após backup. Não é preciso republicar o site nem as Edge Functions, e nenhum dado é alterado ao instalar.

- **Exclusão de usuários:** contas que já cadastraram equipamentos ou registraram retiradas/devoluções agora podem ser excluídas. Os registros permanecem; apenas a referência à conta excluída fica vazia. O nome do retirante continua na movimentação e no termo. Se preferir manter essa referência, use **Bloquear acesso** em vez de excluir.
- **Situação "Em uso":** enquanto houver retirada em aberto, a edição do equipamento não permite trocar a situação para Disponível, Manutenção ou Baixado. Registre a devolução normalmente. As demais edições continuam liberadas.

Ao final, o script mostra duas conferências somente leitura. A segunda lista equipamentos que já estejam inconsistentes; se aparecer algum, edite-o, volte a situação para Em uso e registre a devolução.

### Importar equipamentos em posse de retirantes (1.3.1)

Execute `ATUALIZACAO_IMPORTACAO_EM_USO.sql` no Supabase depois das migrações de importação e termos, antes de publicar. Não importa nem altera equipamentos ao instalar.

Na prévia da planilha, escolha **Vincular ao retirante e registrar a retirada**. A coluna Responsável representa quem está com o equipamento. Um nome correspondente a um único cadastro é sugerido; confira ou selecione o usuário correto. Cadastre primeiro quem não aparecer em Usuários. Para cada item Em uso, informe data/hora real da retirada, local da ação e avarias. O estado vem da planilha e deve ser conferido. Não há data presumida.

A confirmação cria equipamento, retirada e dados do termo na mesma transação. Em uso aparece no inventário e a retirada em Retiradas e devoluções; na devolução, o termo segue o fluxo existente. Duplicados são ignorados sem alterar equipamentos existentes. Repetir o mesmo lote não cria novas retiradas. O arquivo da planilha e seus dados não integram o repositório.
