export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

export const compressPhoto = (
  file: File,
  maxDimension = 1400,
  maxLength = 1_300_000,
  mime = "image/jpeg",
): Promise<string> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    const objectUrl = URL.createObjectURL(file);
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");
      if (!context) {
        reject(new Error("Не удалось подготовить фото к сохранению"));
        return;
      }

      const initialScale = Math.min(1, maxDimension / Math.max(image.width, image.height));
      let scale = initialScale;
      try {
        for (let attempt = 0; attempt < 5; attempt += 1) {
          canvas.width = Math.max(1, Math.round(image.width * scale));
          canvas.height = Math.max(1, Math.round(image.height * scale));
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          for (const quality of [0.78, 0.65, 0.52]) {
            const compressed = canvas.toDataURL(mime, quality);
            if (compressed.startsWith("data:image/") && compressed.length <= maxLength) {
              resolve(compressed);
              return;
            }
          }
          scale *= 0.75;
        }
      } catch {
        reject(new Error("Не удалось сжать фото"));
        return;
      }
      reject(new Error("Фото слишком большое даже после сжатия"));
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Не удалось прочитать файл изображения"));
    };
    image.src = objectUrl;
  });
