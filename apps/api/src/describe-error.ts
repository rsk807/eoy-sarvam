import { SarvamAIError } from "sarvamai";

/**
 * Safe to log. Errors from libraries can hold what a person wrote, their photo or our key,
 * so only messages written in this project are shown.
 */
export const describeError = (error: unknown) => {
  if (error instanceof SarvamAIError) {
    return `${error.name} ${error.statusCode ?? ""}`.trim();
  }
  if (!(error instanceof Error)) {
    return "Unknown error";
  }
  return error.constructor === Error ? error.message : error.constructor.name;
};
