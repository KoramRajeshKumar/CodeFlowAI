FROM node:20-alpine

# Install C, C++, Python, and Java toolchains for interactive execution
RUN apk add --no-cache gcc g++ musl-dev python3 openjdk17-jdk

WORKDIR /app
COPY terminal-server.mjs ./terminal-server.mjs

ENV TERMINAL_SERVER_HOST=0.0.0.0
EXPOSE 8787

CMD ["node", "terminal-server.mjs"]
