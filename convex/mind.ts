import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { requireUserId } from "./lib/auth";
import { isDateString } from "../src/lib/dates";
import { manualSectionValidator, problemStatusValidator } from "./validators";

const MAX_SHORT = 500;
const MAX_LONG = 1000;

function cleanRequired(value: string, label: string, max: number): string {
  const text = value.trim();
  if (text.length === 0) {
    throw new Error(`${label} cannot be empty.`);
  }
  if (text.length > max) {
    throw new Error(`${label} is limited to ${max} characters.`);
  }
  return text;
}

function cleanOptional(value: string, label: string, max: number): string {
  const text = value.trim();
  if (text.length > max) {
    throw new Error(`${label} is limited to ${max} characters.`);
  }
  return text;
}

function cleanUrl(value: string | null | undefined): string | undefined {
  if (value === null || value === undefined) {
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("Enter a valid http:// or https:// URL.");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Links must use http:// or https://.");
  }
  return parsed.toString();
}

function cleanImpact(value: number): number {
  if (!Number.isFinite(value) || value < 0 || value > 100) {
    throw new Error("Emotional impact must be between 0 and 100.");
  }
  return Math.round(value);
}

async function ownManualItem(
  ctx: MutationCtx,
  userId: Id<"users">,
  id: Id<"manualItems">,
) {
  const row = await ctx.db.get(id);
  if (row === null || row.userId !== userId) {
    throw new Error("Manual item not found.");
  }
  return row;
}

async function ownDataDrop(
  ctx: MutationCtx,
  userId: Id<"users">,
  id: Id<"dataDrops">,
) {
  const row = await ctx.db.get(id);
  if (row === null || row.userId !== userId) {
    throw new Error("Data drop not found.");
  }
  return row;
}

async function ownProblem(
  ctx: MutationCtx,
  userId: Id<"users">,
  id: Id<"problems">,
) {
  const row = await ctx.db.get(id);
  if (row === null || row.userId !== userId) {
    throw new Error("Sherlock case not found.");
  }
  return row;
}

async function nextManualOrder(
  ctx: MutationCtx,
  userId: Id<"users">,
  section:
    | "rules"
    | "affirmations"
    | "inDoubt"
    | "preventive"
    | "purpose"
    | "visualization",
): Promise<number> {
  const items = await ctx.db
    .query("manualItems")
    .withIndex("by_user_section", (q) =>
      q.eq("userId", userId).eq("section", section),
    )
    .collect();
  return items.reduce((max, item) => Math.max(max, item.order + 1), 0);
}

/** One subscription for the Mind & Debug screen. */
export const mindBundle = query({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUserId(ctx);
    const rawManualItems = await ctx.db
      .query("manualItems")
      .withIndex("by_user_section", (q) => q.eq("userId", userId))
      .collect();
    const dataDrops = await ctx.db
      .query("dataDrops")
      .withIndex("by_user_date", (q) => q.eq("userId", userId))
      .order("desc")
      .take(50);
    const problems = await ctx.db
      .query("problems")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("desc")
      .take(50);

    const manualItems = await Promise.all(
      rawManualItems
        .sort((a, b) => a.order - b.order)
        .map(async (item) => ({
          ...item,
          imageUrl:
            item.imageStorageId !== undefined
              ? ((await ctx.storage.getUrl(item.imageStorageId)) ?? undefined)
              : undefined,
        })),
    );

    return {
      userId,
      manualItems,
      dataDrops: dataDrops.sort(
        (a, b) =>
          b.date.localeCompare(a.date) || b._creationTime - a._creationTime,
      ),
      problems,
    };
  },
});

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireUserId(ctx);
    return await ctx.storage.generateUploadUrl();
  },
});

