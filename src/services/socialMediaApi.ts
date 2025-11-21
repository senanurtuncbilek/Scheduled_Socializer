import axios, { AxiosInstance } from 'axios';
import dotenv from 'dotenv';

dotenv.config();

// Harici sosyal medya API'si için interface
interface PostData {
  content: string;
  scheduledAt: Date;
}

interface ApiResponse {
  success: boolean;
  messageId?: string;
  error?: string;
}

// Mock API URL (gerçek API için değiştirilebilir)
const MOCK_API_URL = process.env.MOCK_API_URL || 'https://jsonplaceholder.typicode.com/posts';
const INSTAGRAM_API_URL = process.env.INSTAGRAM_API_URL || '';
const TWITTER_API_URL = process.env.TWITTER_API_URL || '';

// Axios instance oluştur
const createApiClient = (baseURL: string): AxiosInstance => {
  return axios.create({
    baseURL,
    timeout: 10000,
    headers: {
      'Content-Type': 'application/json',
    },
  });
};

// Instagram API'ye gönderi yayınla
export async function postToInstagram(postData: PostData): Promise<ApiResponse> {
  try {
    if (!INSTAGRAM_API_URL) {
      return await postToMockAPI(postData, 'instagram');
    }

    const client = createApiClient(INSTAGRAM_API_URL);
    const response = await client.post('/media', {
      caption: postData.content,
      scheduled_time: postData.scheduledAt.toISOString(),
    });

    return {
      success: true,
      messageId: response.data.id,
    };
  } catch (error: any) {
    console.error('Instagram API hatası:', error.message);
    return {
      success: false,
      error: error.message,
    };
  }
}

// Twitter API'ye gönderi yayınla
export async function postToTwitter(postData: PostData): Promise<ApiResponse> {
  try {
    if (!TWITTER_API_URL) {
      return await postToMockAPI(postData, 'twitter');
    }

    const client = createApiClient(TWITTER_API_URL);
    const response = await client.post('/tweets', {
      text: postData.content,
      scheduled_at: postData.scheduledAt.toISOString(),
    });

    return {
      success: true,
      messageId: response.data.id,
    };
  } catch (error: any) {
    console.error('Twitter API hatası:', error.message);
    return {
      success: false,
      error: error.message,
    };
  }
}

// Mock API'ye gönderi yayınla
async function postToMockAPI(
  postData: PostData,
  platform: string
): Promise<ApiResponse> {
  try {
    const client = createApiClient(MOCK_API_URL);
    const response = await client.post('', {
      title: `[${platform.toUpperCase()}] ${postData.content.substring(0, 50)}...`,
      body: postData.content,
      userId: 1,
      scheduledAt: postData.scheduledAt.toISOString(),
    });

    // Mock API başarılı yanıt
    console.log(`Mock API'ye gönderi yayınlandı (${platform}):`, response.data.id);
    return {
      success: true,
      messageId: response.data.id?.toString(),
    };
  } catch (error: any) {
    console.error(`Mock API hatası (${platform}):`, error.message);
    return {
      success: false,
      error: error.message,
    };
  }
}

// Varsayılan olarak tüm platformlara gönder
export async function postToAllPlatforms(postData: PostData): Promise<{
  instagram: ApiResponse;
  twitter: ApiResponse;
}> {
  const [instagramResult, twitterResult] = await Promise.allSettled([
    postToInstagram(postData),
    postToTwitter(postData),
  ]);

  return {
    instagram:
      instagramResult.status === 'fulfilled'
        ? instagramResult.value
        : { success: false, error: 'Promise rejected' },
    twitter:
      twitterResult.status === 'fulfilled'
        ? twitterResult.value
        : { success: false, error: 'Promise rejected' },
  };
}



