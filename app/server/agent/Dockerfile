# One recap job: a headless Claude agent that may only fetch from the Deezer API. Input in $INPUT, result on stdout.
FROM node:22-alpine
RUN npm install -g @anthropic-ai/claude-code@2.1.332
COPY prompt.md /app/prompt.md
USER node
WORKDIR /home/node
CMD ["sh", "-c", "claude -p \"$INPUT\" --system-prompt-file /app/prompt.md --model sonnet --tools WebFetch --allowedTools 'WebFetch(domain:api.deezer.com)' --output-format json"]
