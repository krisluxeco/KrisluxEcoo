"use client";

import { createContext, useContext } from "react";
import { FACTS } from "@/content/facts";

const ArtisansContext = createContext(FACTS.artisans);

/** Filled by the root layout with the number set in Admin > Profile & Company. */
export const ArtisansProvider = ArtisansContext.Provider;

/** The number of women artisans. Use this everywhere instead of typing the number. */
export const useArtisans = () => useContext(ArtisansContext);
