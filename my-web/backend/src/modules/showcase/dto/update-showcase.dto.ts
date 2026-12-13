import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export const MAX_SHOWCASE_SLIDES = 4;

export class ShowcaseSlideDto {
  /** Ảnh https hoặc đường dẫn nội bộ */
  @IsString()
  @MaxLength(500)
  @Matches(/^(https:\/\/|\/(?!\/))/)
  image: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  tag?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  subtitle?: string;

  /** Đường dẫn nội bộ, "chat" để mở trợ lý AI, hoặc để trống */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  @Matches(/^($|chat$|\/(?!\/))/)
  link?: string;
}

export class UpdateShowcaseDto {
  @IsArray()
  @ArrayMaxSize(MAX_SHOWCASE_SLIDES)
  @ValidateNested({ each: true })
  @Type(() => ShowcaseSlideDto)
  slides: ShowcaseSlideDto[];
}
