import { inject, injectable } from 'inversify';
import { Request, Response } from 'express';
import { BaseController, DocumentExistsMiddleware, HttpMethod, PrivateRouteMiddleware, ValidateDtoMiddleware, ValidateObjectIdMiddleware } from '../../libs/rest/index.js';
import { Logger } from '../../libs/logger/index.js';
import { City, CityEnum, Component } from '../../types/index.js';
import { OfferService } from './offer-service.interface.js';
import { OfferRdo } from './rdo/offer.rdo.js';
import { fillDTO } from '../../helpers/index.js';
import { CreateOfferDto } from './dto/create-offer.dto.js';
import { OfferPreviewRdo } from './rdo/offer-preview.rdo.js';
import { OfferManagementService } from './offer-management/offer-management-service.interface.js';
import { UpdateOfferDto } from './dto/update-offer.dto.js';
import { HttpError } from '../../libs/rest/errors/index.js';
import { StatusCodes } from 'http-status-codes';
import { DocumentType, isDocument } from '@typegoose/typegoose';
import { OfferEntity } from './index.js';
import { UserService } from '../user/user-service.interface.js';

@injectable()
export class OfferController extends BaseController {
  constructor(
    @inject(Component.Logger) protected readonly logger: Logger,
    @inject(Component.OfferService) private readonly offerService: OfferService,
    @inject(Component.OfferManagementService) private readonly offerManagementService: OfferManagementService,
    @inject(Component.UserService) private readonly userService: UserService,
  ) {
    super(logger);

    this.logger.info('Register routes for OfferController...');

    this.addRoute({ path: '/', method: HttpMethod.Get, handler: this.index });
    this.addRoute({
      path: '/',
      method: HttpMethod.Post,
      handler: this.create,
      middlewares: [
        new PrivateRouteMiddleware(),
        new ValidateDtoMiddleware(CreateOfferDto)
      ]
    });
    this.addRoute({ path: '/premium/:city', method: HttpMethod.Get, handler: this.premium, });
    this.addRoute({
      path: '/:offerId',
      method: HttpMethod.Get,
      handler: this.show,
      middlewares: [
        new ValidateObjectIdMiddleware('offerId'),
        new DocumentExistsMiddleware(this.offerService, 'Offer', 'offerId'),
      ]
    });
    this.addRoute({
      path: '/:offerId',
      method: HttpMethod.Put,
      handler: this.update,
      middlewares: [
        new PrivateRouteMiddleware(),
        new ValidateObjectIdMiddleware('offerId'),
        new ValidateDtoMiddleware(UpdateOfferDto),
        new DocumentExistsMiddleware(this.offerService, 'Offer', 'offerId'),
      ]
    });
    this.addRoute({
      path: '/:offerId',
      method: HttpMethod.Delete,
      handler: this.delete,
      middlewares: [
        new PrivateRouteMiddleware(),
        new ValidateObjectIdMiddleware('offerId'),
        new DocumentExistsMiddleware(this.offerService, 'Offer', 'offerId'),
      ]
    });
  }

  public async index(req: Request, res: Response): Promise<void> {
    const limit = this.parseLimit(req.query.limit);

    const offers = await this.offerService.find(limit);
    const favoriteIds = await this.getFavoriteIds(req);

    const responseData = fillDTO(
      OfferPreviewRdo,
      offers.map((offer) => this.toOfferResponseData(offer, favoriteIds))
    );

    this.ok(res, responseData);
  }

  public async create(
    req: Request,
    res: Response
  ): Promise<void> {
    const offer = await this.offerService.create({
      ...(req.body as CreateOfferDto),
      author: req.tokenPayload.id,
    });

    await offer.populate('author');

    const responseData = fillDTO(
      OfferRdo,
      this.toOfferResponseData(offer)
    );

    this.created(res, responseData);
  }

  public async show(req: Request, res: Response): Promise<void> {
    const offerId = req.params.offerId as string;
    const offer = await this.findOfferOrFail(offerId);
    const favoriteIds = await this.getFavoriteIds(req);

    const responseData = fillDTO(
      OfferRdo,
      this.toOfferResponseData(offer, favoriteIds)
    );
    this.ok(res, responseData);
  }

