import { IsDateString, IsOptional, IsString, MinLength } from "class-validator";

export class UpdateSessionDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  title?: string;

  @IsOptional()
  @IsDateString()
  startsAt?: string;

  @IsOptional()
  @IsDateString()
  endsAt?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  room?: string;
}