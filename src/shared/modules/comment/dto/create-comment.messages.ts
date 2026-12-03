export const CreateCommentMessages = {
  text: {
    invalidFormat: 'text must be a string',
    length: 'min length is 5, max is 1024'
  },
  rating: {
    invalidFormat: 'rating field must be a number',
    range: 'rating must be from 1 to 5',
  },
} as const;
