import { ObjectId } from "mongoose";
import { LikeGroup } from "../enums/like.enum";

export interface Like {
  _id: ObjectId;
  likeGroup: LikeGroup;
  memberId: ObjectId;
  likeRefId: ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

export interface LikeInput {
  likeGroup: LikeGroup;
  memberId: ObjectId;
  likeRefId: ObjectId;
}

/** Sevimli taomlar sahifasi so'rovi */
export interface FavouriteInquiry {
  page: number;
  limit: number;
}

export interface LikeResult {
  productLikes: number;
  meLiked: boolean;
}
