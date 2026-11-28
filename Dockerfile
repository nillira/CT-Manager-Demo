# CT Manager - VERSAO DE DEMONSTRACAO (dados ficticios, tudo na memoria; nao precisa de volume/disco).
# Serve para Railway, Render, Fly.io ou qualquer lugar que rode Docker. A porta vem da variavel PORT do servico.
FROM node:22-alpine
WORKDIR /app
COPY . .
ENV MODO_DEMO=1 COOKIE_SEGURO=1
EXPOSE 3000
CMD ["node", "--disable-warning=ExperimentalWarning", "iniciar-demo.js"]
