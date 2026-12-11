import request from "supertest";
import app from "../src/app";
import ProductModel from "../src/schema/Product.model";
import { ProductStatus } from "../src/libs/enums/product.enum";
import { clearDb, connectDb, createProduct, disconnectDb, signupAgent } from "./helpers";

beforeAll(connectDb);
afterEach(clearDb);
afterAll(disconnectDb);

describe("Likes and favourites", () => {
  it("requires login to like or to see favourites", async () => {
    const dish = await createProduct(10000);

    expect((await request(app).post(`/product/${dish._id}/like`)).status).toBe(401);
    expect((await request(app).get("/product/favourites")).status).toBe(401);
    expect((await request(app).get("/product/favourites/ids")).status).toBe(401);
  });

  it("toggles the like and keeps the counter correct", async () => {
    const { agent } = await signupAgent();
    const dish = await createProduct(10000);

    const like = await agent.post(`/product/${dish._id}/like`);
    expect(like.body).toEqual({ productLikes: 1, meLiked: true });
    expect((await agent.get("/product/favourites/ids")).body).toEqual([String(dish._id)]);

    const unlike = await agent.post(`/product/${dish._id}/like`);
    expect(unlike.body).toEqual({ productLikes: 0, meLiked: false });
    expect((await agent.get("/product/favourites/ids")).body).toEqual([]);
  });

  it("lists only my own favourites, newest like first, with paging", async () => {
    const { agent } = await signupAgent();
    const { agent: other } = await signupAgent();
    const burger = await createProduct(14000, "Burger");
    const salad = await createProduct(11000, "Salad");
    const cake = await createProduct(8000, "Cake");

    await agent.post(`/product/${salad._id}/like`);
    await agent.post(`/product/${burger._id}/like`);
    await other.post(`/product/${cake._id}/like`);

    const all = await agent.get("/product/favourites");
    expect(all.status).toBe(200);
    expect(all.body.total).toBe(2);
    expect(all.body.list.map((p: { productName: string }) => p.productName)).toEqual([
      "Burger",
      "Salad",
    ]);

    const second = await agent.get("/product/favourites?page=2&limit=1");
    expect(second.body.total).toBe(2);
    expect(second.body.list[0].productName).toBe("Salad");
  });

  it("hides dishes that are no longer on sale", async () => {
    const { agent } = await signupAgent();
    const dish = await createProduct(10000);
    await agent.post(`/product/${dish._id}/like`);
    await ProductModel.updateOne({ _id: dish._id }, { productStatus: ProductStatus.PAUSE });

    const res = await agent.get("/product/favourites");
    expect(res.body).toEqual({ list: [], total: 0 });
  });
});
