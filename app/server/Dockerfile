FROM node:22-alpine
RUN apk add --no-cache ffmpeg
WORKDIR /app
COPY server.mjs recap-facts.mjs ./
ENV DATA_DIR=/data
EXPOSE 8080
CMD ["node", "server.mjs"]
