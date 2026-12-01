/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as auth from "../auth.js";
import type * as data from "../data.js";
import type * as dayPlans from "../dayPlans.js";
import type * as errands from "../errands.js";
import type * as focus from "../focus.js";
import type * as goals from "../goals.js";
import type * as http from "../http.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_scores from "../lib/scores.js";
import type * as mind from "../mind.js";
import type * as primaryGoal from "../primaryGoal.js";
import type * as settings from "../settings.js";
import type * as tasks from "../tasks.js";
import type * as today from "../today.js";
import type * as tomorrowLocks from "../tomorrowLocks.js";
import type * as users from "../users.js";
import type * as validators from "../validators.js";
import type * as weekly from "../weekly.js";
import type * as weeklyPriorities from "../weeklyPriorities.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  auth: typeof auth;
  data: typeof data;
  dayPlans: typeof dayPlans;
  errands: typeof errands;
  focus: typeof focus;
  goals: typeof goals;
  http: typeof http;
  "lib/auth": typeof lib_auth;
  "lib/scores": typeof lib_scores;
  mind: typeof mind;
  primaryGoal: typeof primaryGoal;
  settings: typeof settings;
  tasks: typeof tasks;
  today: typeof today;
  tomorrowLocks: typeof tomorrowLocks;
  users: typeof users;
  validators: typeof validators;
  weekly: typeof weekly;
  weeklyPriorities: typeof weeklyPriorities;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
