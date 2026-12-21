import { createContext, useContext, type Dispatch } from "react";
import type { Action } from "../state";
import type { Sheet } from "../types";

export interface SheetCtx {
  sheet: Sheet;
  dispatch: Dispatch<Action>;
  regenerateImage: (storyId: string, prompt: string) => void;
  uploadImage: (storyId: string, file: File) => void;
}

export const SheetContext = createContext<SheetCtx | null>(null);

export function useSheet(): SheetCtx {
  const ctx = useContext(SheetContext);
  if (!ctx) throw new Error("useSheet outside SheetContext");
  return ctx;
}
