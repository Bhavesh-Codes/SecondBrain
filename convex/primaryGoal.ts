import { v } from "convex/values";
import { mutation } from "./_generated/server";
import { requireUserId } from "./lib/auth";
import { isDateString } from "../src/lib/dates";

const MAX_TITLE = 200;
const MAX_OBJECTIVE = 2000;
const MAX_MUST_DO = 500;

function cleanOptional(
  value: string | undefined,
  label: string,
  max: number,
): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  const text = value.trim();
  if (text.length > max) {
    throw new Error(`${label} is limited to ${max} characters.`);
  }
  return text;
}

export const set = mutation({
  args: {
    title: v.string(),
    deadline: v.string(),
    objective: v.optional(v.string()),
    mustDo: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const title = args.title.trim();
    if (title.length === 0 || title.length > MAX_TITLE) {
      throw new Error("Give the primary goal a title.");
    }
    if (!isDateString(args.deadline)) {
      throw new Error("Invalid deadline.");
    }
    const objective = cleanOptional(
      args.objective,
      "Objective",
      MAX_OBJECTIVE,
    );
    const mustDo = cleanOptional(args.mustDo, "Must-do rule", MAX_MUST_DO);
    const existing = await ctx.db
      .query("primaryGoal")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    const fields = {
      title,
      deadline: args.deadline,
      ...(objective === undefined ? {} : { objective }),
      ...(mustDo === undefined ? {} : { mustDo }),
    };
    if (existing !== null) {
      await ctx.db.patch(existing._id, fields);
      return existing._id;
    }
    return await ctx.db.insert("primaryGoal", {
      userId,
      title,
      deadline: args.deadline,
      objective: objective ?? "",
      mustDo: mustDo ?? "",
    });
  },
});
