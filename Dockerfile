# Node.js base image
FROM node:18-alpine

# Çalışma dizini
WORKDIR /app

# package.json ve package-lock.json'ı kopyala
COPY package*.json ./

# Bağımlılıkları yükle
RUN npm ci

# Kaynak kodları kopyala
COPY . .

# TypeScript'i derle
RUN npm run build

# Port
EXPOSE 3000

# Varsayılan komut (API sunucusu)
CMD ["npm", "start"]



