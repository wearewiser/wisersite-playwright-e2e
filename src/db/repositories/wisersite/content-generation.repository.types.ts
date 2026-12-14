/** One completed generation, as stored in `content.ai_content_generation`. */
export type StoredGeneration = {
  id: string;
  title: string;
  contentType: string;
  tone: string;
  content: string;
  generatedAt: Date;
};
