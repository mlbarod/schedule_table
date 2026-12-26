FROM node:22.22.1-bookworm-slim AS dependencies

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM dependencies AS build

COPY index.html tsconfig.json vite.config.ts ./
COPY src ./src
COPY server ./server
RUN npm run build

FROM node:22.22.1-bookworm-slim AS runtime

ENV NODE_ENV=production \
    TZ=Asia/Seoul \
    HOST=0.0.0.0 \
    PORT=4173

# 서버는 Node 기본 기능만 사용하므로 실행 이미지에는 패키지를 설치하지 않는다.
WORKDIR /app
RUN mkdir data && chown node:node data
COPY --chown=node:node package.json ./
COPY --chown=node:node server ./server
COPY --chown=node:node --from=build /app/dist ./dist

USER node
EXPOSE 4173

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:4173/healthz').then((response)=>{if(!response.ok)process.exit(1)}).catch(()=>process.exit(1))"]

CMD ["node", "server/index.mjs"]