  public async premium(req: Request, res: Response): Promise<void> {
    const city = this.parseCity(req.params.city);
    const offers = await this.offerService.findPremiumByCity(city);
    const favoriteIds = await this.getFavoriteIds(req);

    const responseData = fillDTO(
      OfferPreviewRdo,
      offers.map((offer) => this.toOfferResponseData(offer, favoriteIds))
    );
    this.ok(res, responseData);
  }

  public async update(
    req: Request,
    res: Response
  ): Promise<void> {
    const userId = req.tokenPayload.id;
    const offerId = req.params.offerId as string;
    const existingOffer = await this.findOfferOrFail(offerId);
    this.checkOfferOwner(existingOffer, userId);
    const updatedOffer = await this.offerService.updateById(
      offerId,
      req.body as UpdateOfferDto
    );

    if (!updatedOffer) {
      throw new HttpError(StatusCodes.NOT_FOUND,
        `Offer with id ${offerId} not found.`, 'OfferController');
    }

    const favoriteIds = await this.getFavoriteIds(req);

    const responseData = fillDTO(
      OfferRdo,
      this.toOfferResponseData(updatedOffer, favoriteIds)
    );

    this.ok(res, responseData);
  }

  public async delete(
    req: Request,
    res: Response
  ): Promise<void> {
    const userId = req.tokenPayload.id;
    const offerId = req.params.offerId as string;

    const offer = await this.findOfferOrFail(offerId);

    this.checkOfferOwner(offer, userId);

    await this.offerManagementService.delete(
      offerId,
      userId
    );

    this.noContent(res);
  }

  private async findOfferOrFail(
    offerId: string
  ): Promise<DocumentType<OfferEntity>> {
    const offer = await this.offerService.findById(offerId);
    if (!offer) {
      throw new HttpError(StatusCodes.NOT_FOUND,
        `Offer with id ${offerId} not found.`, 'OfferController');
    }
    return offer;
  }

  private checkOfferOwner(
    offer: DocumentType<OfferEntity>,
    userId: string
  ): void {
    const author = offer.author;

    if (!author) {
      throw new HttpError(
        StatusCodes.CONFLICT,
        'Offer has no existing author',
        'OfferController'
      );
    }

    const authorId = isDocument(author)
      ? author._id.toString()
      : author.toString();

    if (authorId !== userId) {
      throw new HttpError(
        StatusCodes.FORBIDDEN,
        'Only the author can modify this offer',
        'OfferController'
      );
    }
  }

  private async getFavoriteIds(req: Request): Promise<Set<string>> {
    if (!req.tokenPayload) {
      return new Set();
    }

    const ids = await this.userService.findFavoriteIds(req.tokenPayload.id);
    return new Set(ids ?? []);
  }

  private toOfferResponseData(
    offer: DocumentType<OfferEntity>,
    favoriteIds: Set<string> = new Set()
  ) {
    const id = offer._id.toString();

    return {
      ...offer.toObject({ virtuals: true }),
      id,
      isFavorite: favoriteIds.has(id),
    };
  }

  private parseLimit(raw: unknown): number | undefined {
    if (raw === undefined) {
      return undefined;
    }

    const value = typeof raw === 'string' && /^[1-9]\d*$/.test(raw) ? Number(raw) : NaN;

    if (!Number.isSafeInteger(value)) {
      throw new HttpError(
        StatusCodes.BAD_REQUEST,
        'Query parameter "limit" must be a positive integer',
        'OfferController'
      );
    }

    return value;
  }

  private parseCity(raw: unknown): City {
    if (typeof raw !== 'string' || !(Object.values(CityEnum) as string[]).includes(raw)) {
      throw new HttpError(
        StatusCodes.BAD_REQUEST,
        `Unknown city "${raw}". Allowed: ${Object.values(CityEnum).join(', ')}`,
        'OfferController'
      );
    }

    return raw as City;
  }
}
