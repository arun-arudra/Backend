FROM node:18-alpine AS build

WORKDIR /app

COPY package*.json ./

RUN npm install

COPY . .

#Stage 2

FROM node:18-alpine

WORKDIR /app

COPY --from=build /app .

EXPOSE 3000

CMD [ "npm", "run", "dev" ]
