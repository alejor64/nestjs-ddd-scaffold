FROM node:22-alpine

WORKDIR /app

COPY package*.json ./

RUN npm i

COPY . .

ARG PORT
ENV PORT=$PORT

ARG NODE_ENV
ENV NODE_ENV=$NODE_ENV

ARG DATABASE_URL
ENV DATABASE_URL=$DATABASE_URL

RUN npm run prisma:migrate:deploy
RUN npm run prisma:generate
RUN npm run prisma:status

RUN npm run build

EXPOSE ${PORT:-3000}

CMD node dist/main
