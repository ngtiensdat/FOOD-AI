import type { InventoryPrismaService } from '../../database/inventory-prisma.service';
import type { PrismaService } from '../../database/prisma.service';
import { InventoryDeductionService } from './inventory-deduction.service';

describe('InventoryDeductionService', () => {
  const items = [
    { foodId: 1, name: 'A', quantity: 1 },
    { foodId: 2, name: 'B', quantity: 1 },
  ];
  function fixture(secondQty: number) {
    const state = { levels: [9.5, secondQty], logs: 0 };
    const recipes = items.map((item, i) => ({
      foodId: item.foodId,
      ingredientId: i,
      usedQuantity: 0.25,
      ingredient: {
        id: i,
        name: item.name,
        restaurantId: 1,
        quantity: state.levels[i],
      },
    }));
    const inventory = {
      $transaction: jest.fn(async (fn) => {
        const levels = [...state.levels];
        let logs = state.logs;
        const result = await fn({
          recipeItem: { findMany: () => recipes },
          ingredient: {
            updateMany: ({ where, data }) => {
              if (where.quantity && levels[where.id] < where.quantity.gte)
                return { count: 0 };
              levels[where.id] -= data.quantity.decrement;
              return { count: 1 };
            },
            findUniqueOrThrow: ({ where }) => ({
              quantity: levels[where.id],
              minStock: 0,
            }),
          },
          inventoryLog: { create: () => logs++ },
        });
        Object.assign(state, { levels, logs });
        return result;
      }),
    };
    return {
      state,
      inventory,
      service: new InventoryDeductionService(
        {} as PrismaService,
        inventory as unknown as InventoryPrismaService,
      ),
    };
  }
  it('rolls back all items and logs if the last ingredient is exhausted', async () => {
    const { service, state } = fixture(0);
    const save = jest.fn();
    await expect(
      service.deductIngredientsForOrder(1, items, save),
    ).rejects.toThrow('B');
    expect(state).toEqual({ levels: [9.5, 0], logs: 0 });
    expect(save).not.toHaveBeenCalled();
  });
  it('does not commit stock if order persistence fails', async () => {
    const { service, state } = fixture(1);
    await expect(
      service.deductIngredientsForOrder(1, items, () =>
        Promise.reject(new Error('voucher')),
      ),
    ).rejects.toThrow('voucher');
    expect(state).toEqual({ levels: [9.5, 1], logs: 0 });
  });
  it('still records a paid order when stock ran out, allowing negative stock', async () => {
    const { service, state } = fixture(0);
    expect(
      await service.deductIngredientsForOrder(
        1,
        items,
        () => Promise.resolve('saved'),
        { allowShortage: true },
      ),
    ).toBe('saved');
    expect(state).toEqual({ levels: [9.25, -0.25], logs: 2 });
  });
  it('commits a multi-item sale as one inventory transaction', async () => {
    const { service, state, inventory } = fixture(1);
    expect(
      await service.deductIngredientsForOrder(1, items, () =>
        Promise.resolve(12),
      ),
    ).toBe(12);
    expect(inventory.$transaction).toHaveBeenCalledTimes(1);
    expect(state).toEqual({ levels: [9.25, 0.75], logs: 2 });
  });
});
