export const CreateUserValidationMessage = {
  email: {
    invalidFormat: 'email must be a valid address',
  },
  name: {
    invalidFormat: 'name must be a string',
    length: 'name length must be from 1 to 15',
  },
  type: {
    invalid: 'type must be «pro» or «regular»',
  },
  password: {
    invalidFormat: 'password must be a string',
    length: 'password length must be from 6 to 12',
  },
} as const;
