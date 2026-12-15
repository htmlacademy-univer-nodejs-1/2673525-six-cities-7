import { inject, injectable } from 'inversify';
import { Request, Response } from 'express';
import {
  AnonymousRouteMiddleware, BaseController, DocumentExistsMiddleware,
  HttpMethod, PrivateRouteMiddleware, UploadFileMiddleware, ValidateDtoMiddleware,
  ValidateObjectIdMiddleware
} from '../../libs/rest/index.js';
import { Logger } from '../../libs/logger/index.js';
import { Component } from '../../types/index.js';
import { CreateUserRequest } from './create-user-request.type.js';
import { CreateUserDto, LoginUserDto, UserRdo, UserService } from './index.js';
import { Config, RestSchema } from '../../libs/config/index.js';
import { HttpError } from '../../libs/rest/errors/index.js';
import { StatusCodes } from 'http-status-codes';
import { fillDTO } from '../../helpers/index.js';
import { LoginUserRequest } from './login-user-request.type.js';
import { LoggedUserRdo } from './rdo/logged-user.rdo.js';
import { AuthService } from '../auth/index.js';

@injectable()
export class UserController extends BaseController {
  constructor(
    @inject(Component.Logger) protected readonly logger: Logger,
    @inject(Component.UserService) private readonly userService: UserService,
    @inject(Component.Config) private readonly configService: Config<RestSchema>,
    @inject(Component.AuthService) private readonly authService: AuthService,
  ) {
    super(logger);
    this.logger.info('Register routes for UserController...');

    this.addRoute({
      path: '/register',
      method: HttpMethod.Post,
      handler: this.create,
      middlewares: [
        new AnonymousRouteMiddleware(),
        new ValidateDtoMiddleware(CreateUserDto)]
    });
    this.addRoute({
      path: '/login',
      method: HttpMethod.Post,
      handler: this.login,
      middlewares: [new ValidateDtoMiddleware(LoginUserDto)]
    });
    this.addRoute({
      path: '/check',
      method: HttpMethod.Get,
      handler: this.checkAuthenticate,
      middlewares: [new PrivateRouteMiddleware()],
    });
    this.addRoute({
      path: '/:userId/avatar',
      method: HttpMethod.Post,
      handler: this.uploadAvatar,
      middlewares: [
        new PrivateRouteMiddleware(),
        new ValidateObjectIdMiddleware('userId'),
        new UploadFileMiddleware(this.configService.get('UPLOAD_DIRECTORY'), 'avatar', ['image/jpeg', 'image/png'],),
        new DocumentExistsMiddleware(this.userService, 'User', 'userId'),
      ]
    });
  }

  public async create(
    { body }: CreateUserRequest,
    res: Response,
  ): Promise<void> {
    const existsUser = await this.userService.findByEmail(body.email);

    if (existsUser) {
      throw new HttpError(
        StatusCodes.CONFLICT,
        `User with email «${body.email}» exists.`,
        'UserController'
      );
    }

    const createdUser = await this.userService.create(
      body,
      this.configService.get('SALT')
    );

    const responseData = fillDTO(UserRdo, {
      ...createdUser.toObject({ virtuals: true }),
      id: createdUser._id.toString(),
    });

    this.created(res, responseData);
  }

  public async login(
    { body }: LoginUserRequest,
    _res: Response,
  ): Promise<void> {
    const user = await this.authService.verify(body);
    const token = await this.authService.authenticate(user);
    const responseData = fillDTO(LoggedUserRdo, {
      email: user.email,
      token,
    });
    this.ok(_res, responseData);
  }

  public async uploadAvatar(req: Request, res: Response): Promise<void> {
    const userId = req.params.userId as string;

    if (req.tokenPayload.id !== userId) {
      throw new HttpError(
        StatusCodes.FORBIDDEN,
        'Resource is forbidden',
        'UserController'
      );
    }

    if (!req.file) {
      throw new HttpError(
        StatusCodes.BAD_REQUEST,
        'File "avatar" is required',
        'UserController'
      );
    }

    const avatarUrl = `/upload/${req.file.filename}`;
    const user = await this.userService.setAvatar(userId, avatarUrl);

    if (!user) {
      throw new HttpError(
        StatusCodes.NOT_FOUND,
        `User with id ${userId} not found.`,
        'UserController'
      );
    }

    this.created(res, fillDTO(UserRdo, {
      ...user.toObject({ virtuals: true }),
      id: user._id.toString(),
    }));
  }

  public async checkAuthenticate({ tokenPayload: { email } }: Request, res: Response) {
    const foundedUser = await this.userService.findByEmail(email);

    if (!foundedUser) {
      throw new HttpError(
        StatusCodes.UNAUTHORIZED,
        'Unauthorized',
        'UserController'
      );
    }

    this.ok(res, fillDTO(UserRdo, {
      ...foundedUser.toObject({ virtuals: true }),
      id: foundedUser._id.toString(),
    }));
  }
}
