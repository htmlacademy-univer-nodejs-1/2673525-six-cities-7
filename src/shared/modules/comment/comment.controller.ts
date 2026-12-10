import { inject, injectable } from 'inversify';
import { Request, Response } from 'express';
import { BaseController, DocumentExistsMiddleware, HttpMethod, PrivateRouteMiddleware, ValidateDtoMiddleware, ValidateObjectIdMiddleware } from '../../libs/rest/index.js';
import { Component } from '../../types/index.js';
import { Logger } from '../../libs/logger/index.js';
import { CommentService } from './comment-service.interface.js';
import { OfferService } from '../offer/index.js';
import { fillDTO } from '../../helpers/index.js';
import { CommentRdo } from './rdo/comment.rdo.js';
import { CommentEntity, CreateCommentDto } from './index.js';
import { DocumentType } from '@typegoose/typegoose';

@injectable()
export default class CommentController extends BaseController {
  constructor(
    @inject(Component.Logger) protected readonly logger: Logger,
    @inject(Component.CommentService) private readonly commentService: CommentService,
    @inject(Component.OfferService) private readonly offerService: OfferService,
  ) {
    super(logger);

    this.logger.info('Register routes for CommentController…');
    this.addRoute({
      path: '/:offerId/comments',
      method: HttpMethod.Get,
      handler: this.index,
      middlewares: [
        new ValidateObjectIdMiddleware('offerId'),
        new DocumentExistsMiddleware(this.offerService, 'Offer', 'offerId'),
      ]
    });
    this.addRoute({
      path: '/:offerId/comments',
      method: HttpMethod.Post,
      handler: this.create,
      middlewares: [
        new PrivateRouteMiddleware(),
        new ValidateObjectIdMiddleware('offerId'),
        new ValidateDtoMiddleware(CreateCommentDto),
        new DocumentExistsMiddleware(this.offerService, 'Offer', 'offerId'),
      ]
    });
  }

  public async index(req: Request, res: Response): Promise<void> {
    const offerId = req.params.offerId as string;

    const comments = await this.commentService.findByOfferId(offerId);

    const responseData = fillDTO(
      CommentRdo,
      comments.map((comment) => this.toCommentResponseData(comment))
    );

    this.ok(res, responseData);
  }

  public async create(req: Request, res: Response): Promise<void> {
    const offerId = req.params.offerId as string;

    const comment = await this.commentService.create(
      offerId, {
        ...(req.body as CreateCommentDto),
        author: req.tokenPayload.id,
      });

    const responseData = fillDTO(
      CommentRdo,
      this.toCommentResponseData(comment)
    );

    this.created(res, responseData);
  }

  private toCommentResponseData(
    comment: DocumentType<CommentEntity>
  ) {
    return {
      ...comment.toObject({ virtuals: true }),
      id: comment._id.toString(),
    };
  }
}
