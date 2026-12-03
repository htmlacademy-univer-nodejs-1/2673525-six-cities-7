import { NextFunction, Request, RequestHandler, Response } from 'express';
import multer, { diskStorage } from 'multer';
import { extension } from 'mime-types';
import { Middleware } from './middleware.interface.js';
import { nanoid } from 'nanoid';
import { HttpError } from '../errors/index.js';
import { StatusCodes } from 'http-status-codes';
import { mkdirSync } from 'node:fs';

export class UploadFileMiddleware implements Middleware {
  private readonly handler: RequestHandler;

  constructor(uploadDirectory: string, fieldName: string, allowedMimeTypes?: string[]) {
    mkdirSync(uploadDirectory, { recursive: true });

    const storage = diskStorage({
      destination: uploadDirectory,
      filename: (_req, file, cb) => {
        const ext = extension(file.mimetype);
        cb(null, ext ? `${nanoid()}.${ext}` : nanoid());
      },
    });
    this.handler = multer({
      storage,
      fileFilter: (_req, file, cb) => {
        if (allowedMimeTypes && !allowedMimeTypes.includes(file.mimetype)) {
          cb(new HttpError(
            StatusCodes.BAD_REQUEST,
            `Unsupported file type: ${file.mimetype}`,
            'UploadFileMiddleware'
          ));
          return;
        }
        cb(null, true);
      },
    }).single(fieldName);
  }

  public execute(req: Request, res: Response, next: NextFunction): void {
    this.handler(req, res, next);
  }
}
