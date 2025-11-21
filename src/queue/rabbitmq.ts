import { connect, Connection, Channel } from "amqplib";
import * as dotenv from "dotenv";

dotenv.config();

const RABBITMQ_URL = process.env.RABBITMQ_URL || "amqp://localhost:5672";
const QUEUE_NAME = "post_queue";

let connection: Connection | null = null;
let channel: Channel | null = null;

// RabbitMQ bağlantısı
export async function connectRabbitMQ(): Promise<Channel> {
  try {
    if (!connection) {
      console.log("RabbitMQ bağlantısı kuruluyor..."); 
      connection = (await connect(RABBITMQ_URL)) as unknown as Connection;
      console.log("RabbitMQ bağlantısı başarılı!");

      if (connection) {
        connection.on("error", (err) => {
          console.error("RabbitMQ bağlantı hatası:", err);
          connection = null;
          channel = null;
        });

        connection.on("close", () => {
          console.log("RabbitMQ bağlantısı kapatıldı");
          connection = null;
          channel = null;
        });
      }
    }

     if (!channel && connection) {
       channel = await (connection as any).createChannel();

       if (!channel) {
         throw new Error("RabbitMQ channel oluşturulamadı.");
       }
       
       await channel.assertQueue(QUEUE_NAME, {
         durable: true, // kuyruk kalıcı olsun 
       });
       console.log(`Kuyruk hazır: ${QUEUE_NAME}`);
     }

     if (!channel) {
       throw new Error("RabbitMQ channel oluşturulamadı.");
     }

    return channel;
  } catch (error) {
    console.error("RabbitMQ bağlantı hatası:", error);
    throw error;
  }
}

// Mesaj gönder
export async function sendToQueue(message: any): Promise<boolean> {
  try {
    const ch = await connectRabbitMQ();
    const messageBuffer = Buffer.from(JSON.stringify(message));

    const sent = ch.sendToQueue(QUEUE_NAME, messageBuffer, {
      persistent: true, // Mesaj kalıcı olsun
    });

    if (sent) {
      console.log(`Mesaj kuyruğa gönderildi: ${JSON.stringify(message)}`);
      return true;
    } else {
      console.warn("Mesaj gönderilemedi (kuyruk dolu olabilir)");
      return false;
    }
  } catch (error) {
    console.error("Mesaj gönderme hatası:", error);
    return false;
  }
}

// worker için
export async function consumeFromQueue(
  callback: (message: any) => Promise<void>
): Promise<void> {
  try {
    const ch = await connectRabbitMQ();

    await ch.consume(
      QUEUE_NAME,
      async (msg) => {
        if (msg) {
          try {
            const content = JSON.parse(msg.content.toString());
            console.log(`Mesaj alındı: ${JSON.stringify(content)}`);
            await callback(content);

            ch.ack(msg);
            console.log(
              `Mesaj işlendi: ${content.id || content.postId || "unknown"}`
            );
          } catch (error) {
            console.error("Mesaj işleme hatası:", error);
            ch.nack(msg, false, true);
          }
        }
      },
      {
        noAck: false
      }
    );

    console.log(`Kuyruk dinleniyor: ${QUEUE_NAME}`);
  } catch (error) {
    console.error("Kuyruk dinleme hatası:", error);
    throw error;
  }
}

// Bağlantıyı kapat
export async function closeRabbitMQ(): Promise<void> {
  try {
    if (channel) {
      await channel.close();
      channel = null;
    }
    if (connection) {
      await (connection as any).close();
      connection = null;
    }
    console.log("RabbitMQ bağlantısı kapatıldı");
  } catch (error) {
    console.error("RabbitMQ kapatma hatası:", error);
  }
}

// Bağlantı durumunu kontrol et
export async function testRabbitMQConnection(): Promise<boolean> {
  try {
    const ch = await connectRabbitMQ();
    return ch !== null;
  } catch (error) {
    return false;
  }
}

export { QUEUE_NAME };
