/**
 * Saves the current data as the clean demo state:  npm run demo:snapshot
 * Run it once the demo looks the way it should (menu, sample orders, demo accounts).
 * After that the server (DEMO_RESET=true) restores this state every day at 05:00 KST.
 */
import dotenv from "dotenv";
dotenv.config();
import mongoose from "mongoose";
import "../app"; // registers every model
import MemberModel from "../schema/Member.model";
import { MemberType } from "../libs/enums/member.enum";
import { saveDemoSnapshot } from "../libs/utils/demoReset";

(async () => {
  await mongoose.connect(process.env.MONGO_URL as string);
  if (!(await MemberModel.exists({ memberType: MemberType.DEMO_ADMIN })))
    console.log("Warning: no demo admin yet — run `npm run seed:demo-admin` first, or the reset will remove it.");
  const names = await saveDemoSnapshot();
  console.log("Demo snapshot saved:", names.join(", "));
  await mongoose.disconnect();
  process.exit(0);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
