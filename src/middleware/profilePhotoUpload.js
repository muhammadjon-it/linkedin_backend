// Imports
import multer from "multer";
import { getImageExtension } from "../utils/imageValidation.js";

const maxFileSize = 5 * 1024 * 1024;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxFileSize + 1, files: 2, fields: 0 },
}).fields([
  { name: "avatar", maxCount: 1 },
  { name: "cover", maxCount: 1 },
]);

// Upload
export default function parseProfilePhotos(req, res, next) {
  if (!req.is("multipart/form-data")) return next();

  upload(req, res, (error) => {
    if (error) {
      if (error instanceof multer.MulterError) {
        if (error.code === "LIMIT_FILE_SIZE") {
          return res.status(413).json({ message: "Each photo must be 5 MB or smaller" });
        }
        return res.status(400).json({ message: "Upload one avatar or cover photo per field, without other fields" });
      }

      if (["Multipart: Boundary not found", "Unexpected end of form",
        "Unexpected end of file", "Malformed part header"].includes(error.message)) {
        return res.status(400).json({ message: "Invalid photo upload" });
      }

      return next(error);
    }

    const files = Object.values(req.files ?? {}).flat();
    if (files.length === 0) return res.status(400).json({ message: "Choose a photo to upload" });

    const photos = [];

    for (const file of files) {
      if (file.size > maxFileSize) {
        return res.status(413).json({ message: "Each photo must be 5 MB or smaller" });
      }

      const extension = getImageExtension(file.mimetype, file.buffer);
      if (!extension) {
        return res.status(415).json({ message: "Choose a valid JPG, PNG, or WEBP image" });
      }

      photos.push({ fieldName: file.fieldname, buffer: file.buffer, extension });
    }

    req.profilePhotos = photos;
    return next();
  });
}