export const addManualItem = mutation({
  args: {
    section: manualSectionValidator,
    text: v.string(),
    url: v.optional(v.string()),
    category: v.optional(v.string()),
    imageStorageId: v.optional(v.id("_storage")),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const text = cleanRequired(args.text, "Item", MAX_SHORT);
    const url =
      args.section === "visualization" ? cleanUrl(args.url) : undefined;
    const category =
      args.section === "visualization" && args.category?.trim()
        ? cleanOptional(args.category, "Category", 40)
        : undefined;
    return await ctx.db.insert("manualItems", {
      userId,
      section: args.section,
      text,
      ...(args.section === "purpose" ? { done: false } : {}),
      ...(url !== undefined ? { url } : {}),
      ...(category !== undefined ? { category } : {}),
      ...(args.section === "visualization" && args.imageStorageId !== undefined
        ? { imageStorageId: args.imageStorageId }
        : {}),
      order: await nextManualOrder(ctx, userId, args.section),
    });
  },
});

export const updateManualItem = mutation({
  args: {
    id: v.id("manualItems"),
    text: v.string(),
    url: v.optional(v.union(v.string(), v.null())),
    category: v.optional(v.union(v.string(), v.null())),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const row = await ownManualItem(ctx, userId, args.id);
    const text = cleanRequired(args.text, "Item", MAX_SHORT);
    const patch: Record<string, unknown> = { text, isTemplate: undefined };
    if (row.section === "visualization" && args.url !== undefined) {
      patch.url = cleanUrl(args.url);
    }
    if (row.section === "visualization" && args.category !== undefined) {
      patch.category =
        args.category === null || args.category.trim() === ""
          ? undefined
          : cleanOptional(args.category, "Category", 40);
    }
    await ctx.db.patch(row._id, patch);
  },
});

export const toggleManualPurpose = mutation({
  args: { id: v.id("manualItems") },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const row = await ownManualItem(ctx, userId, args.id);
    if (row.section !== "purpose") {
      throw new Error("Only purpose items can be checked off.");
    }
    await ctx.db.patch(row._id, { done: !row.done });
  },
});

export const removeManualItem = mutation({
  args: { id: v.id("manualItems") },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const row = await ownManualItem(ctx, userId, args.id);
    if (row.imageStorageId !== undefined) {
      await ctx.storage.delete(row.imageStorageId);
    }
    await ctx.db.delete(row._id);
  },
});

export const addDataDrop = mutation({
  args: { date: v.string(), text: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    if (!isDateString(args.date)) {
      throw new Error("Invalid date.");
    }
    return await ctx.db.insert("dataDrops", {
      userId,
      date: args.date,
      text: cleanRequired(args.text, "Observation", MAX_LONG),
    });
  },
});

export const removeDataDrop = mutation({
  args: { id: v.id("dataDrops") },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const row = await ownDataDrop(ctx, userId, args.id);
    await ctx.db.delete(row._id);
  },
});

export const investigateDataDrop = mutation({
  args: { id: v.id("dataDrops") },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const drop = await ownDataDrop(ctx, userId, args.id);
    if (drop.problemId !== undefined) {
      const existing = await ctx.db.get(drop.problemId);
      if (existing !== null && existing.userId === userId) {
        return existing._id;
      }
    }
    const problemId = await ctx.db.insert("problems", {
      userId,
      issue: drop.text,
      trigger: "",
      underlyingNeed: "",
      dailyPattern: false,
      emotionalImpact: 0,
      longTermHarm: "",
      solution: "",
      practical: false,
      appliesLongTerm: false,
      longTermSatisfaction: false,
      status: "open",
      source: "drop",
      sourceDropId: drop._id,
    });
    await ctx.db.patch(drop._id, { problemId });
    return problemId;
  },
});

export const addProblem = mutation({
  args: {
    issue: v.string(),
    trigger: v.string(),
    underlyingNeed: v.string(),
    dailyPattern: v.boolean(),
    emotionalImpact: v.number(),
    longTermHarm: v.string(),
    solution: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    return await ctx.db.insert("problems", {
      userId,
      issue: cleanRequired(args.issue, "Problem", MAX_LONG),
      trigger: cleanOptional(args.trigger, "Trigger", MAX_LONG),
      underlyingNeed: cleanOptional(
        args.underlyingNeed,
        "Underlying need",
        MAX_LONG,
      ),
      dailyPattern: args.dailyPattern,
      emotionalImpact: cleanImpact(args.emotionalImpact),
      longTermHarm: cleanOptional(args.longTermHarm, "Long-term harm", MAX_LONG),
      solution: cleanOptional(args.solution, "Solution", MAX_LONG),
      practical: false,
      appliesLongTerm: false,
      longTermSatisfaction: false,
      status: "open",
      source: "manual",
    });
  },
});

