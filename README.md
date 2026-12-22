# Hora Clara

## Interface 2.0

Site estático, sem build: o que está no repositório é o que vai para `/var/www/hora-clara`.

- `cetrel/cetrel.js`: Cetrel Components 0.22.0, só os componentes usados aqui (botão, campos, data, segmentado, sanfona, diálogo, aviso, selo, progresso, ícone, tema). `cetrel/tokens.css` é a cópia dos tokens da mesma versão.
- `kit.css` e `kit.js`: visual e comportamento comuns às 11 ferramentas. São iguais em todos os repositórios; ao mudar um, copie para os outros. A cor da ferramenta vem de `<html data-kit="...">`.
- `app.js`: cálculo e ligação com a página.
- `visual.js`: figura que redesenha a cada resultado (evento `kit:calc`).
- `app.css`: só o que esta ferramenta tem de próprio.

Ao publicar uma mudança, troque o `?v=` dos arquivos no `<head>` para o navegador buscar a versão nova.
Um `ct-field` criado por `innerHTML` só aceita `.value` depois de entrar na página.
