/**
 * Sets a new password for the real ADMIN account:
 *   ADMIN_NEW_PASSWORD='your-new-password' npm run admin:password
 * Run it BEFORE `npm run demo:snapshot` — the daily demo reset restores members from the snapshot.
 */
import dotenv from "dotenv";
dotenv.config();
import mongoose from "mongoose";
import * as bcrypt from "bcryptjs";
import MemberModel from "../schema/Member.model";
import { MemberType } from "../libs/enums/member.enum";

const PASSWORD = process.env.ADMIN_NEW_PASSWORD;

(async () => {
  if (!PASSWORD || PASSWORD.length < 8) throw new Error("Set ADMIN_NEW_PASSWORD (at least 8 characters)");
  await mongoose.connect(process.env.MONGO_URL as string);
  const memberPassword = await bcrypt.hash(PASSWORD, await bcrypt.genSalt());
  const res = await MemberModel.updateOne({ memberType: MemberType.ADMIN }, { $set: { memberPassword } });
  console.log(res.modifiedCount ? "Admin password changed" : "No ADMIN account found");
  await mongoose.disconnect();
  process.exit(0);
})().catch((err) => {
  console.error(err.message ?? err);
  process.exit(1);
});
