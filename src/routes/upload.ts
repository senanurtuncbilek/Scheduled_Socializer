import express, { Request, Response } from "express";
import multer from "multer";
import * as XLSX from "xlsx";
import path from "path";
import fs from "fs";
import { query } from "../db/db";
import { sendToQueue } from "../queue/rabbitmq";

const router = express.Router();



const uploadsDir = path.join(__dirname, "../../uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Multer yapısı
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, "excel-" + uniqueSuffix + path.extname(file.originalname));
  },
});


const fileFilter = (
  req: any,
  file: Express.Multer.File, // sadece excel dosylarını kabul et
  cb: multer.FileFilterCallback
) => {
  const allowedMimes = [
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.ms-excel",
    "text/csv",
  ];

  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error("Sadece Excel dosyaları (.xlsx, .xls) yüklenebilir!"));
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, //10mb
  },
});

// POST /api/upload - Excel dosyası yükleme endpoint'i
router.post(
  "/",
  upload.single("excelFile"),
  async (req: Request, res: Response) => {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Lütfen bir Excel dosyası yükleyin!",
      });
    }

    try {
      console.log(`Yüklenen dosya: ${req.file.filename}`);

      // Excel dosyasını oku
      const workbook = XLSX.readFile(req.file.path);
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];

      //JSON formatına çevir
      const data = XLSX.utils.sheet_to_json(worksheet, {
        raw: false,
        dateNF: "YYYY-MM-DD HH:mm:ss",
      });

      //dosyayı sil
      if (!Array.isArray(data) || data.length === 0) {
        fs.unlinkSync(req.file.path);
        return res.status(400).json({
          success: false,
          message: "Excel dosyası boş veya geçersiz format!",
        });
      }

      console.log(`${data.length} satır veri bulundu.`);

      // Veritabanına kaydet
      const insertedRows: any[] = [];
      let excelRowId = 1;

      for (const row of data) {
        const content =
          (row as any).content ||
          (row as any).Content ||
          (row as any).CONTENT ||
          "";
        const scheduledAt =
          (row as any).scheduled_at ||
          (row as any).Scheduled_At ||
          (row as any).SCHEDULED_AT ||
          null;

        if (!content || !scheduledAt) {
          console.warn(
            `Satır ${excelRowId} atlandı: Eksik veri (content veya scheduled_at)`
          );
          excelRowId++;
          continue;
        }

        // Tarih formatı
        let scheduledDate: Date;
        try {
          scheduledDate = new Date(scheduledAt);
          if (isNaN(scheduledDate.getTime())) {
            throw new Error("Geçersiz tarih formatı");
          }
        } catch (error) {
          console.warn(
            `Satır ${excelRowId} atlandı: Geçersiz tarih formatı: ${scheduledAt}`
          );
          excelRowId++;
          continue;
        }

        // Veritabanına ekle
        try {
          const result = await query(
            `INSERT INTO posts (content, excel_row_id, scheduled_at, status) 
           VALUES ($1, $2, $3, $4) 
           RETURNING id, content, excel_row_id, scheduled_at, status`,
            [content, excelRowId, scheduledDate, "PENDING"]
          );

          const post = result.rows[0];
          insertedRows.push(post);

          // Sadece zamanı gelmiş gönderileri RabbitMQ'ya gönder
          // Zamanı gelmemiş olanlar Scheduler tarafından işlenecek
          const postScheduledDate = new Date(post.scheduled_at);
          const now = new Date();

          if (postScheduledDate <= now) {
            // Zamanı gelmiş - hemen RabbitMQ'ya gönder
            try {
              await sendToQueue({
                postId: post.id,
                content: post.content,
                scheduledAt: post.scheduled_at,
                status: post.status,
              });
              console.log(`Zamanı gelmiş gönderi kuyruğa eklendi: Post ID ${post.id}`);
            } catch (queueError) {
              console.warn(
                `RabbitMQ'ya mesaj gönderilemedi (Post ID: ${post.id}):`,
                queueError
              );
            }
          } else {
            // Zamanı gelmemiş - Scheduler işleyecek
            console.log(
              `Gönderi zamanı gelmedi, Scheduler işleyecek: Post ID ${post.id} (${postScheduledDate.toISOString()})`
            );
          }

          excelRowId++;
        } catch (dbError) {
          console.error(
            `Satır ${excelRowId} veritabanına eklenirken hata:`,
            dbError
          );
          excelRowId++;
        }
      }

      // Geçici dosyayı sil
      fs.unlinkSync(req.file.path);

      res.json({
        success: true,
        message: `${insertedRows.length} gönderi başarıyla kaydedildi.`,
        data: {
          totalRows: data.length,
          insertedRows: insertedRows.length,
          posts: insertedRows,
        },
      });
    } catch (error: any) {
      // Hata durumunda dosyayı temizle
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }

      console.error("Excel işleme hatası:", error);
      res.status(500).json({
        success: false,
        message: "Excel dosyası işlenirken hata oluştu.",
        error: error.message,
      });
    }
  }
);

export default router;



