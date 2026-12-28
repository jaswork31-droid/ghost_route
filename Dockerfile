FROM node:22-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY index.html courses.json server.js room.js sim.js store.js world.js party.js names.js config.js ops.js progress.js chat.js doors.js moderate.js ./
ENV NODE_ENV=production PORT=8080 DATA_DIR=/data
VOLUME /data
EXPOSE 8080
CMD ["node","--no-warnings","server.js"]
