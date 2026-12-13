/**
 * Creates (or refreshes) the read-only demo admin used in the portfolio:  npm run seed:demo-admin
 * Login: demo / demo1234 — it can open every admin page but cannot change anything.
 * Override with DEMO_ADMIN_NICK / DEMO_ADMIN_PASSWORD if needed.
 */
import dotenv from "dotenv";
dotenv.config();
import mongoose from "mongoose";
import * as bcrypt from "bcryptjs";
import MemberModel from "../schema/Member.model";
import { MemberStatus, MemberType } from "../libs/enums/member.enum";

const NICK = process.env.DEMO_ADMIN_NICK ?? "demo";
const PASSWORD = process.env.DEMO_ADMIN_PASSWORD ?? "demo1234";

(async () => {
  await mongoose.connect(process.env.MONGO_URL as string);
  const memberPassword = await bcrypt.hash(PASSWORD, await bcrypt.genSalt());
  await MemberModel.updateOne(
    { memberNick: NICK },
    {
      $set: { memberType: MemberType.DEMO_ADMIN, memberStatus: MemberStatus.ACTIVE, memberPassword },
      $setOnInsert: { memberPhone: "000-0000-0000", memberDesc: "Read-only demo admin" },
    },
    { upsert: true },
  );
  console.log(`Demo admin ready: ${NICK} (read-only)`);
  await mongoose.disconnect();
  process.exit(0);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
