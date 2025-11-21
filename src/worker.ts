import dotenv from 'dotenv';
import { consumeFromQueue } from './queue/rabbitmq';
import { query } from './db/db';
import { postToAllPlatforms } from './services/socialMediaApi';

dotenv.config();

// Worker servisi
async function processMessage(message: any): Promise<void> {
  try {
    console.log(`Gönderi işleniyor: Post ID ${message.postId}`);

    const result = await query(
      'SELECT * FROM posts WHERE id = $1',
      [message.postId]
    );

    if (result.rows.length === 0) {
      throw new Error(`Gönderi bulunamadı: ${message.postId}`);
    }

    const post = result.rows[0];

    if (post.status !== 'PENDING') {
      console.log(`Gönderi zaten işlenmiş: ${post.status}`);
      return;
    }

    // Zamanlanmış tarihi kontrol et
    const scheduledAt = new Date(post.scheduled_at);
    const now = new Date();

    if (scheduledAt > now) {
      console.log(
        `Gönderi henüz zamanı gelmedi. Planlanan: ${scheduledAt.toISOString()}`
      );
      return;
    }

    await query(
      'UPDATE posts SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
      ['PROCESSING', post.id]
    );

    // Sosyal medya API'lerine gönder
    console.log(`Sosyal medya API'lerine gönderiliyor...`);
    const apiResults = await postToAllPlatforms({
      content: post.content,
      scheduledAt: scheduledAt,
    });

    // Kontrol et
    const allSuccess =
      apiResults.instagram.success && apiResults.twitter.success;

    if (allSuccess) {
      // Başarılı, durumu PUBLISHED yap
      await query(
        'UPDATE posts SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
        ['PUBLISHED', post.id]
      );
      console.log(`Gönderi başarıyla yayınlandı: Post ID ${post.id}`);
    } else {
      // Hata var, durumu FAILED yap
      const errors = [
        apiResults.instagram.error,
        apiResults.twitter.error,
      ]
        .filter(Boolean)
        .join('; ');

      await query(
        'UPDATE posts SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
        ['FAILED', post.id]
      );
      console.error(`Gönderi yayınlanamadı: Post ID ${post.id} - ${errors}`);
    }
  } catch (error: any) {
    console.error('Mesaj işleme hatası:', error);
    throw error; // Mesajı tekrar kuyruğa eklemek için
  }
}

async function startWorker() {
  try {
    console.log('Worker servisi başlatılıyor...');

    // RabbitMQ'dan mesajları dinle
    await consumeFromQueue(processMessage);

    console.log('Worker servisi çalışıyor. Mesajlar bekleniyor...');
  } catch (error) {
    console.error('Worker başlatılamadı:', error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('Worker kapatılıyor...');
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('Worker kapatılıyor...');
  process.exit(0);
});


startWorker();



