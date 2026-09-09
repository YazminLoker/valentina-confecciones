FROM node:22-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY *.cjs *.json *.sql ./
ENV NODE_ENV=production
USER node
EXPOSE 3001
CMD ["node", "index.cjs"]
