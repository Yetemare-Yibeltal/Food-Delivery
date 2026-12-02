import { foodRepository } from './food.repository';
import { BadRequestError, NotFoundError, ForbiddenError } from '../../shared/errors/AppError';
import { logInfo, logError } from '../../config/logger';
import { uploadFoodImage as uploadFoodImageToCloud, deleteFile } from '../../config/cloudinary';
import { ERROR_MESSAGES, UserRole } from '@yene/shared';
import { restaurantRepository } from '../restaurants/restaurant.repository';
import type { Types } from 'mongoose';
import type { IFoodDocument } from './food.schema';
import type { IRestaurantDocument } from '../restaurants/restaurant.schema';
import type { CreateFoodDTO, UpdateFoodDTO, FoodFilterDTO } from './food.dto';

// ─── Normalize Cloudinary Upload Result ───────────────────────────────────────
const extractUpload = (result: unknown): { url: string; publicId: string } => {
  const r = result as Record<string, string | undefined>;
  return {
    url: r['secure_url'] ?? r['url'] ?? '',
    publicId: r['public_id'] ?? r['publicId'] ?? '',
  };
};

// ─── Resolve id from populated or raw reference ───────────────────────────────
const refId = (ref: unknown): string => {
  if (ref && typeof ref === 'object' && '_id' in ref) {
    const id = (ref as { _id?: Types.ObjectId })._id;
    if (id) return id.toString();
  }
  return String(ref);
};

// ─── Food Service ─────────────────────────────────────────────────────────────
export class FoodService {
  // ─── Create Food ───────────────────────────────────────────────────────────
  async createFood(
    ownerId: string,
    restaurantId: string,
    data: CreateFoodDTO,
  ): Promise<IFoodDocument> {
    const restaurant = await restaurantRepository.findById(restaurantId);
    if (!restaurant) throw new NotFoundError('Restaurant');

    if (refId(restaurant.owner) !== ownerId) {
      throw new ForbiddenError(ERROR_MESSAGES.FORBIDDEN);
    }

    const food = await foodRepository.create({
      ...data,
      restaurant: restaurantId as unknown as Types.ObjectId,
      category: data.category as unknown as Types.ObjectId,
    } as unknown as Partial<IFoodDocument>);

    logInfo('Food item created', { foodId: food._id, restaurantId });

    return food;
  }

  // ─── Get Food by ID ────────────────────────────────────────────────────────
  async getFoodById(id: string): Promise<IFoodDocument> {
    const food = await foodRepository.findById(id);
    if (!food) throw new NotFoundError('Food item');
    return food;
  }

  // ─── Get Foods with Filters ────────────────────────────────────────────────
  async getFoods(filters: FoodFilterDTO): Promise<{
    foods: IFoodDocument[];
    total: number;
    page: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  }> {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    const { foods, total } = await foodRepository.findMany(filters);
    const totalPages = Math.ceil(total / limit);

    return {
      foods,
      total,
      page,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    };
  }

  // ─── Get Restaurant Menu ───────────────────────────────────────────────────
  async getRestaurantMenu(
    restaurantId: string,
    includeUnavailable = false,
  ): Promise<IFoodDocument[]> {
    return foodRepository.findByRestaurant(restaurantId, includeUnavailable);
  }

  // ─── Update Food ───────────────────────────────────────────────────────────
  async updateFood(
    foodId: string,
    ownerId: string,
    userRole: string,
    data: UpdateFoodDTO,
  ): Promise<IFoodDocument> {
    const { food, restaurant } = await this.loadFoodWithRestaurant(foodId);

    if (refId(restaurant.owner) !== ownerId && userRole !== UserRole.ADMIN) {
      throw new ForbiddenError(ERROR_MESSAGES.FORBIDDEN);
    }

    const updated = await foodRepository.update(foodId, { $set: data });
    if (!updated) throw new NotFoundError('Food item');

    logInfo('Food item updated', { foodId: food._id, ownerId });

    return updated;
  }

  // ─── Upload Food Image ─────────────────────────────────────────────────────
  async uploadFoodImage(
    foodId: string,
    ownerId: string,
    file: Express.Multer.File,
  ): Promise<IFoodDocument> {
    const { food, restaurant } = await this.loadFoodWithRestaurant(foodId);

    if (refId(restaurant.owner) !== ownerId) {
      throw new ForbiddenError(ERROR_MESSAGES.FORBIDDEN);
    }

    if (!file.buffer) {
      throw new BadRequestError(
        'Uploaded file has no data. Upload middleware must use memory storage.',
      );
    }

    if (food.imagePublicId) {
      try {
        await deleteFile(food.imagePublicId);
      } catch (e) {
        logError('Failed to delete old food image', e);
      }
    }

    const { url, publicId } = extractUpload(await uploadFoodImageToCloud(file.buffer, foodId));

    const updated = await foodRepository.update(foodId, {
      $set: { image: url, imagePublicId: publicId },
    });
    if (!updated) throw new NotFoundError('Food item');

    return updated;
  }

  // ─── Toggle Availability ───────────────────────────────────────────────────
  async toggleAvailability(
    foodId: string,
    ownerId: string,
    isAvailable: boolean,
  ): Promise<IFoodDocument> {
    const { restaurant } = await this.loadFoodWithRestaurant(foodId);

    if (refId(restaurant.owner) !== ownerId) {
      throw new ForbiddenError(ERROR_MESSAGES.FORBIDDEN);
    }

    const updated = await foodRepository.toggleAvailability(foodId, isAvailable);
    if (!updated) throw new NotFoundError('Food item');

    logInfo(`Food item ${isAvailable ? 'enabled' : 'disabled'}`, { foodId });

    return updated;
  }

  // ─── Delete Food ───────────────────────────────────────────────────────────
  async deleteFood(foodId: string, ownerId: string, userRole: string): Promise<void> {
    const { restaurant } = await this.loadFoodWithRestaurant(foodId);

    if (refId(restaurant.owner) !== ownerId && userRole !== UserRole.ADMIN) {
      throw new ForbiddenError(ERROR_MESSAGES.FORBIDDEN);
    }

    await foodRepository.softDelete(foodId);

    logInfo('Food item deleted', { foodId, ownerId });
  }

  // ─── Helper: load food and its restaurant ─────────────────────────────────
  // foodRepository.findById populates `restaurant`, so it may be a document.
  private async loadFoodWithRestaurant(
    foodId: string,
  ): Promise<{ food: IFoodDocument; restaurant: IRestaurantDocument }> {
    const food = await foodRepository.findById(foodId);
    if (!food) throw new NotFoundError('Food item');

    const restaurant = await restaurantRepository.findById(refId(food.restaurant));
    if (!restaurant) throw new NotFoundError('Restaurant');

    return { food, restaurant };
  }
}

export const foodService = new FoodService();
export default foodService;