export const updateProblem = mutation({
  args: {
    id: v.id("problems"),
    issue: v.optional(v.string()),
    trigger: v.optional(v.string()),
    underlyingNeed: v.optional(v.string()),
    dailyPattern: v.optional(v.boolean()),
    emotionalImpact: v.optional(v.number()),
    longTermHarm: v.optional(v.string()),
    solution: v.optional(v.string()),
    practical: v.optional(v.boolean()),
    appliesLongTerm: v.optional(v.boolean()),
    longTermSatisfaction: v.optional(v.boolean()),
    status: v.optional(problemStatusValidator),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const row = await ownProblem(ctx, userId, args.id);
    const patch: Record<string, unknown> = { isTemplate: undefined };
    if (args.issue !== undefined) {
      patch.issue = cleanRequired(args.issue, "Problem", MAX_LONG);
    }
    if (args.trigger !== undefined) {
      patch.trigger = cleanOptional(args.trigger, "Trigger", MAX_LONG);
    }
    if (args.underlyingNeed !== undefined) {
      patch.underlyingNeed = cleanOptional(
        args.underlyingNeed,
        "Underlying need",
        MAX_LONG,
      );
    }
    if (args.dailyPattern !== undefined) {
      patch.dailyPattern = args.dailyPattern;
    }
    if (args.emotionalImpact !== undefined) {
      patch.emotionalImpact = cleanImpact(args.emotionalImpact);
    }
    if (args.longTermHarm !== undefined) {
      patch.longTermHarm = cleanOptional(
        args.longTermHarm,
        "Long-term harm",
        MAX_LONG,
      );
    }
    if (args.solution !== undefined) {
      patch.solution = cleanOptional(args.solution, "Solution", MAX_LONG);
    }
    if (args.practical !== undefined) {
      patch.practical = args.practical;
    }
    if (args.appliesLongTerm !== undefined) {
      patch.appliesLongTerm = args.appliesLongTerm;
    }
    if (args.longTermSatisfaction !== undefined) {
      patch.longTermSatisfaction = args.longTermSatisfaction;
    }
    if (args.status !== undefined) {
      patch.status = args.status;
    }
    await ctx.db.patch(row._id, patch);
  },
});

export const removeProblem = mutation({
  args: { id: v.id("problems") },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const row = await ownProblem(ctx, userId, args.id);
    await ctx.db.delete(row._id);
  },
});

export const promoteProblemToRule = mutation({
  args: { id: v.id("problems") },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const problem = await ownProblem(ctx, userId, args.id);
    if (problem.promotedRuleId !== undefined) {
      const existing = await ctx.db.get(problem.promotedRuleId);
      if (existing !== null && existing.userId === userId) {
        return existing._id;
      }
    }
    const text = cleanRequired(
      problem.solution,
      "Write a concrete solution before promoting",
      MAX_SHORT,
    );
    const ruleId = await ctx.db.insert("manualItems", {
      userId,
      section: "rules",
      text,
      order: await nextManualOrder(ctx, userId, "rules"),
      sourceProblemId: problem._id,
    });
    await ctx.db.patch(problem._id, { promotedRuleId: ruleId });
    return ruleId;
  },
});

export const submitMessUp = mutation({
  args: {
    issue: v.string(),
    underlyingNeed: v.string(),
    solution: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    return await ctx.db.insert("problems", {
      userId,
      issue: cleanRequired(args.issue, "What happened", MAX_LONG),
      trigger: "",
      underlyingNeed: cleanOptional(
        args.underlyingNeed,
        "Underlying need",
        MAX_LONG,
      ),
      dailyPattern: false,
      emotionalImpact: 0,
      longTermHarm: "",
      solution: cleanOptional(args.solution, "Contingency plan", MAX_LONG),
      practical: false,
      appliesLongTerm: false,
      longTermSatisfaction: false,
      status: "open",
      source: "messup",
    });
  },
});
