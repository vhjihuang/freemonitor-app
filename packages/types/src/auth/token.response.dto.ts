import { UserResponseDto } from './user.response.dto';

export interface TokenResponse {
  accessToken: string;

  refreshToken?: string;

  expiresIn: number;

  user: UserResponseDto;
}