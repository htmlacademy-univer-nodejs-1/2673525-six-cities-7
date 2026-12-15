import { UserService } from './user-service.interface.js';
import { DocumentType, types } from '@typegoose/typegoose';
import { UserEntity } from './user.entity.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { inject, injectable } from 'inversify';
import { Component } from '../../types/index.js';
import { Logger } from '../../libs/logger/index.js';
import { Types } from 'mongoose';
import { ChangeFavoriteDto } from './dto/change-favorite.dto.js';

@injectable()
export class DefaultUserService implements UserService {
  constructor(
    @inject(Component.Logger) private readonly logger: Logger,
    @inject(Component.UserModel) private readonly userModel: types.ModelType<UserEntity>
  ) { }

  public async create(dto: CreateUserDto, salt: string): Promise<DocumentType<UserEntity>> {
    const user = new UserEntity({ ...dto, avatarUrl: undefined });
    user.setPassword(dto.password, salt);

    const result = await this.userModel.create(user);
    this.logger.info(`New user created: ${user.email}`);

    return result;
  }

  public async findById(id: string): Promise<DocumentType<UserEntity> | null> {
    return this.userModel
      .findById(id)
      .exec();
  }

  public async findByEmail(email: string): Promise<DocumentType<UserEntity> | null> {
    return this.userModel
      .findOne({ email })
      .exec();
  }

  public async findOrCreate(dto: CreateUserDto, salt: string): Promise<DocumentType<UserEntity>> {
    const existedUser = await this.findByEmail(dto.email);

    if (existedUser) {
      return existedUser;
    }

    return this.create(dto, salt);
  }

  public async findByEmailWithPassword(email: string): Promise<DocumentType<UserEntity> | null> {
    return this.userModel
      .findOne({ email })
      .select('+password')
      .exec();
  }

  public async addFavorite(
    userId: string,
    dto: ChangeFavoriteDto
  ): Promise<DocumentType<UserEntity> | null> {
    return this.userModel
      .findByIdAndUpdate(
        userId,
        {
          $addToSet: {
            favoriteOffers: new Types.ObjectId(dto.offerId),
          },
        },
        { new: true }
      )
      .exec();
  }

  public async removeFavorite(
    userId: string,
    dto: ChangeFavoriteDto
  ): Promise<DocumentType<UserEntity> | null> {
    return this.userModel
      .findByIdAndUpdate(
        userId,
        {
          $pull: {
            favoriteOffers: new Types.ObjectId(dto.offerId),
          },
        },
        { new: true }
      )
      .exec();
  }

  public async findFavoriteIds(userId: string): Promise<string[] | null> {
    const user = await this.userModel
      .findById(userId)
      .select('favoriteOffers')
      .exec();

    if (!user) {
      return null;
    }

    return (user.favoriteOffers ?? [])
      .map((offerId) => offerId.toString());
  }

  public async removeOfferFromFavorites(offerId: string): Promise<number> {
    const result = await this.userModel
      .updateMany(
        {
          favoriteOffers: new Types.ObjectId(offerId),
        },
        {
          $pull: {
            favoriteOffers: new Types.ObjectId(offerId),
          },
        }
      )
      .exec();

    return result.modifiedCount;
  }

  public async exists(documentId: string): Promise<boolean> {
    return (await this.userModel.exists({ _id: documentId })) !== null;
  }

  public async setAvatar(userId: string, avatarUrl: string) {
    return this.userModel
      .findByIdAndUpdate(userId, { avatarUrl }, { new: true })
      .exec();
  }
}
