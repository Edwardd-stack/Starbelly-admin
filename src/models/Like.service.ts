import LikeModel from "../schema/Like.model";
import { ObjectId } from "mongoose";
import { FavouriteInquiry, LikeInput } from "../libs/types/like";
import { ProductList } from "../libs/types/product";
import { LikeGroup } from "../libs/enums/like.enum";
import { ProductStatus } from "../libs/enums/product.enum";
import { isDuplicateKeyError } from "../libs/utils/mongo";

class LikeService {
  private readonly likeModel;

  constructor() {
    this.likeModel = LikeModel;
  }

  public async checkLikeExistence(input: Omit<LikeInput, "likeGroup">): Promise<boolean> {
    const exist = await this.likeModel
      .exists({ memberId: input.memberId, likeRefId: input.likeRefId })
      .exec();
    return Boolean(exist);
  }

  /**
   * Like'ni almashtiradi: yo'q bo'lsa qo'shadi (+1), bor bo'lsa olib tashlaydi (-1).
   * Natija: o'zgarish miqdori.
   */
  public async toggleLike(input: LikeInput): Promise<1 | -1> {
    try {
      await this.likeModel.create(input);
      return 1;
    } catch (err) {
      if (!isDuplicateKeyError(err)) throw err;
      await this.likeModel
        .deleteOne({ memberId: input.memberId, likeRefId: input.likeRefId })
        .exec();
      return -1;
    }
  }

  // A'zo like bosgan mahsulotlar id'lari
  public async getLikedProductIds(memberId: ObjectId): Promise<string[]> {
    const ids = await this.likeModel
      .distinct("likeRefId", { memberId, likeGroup: LikeGroup.PRODUCT })
      .exec();
    return ids.map(String);
  }

  // likes -> products ($lookup): faqat sotuvdagilari, yangi like birinchi
  public async getLikedProducts(
    memberId: ObjectId,
    inquiry: FavouriteInquiry,
  ): Promise<ProductList> {
    const [result] = await this.likeModel
      .aggregate([
        { $match: { memberId, likeGroup: LikeGroup.PRODUCT } },
        { $sort: { createdAt: -1, _id: -1 } },
        {
          $lookup: {
            from: "products",
            localField: "likeRefId",
            foreignField: "_id",
            as: "product",
          },
        },
        { $unwind: "$product" },
        { $replaceRoot: { newRoot: "$product" } },
        { $match: { productStatus: ProductStatus.PROCESS } },
        {
          $facet: {
            list: [{ $skip: (inquiry.page - 1) * inquiry.limit }, { $limit: inquiry.limit }],
            total: [{ $count: "count" }],
          },
        },
      ])
      .exec();

    return { list: result?.list ?? [], total: result?.total?.[0]?.count ?? 0 };
  }
}

export default LikeService;
