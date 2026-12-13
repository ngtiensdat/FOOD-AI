import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { PrismaService } from '../../database/prisma.service';
import { UpdateShowcaseDto } from './dto/update-showcase.dto';
import { ShowcaseService } from './showcase.service';

const errorsOf = (slides: unknown[]) =>
  validateSync(plainToInstance(UpdateShowcaseDto, { slides }));

describe('Showcase', () => {
  const slide = { image: 'https://res.cloudinary.com/a.jpg', title: 'Phở' };

  it('nhận slide hợp lệ', () => {
    expect(errorsOf([{ ...slide, link: '/restaurant/1' }])).toHaveLength(0);
    expect(errorsOf([{ ...slide, link: 'chat' }])).toHaveLength(0);
  });

  it('chặn liên kết ra ngoài và ảnh không an toàn', () => {
    expect(errorsOf([{ ...slide, link: 'https://evil.test' }])).not.toEqual([]);
    expect(errorsOf([{ ...slide, link: '//evil.test' }])).not.toEqual([]);
    expect(errorsOf([{ ...slide, image: 'javascript:alert(1)' }])).not.toEqual(
      [],
    );
  });

  it('giới hạn tối đa 4 slide', () => {
    expect(errorsOf(Array(5).fill(slide))).not.toEqual([]);
  });

  it('trả mảng rỗng khi bảng chưa tồn tại', async () => {
    const prisma = {
      showcaseConfig: {
        findUnique: jest.fn().mockRejectedValue(new Error('no table')),
      },
    } as unknown as PrismaService;
    await expect(new ShowcaseService(prisma).getSlides()).resolves.toEqual([]);
  });
});
