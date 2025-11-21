import cron from 'node-cron';
import dotenv from 'dotenv';
import { query } from './db/db';
import { sendToQueue } from './queue/rabbitmq';

dotenv.config();

// Scheduler servisi - Zamanlanmış gönderileri kontrol eder ve RabbitMQ'ya gönderir
async function checkScheduledPosts(): Promise<void> {
  try {
    console.log('Zamanlanmış gönderiler kontrol ediliyor...');

    const now = new Date();

    // Zamanı gelmiş ve PENDING durumunda olan gönderileri bul
    const result = await query(
      `SELECT id, content, scheduled_at, status 
       FROM posts 
       WHERE status = 'PENDING' 
       AND scheduled_at <= $1 
       ORDER BY scheduled_at ASC 
       LIMIT 10`,
      [now]
    );

    if (result.rows.length === 0) {
      console.log('Yayınlanacak gönderi bulunamadı.');
      return;
    }

    console.log(`${result.rows.length} gönderi bulundu. RabbitMQ'ya gönderiliyor...`);

    // Her gönderiyi RabbitMQ'ya gönder
    for (const post of result.rows) {
      try {
        const sent = await sendToQueue({
          postId: post.id,
          content: post.content,
          scheduledAt: post.scheduled_at,
          status: post.status,
        });

        if (sent) {
          console.log(`Gönderi kuyruğa eklendi: Post ID ${post.id}`);
        } else {
          console.warn(`Gönderi kuyruğa eklenemedi: Post ID ${post.id}`);
        }
      } catch (error) {
        console.error(`Gönderi kuyruğa eklenirken hata: Post ID ${post.id}`, error);
      }
    }
  } catch (error) {
    console.error('Scheduler hatası:', error);
  }
}



async function startScheduler() {
  try {
    console.log('Scheduler servisi başlatılıyor...');

 
    const cronExpression = process.env.SCHEDULER_CRON || '*/1 * * * *'; // 1 dakikada

    cron.schedule(cronExpression, async () => {
      console.log(`Scheduler çalıştı: ${new Date().toISOString()}`);
      await checkScheduledPosts();
    });

    console.log(`Scheduler aktif. Cron: ${cronExpression}`);
    console.log('İlk kontrol 1 dakika sonra yapılacak...');


    await checkScheduledPosts();
  } catch (error) {
    console.error('Scheduler başlatılamadı:', error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n  Scheduler kapatılıyor...');
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\n Scheduler kapatılıyor...');
  process.exit(0);
});


startScheduler();



