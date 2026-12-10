import { inject, injectable } from 'inversify';
import { Request, Response } from 'express';
import {
  BaseController,
  DocumentExistsMiddleware,
  HttpMethod,
  PrivateRouteMiddleware,
  ValidateObjectIdMiddleware,
} from '../../libs/rest/index.js';
import { Logger } from '../../libs/logger/index.js';
import { Component } from '../../types/index.js';
import { OfferManagementService, OfferPreviewRdo, OfferService } from '../offer/index.js';
import { fillDTO } from '../../helpers/index.js';

@injectable()
export class FavoriteController extends BaseController {
  constructor(
    @inject(Component.Logger) protected readonly logger: Logger,
    @inject(Component.OfferService) private readonly offerService: OfferService,
    @inject(Component.OfferManagementService) private readonly offerManagementService: OfferManagementService,
  ) {
    super(logger);
    this.logger.info('Register routes for FavoriteController...');
    this.addRoute({
      path: '/',
      method: HttpMethod.Get,
      handler: this.index,
      middlewares: [new PrivateRouteMiddleware()],
    });
    this.addRoute({
      path: '/:offerId',
      method: HttpMethod.Post,
      handler: this.create,
      middlewares: [
        new PrivateRouteMiddleware(),
        new ValidateObjectIdMiddleware('offerId'),
        new DocumentExistsMiddleware(this.offerService, 'Offer', 'offerId'),
      ],
    });
    this.addRoute({
      path: '/:offerId',
      method: HttpMethod.Delete,
      handler: this.delete,
      middlewares: [
        new PrivateRouteMiddleware(),
        new ValidateObjectIdMiddleware('offerId'),
        new DocumentExistsMiddleware(this.offerService, 'Offer', 'offerId'),
      ],
    });
  }

  public async index(_req: Request, _res: Response): Promise<void> {
    const offers = await this.offerManagementService.findFavorites(_req.tokenPayload.id);

    const responseData = fillDTO(
      OfferPreviewRdo,
      offers.map((offer) => ({
        ...offer.toObject({ virtuals: true }),
        id: offer._id.toString(),
        isFavorite: true,
      }))
    );

    this.ok(_res, responseData);
  }

  public async create(_req: Request, _res: Response): Promise<void> {
    await this.offerManagementService.addFavorite(
      _req.tokenPayload.id,
      { offerId: _req.params.offerId as string }
    );

    this.noContent(_res);
  }

  public async delete(_req: Request, _res: Response): Promise<void> {
    await this.offerManagementService.removeFavorite(
      _req.tokenPayload.id,
      { offerId: _req.params.offerId as string }
    );

    this.noContent(_res);
  }
}
