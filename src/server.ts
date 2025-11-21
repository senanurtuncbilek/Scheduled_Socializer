import express, { Request, Response } from 'express';
import dotenv from 'dotenv';
import { testDatabaseConnection, initializeDatabase } from './db/db';
import { testRabbitMQConnection } from './queue/rabbitmq';
import uploadRoutes from './routes/upload';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/', (req: Request, res: Response) => {
  res.json({
    message: 'Scheduled Socializer API',
    version: '1.0.0',
    status: 'running'
  });
});

app.use('/api/upload', uploadRoutes);

app.get('/health', async (req: Request, res: Response) => {
  try {
    const dbStatus = await testDatabaseConnection();
    const rabbitmqStatus = await testRabbitMQConnection();
    res.json({
      status: 'ok',
      database: dbStatus ? 'connected' : 'disconnected',
      rabbitmq: rabbitmqStatus ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'Health check failed'
    });
  }
});


async function startServer() {
  try {
    console.log('Veritabanı bağlantısı test ediliyor...');
    const dbConnected = await testDatabaseConnection();
    
    if (dbConnected) {
      console.log('Veritabanı bağlantısı başarılı!');
      console.log('Veritabanı tabloları oluşturuluyor...');
      await initializeDatabase();
      console.log('Veritabanı tabloları hazır!');
    } else {
      console.log('Veritabanı bağlantısı başarısız! Lütfen .env dosyanızı kontrol edin.');
    }


    console.log('RabbitMQ bağlantısı test ediliyor...');
    const rabbitmqConnected = await testRabbitMQConnection();
    if (rabbitmqConnected) {
      console.log('RabbitMQ bağlantısı başarılı!');
    } else {
      console.log('RabbitMQ bağlantısı başarısız! RabbitMQ servisi çalışmıyor olabilir.');
    }

    app.listen(PORT, () => {
      console.log(`Sunucu http://localhost:${PORT} adresinde çalışıyor`);
      console.log(`API Endpoints:`);
      console.log(`GET  / - Ana sayfa`);
      console.log(`GET  /health - Sağlık kontrolü`);
      console.log(`POST /api/upload - Excel dosyası yükleme`);
    });
  } catch (error) {
    console.error('Sunucu başlatılırken hata oluştu:', error);
    process.exit(1);
  }
}

startServer();

