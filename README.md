# Bingo eletrônico

Sorteia e canta as pedras em voz alta. App web estático, sem dependências.

```bash
npm test     # regras do jogo
npm start    # abre em http://localhost:3000
```

**Bluetooth:** uma página web não consegue parear caixa de som. A caixa é conectada nos ajustes do aparelho e
o app fala nela. Controles Bluetooth que agem como teclado (passador de slides) avançam e repetem pedras.

**Voz:** usa as vozes em português instaladas no aparelho; nada é enviado pelo app a serviços de voz.
Algumas vozes do navegador (as "online") precisam de internet.

**Deploy na Vercel:** importe este repositório com *Framework Preset* = `Other`.
Não há build nem variáveis de ambiente. O jogo em andamento fica salvo no próprio aparelho, sem banco de dados.
