import type { Request, Response, NextFunction } from 'express';
import { restaurantService } from './restaurant.service';
import {
  sendSuccess,
  sendCreated,
  sendNoContent,
  sendPaginated,
} from '../../shared/utils/response.utils';
import type {
  CreateRestaurantDTO,
  UpdateRestaurantDTO,
  UpdateWorkingHoursDTO,
  UpdateDeliverySettingsDTO,
  UpdateBankAccountDTO,
  RestaurantFilterDTO,
  VerifyRestaurantDTO,
} from './restaurant.dto';

// ─── Restaurant Controller ────────────────────────────────────────────────────
export class RestaurantController {
  // ─── Create Restaurant ─────────────────────────────────────────────────────
  createRestaurant = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const ownerId = req.user!.userId;
      const data = req.body as CreateRestaurantDTO;
      const restaurant = await restaurantService.createRestaurant(ownerId, data);
      sendCreated(res, restaurant, 'Restaurant created successfully. Pending verification.');
    } catch (error) {
      next(error);
    }
  };

  // ─── Get All Restaurants ───────────────────────────────────────────────────
  getRestaurants = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = req.query as Record<string, string | undefined>;

      const filters: RestaurantFilterDTO = {
        city: query['city'],
        cuisineType: query['cuisineType'],
        isOpen: query['isOpen'] !== undefined ? query['isOpen'] === 'true' : undefined,
        isFeatured: query['isFeatured'] !== undefined ? query['isFeatured'] === 'true' : undefined,
        priceRange: query['priceRange'] ? Number(query['priceRange']) : undefined,
        minRating: query['minRating'] ? Number(query['minRating']) : undefined,
        search: query['search'],
        lat: query['lat'] ? Number(query['lat']) : undefined,
        lng: query['lng'] ? Number(query['lng']) : undefined,
        radius: query['radius'] ? Number(query['radius']) : undefined,
        page: query['page'] ? Number(query['page']) : 1,
        limit: query['limit'] ? Number(query['limit']) : 12,
        sortBy: query['sortBy'] as RestaurantFilterDTO['sortBy'],
        sortOrder: query['sortOrder'] as RestaurantFilterDTO['sortOrder'],
      };

      const result = await restaurantService.getRestaurants(filters);

      sendPaginated(res, result.restaurants, {
        page: result.page,
        limit: filters.limit ?? 12,
        total: result.total,
        totalPages: result.totalPages,
        hasNextPage: result.hasNextPage,
        hasPrevPage: result.hasPrevPage,
      });
    } catch (error) {
      next(error);
    }
  };

  // ─── Get Restaurant by ID ──────────────────────────────────────────────────
  getRestaurantById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = req.params['id'] as string;
      const restaurant = await restaurantService.getRestaurantById(id);
      sendSuccess(res, restaurant, 'Restaurant retrieved successfully');
    } catch (error) {
      next(error);
    }
  };

  // ─── Get Restaurant by Slug ────────────────────────────────────────────────
  getRestaurantBySlug = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const slug = req.params['slug'] as string;
      const restaurant = await restaurantService.getRestaurantBySlug(slug);
      sendSuccess(res, restaurant, 'Restaurant retrieved successfully');
    } catch (error) {
      next(error);
    }
  };

  // ─── Get My Restaurant ─────────────────────────────────────────────────────
  getMyRestaurant = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const ownerId = req.user!.userId;
      const restaurant = await restaurantService.getMyRestaurant(ownerId);
      sendSuccess(res, restaurant, 'Restaurant retrieved successfully');
    } catch (error) {
      next(error);
    }
  };

  // ─── Get Featured Restaurants ──────────────────────────────────────────────
  getFeaturedRestaurants = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const query = req.query as Record<string, string | undefined>;
      const city = query['city'];
      const limit = query['limit'] ? parseInt(query['limit'], 10) : 6;

      const restaurants = await restaurantService.getFeaturedRestaurants(city, limit);
      sendSuccess(res, restaurants, 'Featured restaurants retrieved');
    } catch (error) {
      next(error);
    }
  };

  // ─── Get Nearby Restaurants ────────────────────────────────────────────────
  getNearbyRestaurants = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = req.query as Record<string, string | undefined>;
      const lat = query['lat'];
      const lng = query['lng'];

      if (!lat || !lng) {
        res.status(400).json({
          success: false,
          message: 'Latitude and longitude are required',
        });
        return;
      }

      const restaurants = await restaurantService.getNearbyRestaurants(
        parseFloat(lat),
        parseFloat(lng),
        query['radius'] ? parseFloat(query['radius']) : 5,
        query['limit'] ? parseInt(query['limit'], 10) : 10,
      );

      sendSuccess(res, restaurants, 'Nearby restaurants retrieved');
    } catch (error) {
      next(error);
    }
  };

  // ─── Update Restaurant ─────────────────────────────────────────────────────
  updateRestaurant = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = req.params['id'] as string;
      const ownerId = req.user!.userId;
      const userRole = req.user!.role;
      const data = req.body as UpdateRestaurantDTO;

      const restaurant = await restaurantService.updateRestaurant(id, ownerId, userRole, data);

      sendSuccess(res, restaurant, 'Restaurant updated successfully');
    } catch (error) {
      next(error);
    }
  };

  // ─── Update Working Hours ──────────────────────────────────────────────────
  updateWorkingHours = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = req.params['id'] as string;
      const ownerId = req.user!.userId;
      const data = req.body as UpdateWorkingHoursDTO;

      const restaurant = await restaurantService.updateWorkingHours(id, ownerId, data);

      sendSuccess(res, restaurant, 'Working hours updated successfully');
    } catch (error) {
      next(error);
    }
  };

  // ─── Update Delivery Settings ──────────────────────────────────────────────
  updateDeliverySettings = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const id = req.params['id'] as string;
      const ownerId = req.user!.userId;
      const data = req.body as UpdateDeliverySettingsDTO;

      const restaurant = await restaurantService.updateDeliverySettings(id, ownerId, data);

      sendSuccess(res, restaurant, 'Delivery settings updated successfully');
    } catch (error) {
      next(error);
    }
  };

  // ─── Update Bank Account ───────────────────────────────────────────────────
  updateBankAccount = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = req.params['id'] as string;
      const ownerId = req.user!.userId;
      const data = req.body as UpdateBankAccountDTO;

      const restaurant = await restaurantService.updateBankAccount(id, ownerId, data);

      sendSuccess(res, restaurant, 'Bank account updated successfully');
    } catch (error) {
      next(error);
    }
  };

  // ─── Toggle Open Status ────────────────────────────────────────────────────
  toggleOpenStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = req.params['id'] as string;
      const ownerId = req.user!.userId;
      const { isOpen } = req.body as { isOpen: boolean };

      const restaurant = await restaurantService.toggleOpenStatus(id, ownerId, isOpen);

      sendSuccess(res, restaurant, `Restaurant is now ${isOpen ? 'open' : 'closed'}`);
    } catch (error) {
      next(error);
    }
  };

  // ─── Upload Logo ───────────────────────────────────────────────────────────
  uploadLogo = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = req.params['id'] as string;
      const ownerId = req.user!.userId;

      if (!req.file) {
        res.status(400).json({ success: false, message: 'Logo file is required' });
        return;
      }

      const restaurant = await restaurantService.uploadLogo(id, ownerId, req.file);

      sendSuccess(res, restaurant, 'Logo uploaded successfully');
    } catch (error) {
      next(error);
    }
  };

  // ─── Upload Cover Image ────────────────────────────────────────────────────
  uploadCover = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = req.params['id'] as string;
      const ownerId = req.user!.userId;

      if (!req.file) {
        res.status(400).json({ success: false, message: 'Cover image is required' });
        return;
      }

      const restaurant = await restaurantService.uploadCover(id, ownerId, req.file);

      sendSuccess(res, restaurant, 'Cover image uploaded successfully');
    } catch (error) {
      next(error);
    }
  };

  // ─── Verify Restaurant (Admin) ─────────────────────────────────────────────
  verifyRestaurant = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const adminId = req.user!.userId;
      const data = req.body as VerifyRestaurantDTO;

      const restaurant = await restaurantService.verifyRestaurant(adminId, data);

      sendSuccess(
        res,
        restaurant,
        `Restaurant ${data.action === 'approve' ? 'approved' : 'rejected'} successfully`,
      );
    } catch (error) {
      next(error);
    }
  };

  // ─── Delete Restaurant ─────────────────────────────────────────────────────
  deleteRestaurant = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = req.params['id'] as string;
      const ownerId = req.user!.userId;
      const userRole = req.user!.role;

      await restaurantService.deleteRestaurant(id, ownerId, userRole);
      sendNoContent(res);
    } catch (error) {
      next(error);
    }
  };

  // ─── Get Dashboard Stats ───────────────────────────────────────────────────
  getDashboardStats = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = req.params['id'] as string;
      const stats = await restaurantService.getDashboardStats(id);
      sendSuccess(res, stats, 'Dashboard stats retrieved');
    } catch (error) {
      next(error);
    }
  };
}

export const restaurantController = new RestaurantController();
export default restaurantController;
